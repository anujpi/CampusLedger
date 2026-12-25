package org.anuj.campusledger.notification;

import org.anuj.campusledger.chat.MessageDTO;

/** A ticket message was committed; pushed to the other party on {@code /user/queue/messages}. */
public record ChatMessageSentEvent(String recipientEmail, MessageDTO message) {
}
