package org.anuj.campusledger.notification;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

/**
 * The only class that talks to the STOMP broker. Services publish plain Spring events inside their
 * transaction; the push happens after commit, so a rolled-back change never notifies anyone.
 */
@Component
@RequiredArgsConstructor
public class RealtimeNotificationListener {
    private final SimpMessagingTemplate messagingTemplate;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(FeeRequestCreatedEvent e) {
        e.studentEmails().forEach(email ->
                messagingTemplate.convertAndSendToUser(email, "/queue/notifications", e.notification()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(ClubEventPublishedEvent e) {
        Object chatLine = Map.of("senderName", "System", "content", e.chatLine(), "isSystem", true);
        messagingTemplate.convertAndSend("/topic/club/" + e.clubId() + "/chat", chatLine);
        e.memberEmails().forEach(email ->
                messagingTemplate.convertAndSendToUser(email, "/queue/club-notifications", e.notification()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(ClubInviteBroadcastEvent e) {
        messagingTemplate.convertAndSend("/topic/club-invites", (Object) Map.of(
                "clubId", e.clubId(),
                "clubName", e.clubName(),
                "description", e.description(),
                "leaderName", e.leaderName()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(ChatMessageSentEvent e) {
        messagingTemplate.convertAndSendToUser(e.recipientEmail(), "/queue/messages", e.message());
    }
}
