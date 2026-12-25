package org.anuj.campusledger.chat;

import org.anuj.campusledger.club.ClubMemberRepo;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.notification.ChatMessageSentEvent;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class ChatBoxServiceTest {
    @Mock ChatBoxRepo chatBoxRepo;
    @Mock MessageRepo messageRepo;
    @Mock ApplicationEventPublisher events;
    @Mock ClubMemberRepo clubMemberRepo;

    ChatBoxService service;
    User owner = user(1L, Role.STUDENT);
    User stranger = user(2L, Role.STUDENT);
    User admin = user(3L, Role.ADMIN);
    User otherAdmin = user(4L, Role.ADMIN);
    ChatBox ticket;

    @BeforeEach
    void setUp() {
        service = new ChatBoxService(chatBoxRepo, messageRepo, events, clubMemberRepo);
        ticket = new ChatBox();
        ticket.setId(7L);
        ticket.setStudent(owner);
        ticket.setSubject("Fee question");
        ticket.setStatus(TicketStatus.OPEN);
        lenient().when(chatBoxRepo.findById(7L)).thenReturn(Optional.of(ticket));
        lenient().when(chatBoxRepo.findByIdForUpdate(7L)).thenReturn(Optional.of(ticket));
    }

    @Test
    void strangerCannotPost() {
        assertThrows(ForbiddenException.class, () -> service.sendMessage(stranger, 7L, message("hi")));
        verifyNoInteractions(messageRepo);
    }

    @Test
    void strangerCannotReadTheThread() {
        assertThrows(ForbiddenException.class, () -> service.getTicket(stranger, 7L));
    }

    @Test
    void ownerCanPostAndReadWithoutAnAdminAssigned() {
        service.sendMessage(owner, 7L, message("hello"));

        assertNull(ticket.getAdmin());
        assertDoesNotThrow(() -> service.getTicket(owner, 7L));
    }

    @Test
    void anyAdminCanReadAndTheFirstReplyClaimsTheTicket() {
        assertDoesNotThrow(() -> service.getTicket(admin, 7L));

        service.sendMessage(admin, 7L, message("on it"));

        assertEquals(admin, ticket.getAdmin());
        assertEquals(TicketStatus.IN_PROGRESS, ticket.getStatus());
        ArgumentCaptor<ChatMessageSentEvent> pushed = ArgumentCaptor.forClass(ChatMessageSentEvent.class);
        verify(events).publishEvent(pushed.capture());
        assertEquals(owner.getEmail(), pushed.getValue().recipientEmail());
    }

    @Test
    void secondAdminCannotStealAnAssignedTicket() {
        ticket.setAdmin(admin);
        ticket.setStatus(TicketStatus.IN_PROGRESS);

        assertThrows(ForbiddenException.class, () -> service.sendMessage(otherAdmin, 7L, message("mine now")));
        assertEquals(admin, ticket.getAdmin());
    }

    @Test
    void closedTicketRejectsMessagesAndCannotBeTaken() {
        ticket.setStatus(TicketStatus.CLOSED);

        assertThrows(BadRequestException.class, () -> service.sendMessage(owner, 7L, message("still there?")));
        assertThrows(BadRequestException.class, () -> service.takeTicket(admin, 7L));
    }

    @Test
    void aFinishedTicketCannotBeReopenedResolvedClosedOrWrittenTo() {
        ticket.setAdmin(admin);
        for (TicketStatus finished : new TicketStatus[]{TicketStatus.CLOSED, TicketStatus.RESOLVED}) {
            ticket.setStatus(finished);

            assertThrows(BadRequestException.class, () -> service.resolve(admin, 7L));
            assertThrows(BadRequestException.class, () -> service.closeTicket(owner, 7L));
            assertThrows(BadRequestException.class, () -> service.sendMessage(owner, 7L, message("and another")));
            assertThrows(BadRequestException.class, () -> service.sendMessage(admin, 7L, message("one more")));
            assertEquals(finished, ticket.getStatus());
        }
    }

    @Test
    void resolvingAnUntakenTicketIsABadRequestNotAnNpe() {
        assertThrows(BadRequestException.class, () -> service.resolve(admin, 7L));
    }

    private static User user(Long id, Role role) {
        User u = new User();
        u.setId(id);
        u.setFullName("User " + id);
        u.setEmail("u" + id + "@campus.test");
        u.setRole(role);
        return u;
    }

    private static SendMessageRequest message(String text) {
        SendMessageRequest r = new SendMessageRequest();
        r.setContext(text);
        return r;
    }
}
