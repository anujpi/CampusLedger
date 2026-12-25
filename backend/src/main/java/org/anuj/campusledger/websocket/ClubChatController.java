package org.anuj.campusledger.websocket;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.club.ClubService;
import org.anuj.campusledger.common.exception.ApiException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.anuj.campusledger.user.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.security.Principal;

/**
 * Club chat. Clients send to {@code /app/club/{id}/chat}; this handler checks membership, takes the sender
 * name from the authenticated user (never from the payload) and broadcasts to {@code /topic/club/{id}/chat}.
 * Messages are relayed live and not stored.
 */
@Controller
@RequiredArgsConstructor
public class ClubChatController {
    private static final Logger log = LoggerFactory.getLogger(ClubChatController.class);

    private final ClubService clubService;

    public record ChatInput(@NotBlank @Size(max = 2000) String content) {
    }

    public record ChatOutput(String senderName, String content, boolean isSystem, Long senderId) {
    }

    @MessageMapping("/club/{clubId}/chat")
    @SendTo("/topic/club/{clubId}/chat")
    public ChatOutput send(@DestinationVariable Long clubId, @Valid @Payload ChatInput input, Principal principal) {
        User sender = ((MyCustomUserDetails) ((Authentication) principal).getPrincipal()).getUser();
        if (!clubService.isActiveMember(clubId, sender.getId())) {
            throw new ForbiddenException("Only active club members can chat");
        }
        return new ChatOutput(sender.getFullName(), input.content().trim(), false, sender.getId());
    }

    @MessageExceptionHandler
    void onError(Exception e) {
        if (e instanceof ApiException) {
            log.warn("Club chat message rejected: {}", e.getMessage());
        } else {
            log.warn("Club chat message dropped: {}", e.toString());
        }
    }
}
