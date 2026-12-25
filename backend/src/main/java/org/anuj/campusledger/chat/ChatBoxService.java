package org.anuj.campusledger.chat;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.club.ClubMemberRepo;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.notification.ChatMessageSentEvent;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@RequiredArgsConstructor
@Service
public class ChatBoxService {
    private static final int MAX_ACTIVE_CHATBOXES = 5;

    private final ChatBoxRepo chatBoxRepo;
    private final MessageRepo messageRepo;
    private final ApplicationEventPublisher events;
    private final ClubMemberRepo clubMemberRepo;

    private ChatBoxDTO toDTO(ChatBox chatBox) {
        return new ChatBoxDTO(
                chatBox.getId(),
                chatBox.getSubject(),
                chatBox.getStatus().name(),
                chatBox.getStudent().getFullName(),
                chatBox.getAdmin() != null ? chatBox.getAdmin().getFullName() : null,
                chatBox.getLastMessageAt(),
                chatBox.getCreatedAt()
        );
    }

    private MessageDTO toMessageDTO(Message message) {
        return new MessageDTO(
                message.getId(),
                message.getChatBox().getId(),
                message.getSender().getFullName(),
                message.getSender().getRole().name(),
                message.getContext(),
                message.getSentAt()
        );
    }

    private ChatBox load(Long chatBoxId) {
        return chatBoxRepo.findById(chatBoxId).orElseThrow(() -> new NotFoundException("Ticket not found"));
    }

    private ChatBox loadForUpdate(Long chatBoxId) {
        return chatBoxRepo.findByIdForUpdate(chatBoxId).orElseThrow(() -> new NotFoundException("Ticket not found"));
    }

    private static void requireUnfinished(ChatBox chatBox) {
        if (chatBox.getStatus() == TicketStatus.CLOSED) {
            throw new BadRequestException("The ticket is closed");
        }
        if (chatBox.getStatus() == TicketStatus.RESOLVED) {
            throw new BadRequestException("The ticket is already resolved");
        }
    }

    private static boolean isOwner(ChatBox chatBox, User user) {
        return chatBox.getStudent().getId().equals(user.getId());
    }

    @Transactional
    public ChatBoxDTO createChatBox(User user, CreateChatBoxRequest request) {
        // queue one student's requests, or parallel ones all count before any of them has saved
        clubMemberRepo.lockUser(user.getId());
        int activeCount = chatBoxRepo.countByStudentAndStatusIn(user,
                List.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS));
        if (activeCount >= MAX_ACTIVE_CHATBOXES) {
            throw new BadRequestException("You already have " + MAX_ACTIVE_CHATBOXES + " active tickets. "
                    + "Please close an existing one before raising a new one");
        }
        ChatBox chatBox = new ChatBox();
        chatBox.setStudent(user);
        chatBox.setSubject(request.getSubject());
        chatBox.setStatus(TicketStatus.OPEN);
        chatBox.setLastMessageAt(LocalDateTime.now());
        chatBoxRepo.save(chatBox);

        Message opening = new Message();
        opening.setChatBox(chatBox);
        opening.setSender(user);
        opening.setContext(request.getFirstMessage());
        messageRepo.save(opening);
        return toDTO(chatBox);
    }

    /** Only the ticket's student or an admin may post; the first admin to reply claims an unassigned ticket. */
    @Transactional
    public MessageDTO sendMessage(User user, Long chatBoxId, SendMessageRequest request) {
        ChatBox chatBox = loadForUpdate(chatBoxId);
        boolean isStudent = isOwner(chatBox, user);
        if (!isStudent) {
            if (user.getRole() != Role.ADMIN) {
                throw new ForbiddenException("You are not part of this conversation");
            }
            if (chatBox.getAdmin() != null && !chatBox.getAdmin().getId().equals(user.getId())) {
                throw new ForbiddenException("This ticket is handled by another admin");
            }
        }
        requireUnfinished(chatBox);
        if (!isStudent && chatBox.getAdmin() == null) {
            chatBox.setAdmin(user);
            chatBox.setStatus(TicketStatus.IN_PROGRESS);
        }

        Message message = new Message();
        message.setSender(user);
        message.setContext(request.getContext());
        message.setSentAt(LocalDateTime.now());
        message.setChatBox(chatBox);
        messageRepo.save(message);
        chatBox.setLastMessageAt(LocalDateTime.now());

        MessageDTO dto = toMessageDTO(message);
        User recipient = isStudent ? chatBox.getAdmin() : chatBox.getStudent();
        if (recipient != null) {
            events.publishEvent(new ChatMessageSentEvent(recipient.getEmail(), dto));
        }
        return dto;
    }

    public List<ChatBoxDTO> unsignedChatBoxes() {
        return chatBoxRepo.findByStatusAndAdminIsNull(TicketStatus.OPEN).stream().map(this::toDTO).toList();
    }

    public List<ChatBoxDTO> getAssignedChatBoxes(User admin) {
        return chatBoxRepo.findByAdmin(admin).stream().map(this::toDTO).toList();
    }

    public List<ChatBoxDTO> getStudentChatBoxes(User user) {
        return chatBoxRepo.findByStudent(user).stream().map(this::toDTO).toList();
    }

    @Transactional
    public ChatBoxDTO takeTicket(User user, Long chatBoxId) {
        ChatBox chatBox = loadForUpdate(chatBoxId);
        requireUnfinished(chatBox);
        if (chatBox.getAdmin() != null) {
            throw new ConflictException("Ticket is already taken by another admin");
        }
        chatBox.setAdmin(user);
        chatBox.setStatus(TicketStatus.IN_PROGRESS);
        chatBoxRepo.save(chatBox);
        return toDTO(chatBox);
    }

    /** Messages of a ticket: visible to its student and to any admin. */
    @Transactional
    public List<MessageDTO> getTicket(User user, Long chatBoxId) {
        ChatBox chatBox = load(chatBoxId);
        if (!isOwner(chatBox, user) && user.getRole() != Role.ADMIN) {
            throw new ForbiddenException("This ticket doesn't belong to you");
        }
        return messageRepo.findByChatBoxOrderBySentAtAsc(chatBox).stream().map(this::toMessageDTO).toList();
    }

    @Transactional
    public ChatBoxDTO closeTicket(User user, Long chatBoxId) {
        ChatBox chatBox = loadForUpdate(chatBoxId);
        if (!isOwner(chatBox, user)) {
            throw new ForbiddenException("This ticket doesn't belong to you");
        }
        requireUnfinished(chatBox);
        chatBox.setStatus(TicketStatus.CLOSED);
        chatBoxRepo.save(chatBox);
        return toDTO(chatBox);
    }

    @Transactional
    public ChatBoxDTO resolve(User user, Long chatBoxId) {
        ChatBox chatBox = loadForUpdate(chatBoxId);
        if (chatBox.getAdmin() == null) {
            throw new BadRequestException("Take the ticket before resolving it");
        }
        if (!chatBox.getAdmin().getId().equals(user.getId())) {
            throw new ForbiddenException("This ticket doesn't belong to you");
        }
        requireUnfinished(chatBox);
        chatBox.setStatus(TicketStatus.RESOLVED);
        chatBoxRepo.save(chatBox);
        return toDTO(chatBox);
    }
}
