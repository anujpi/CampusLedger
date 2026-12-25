package org.anuj.campusledger.chat;

import java.time.LocalDateTime;

public record MessageDTO(
        Long id,
        /** The ticket this message belongs to */
        Long chatBoxId,
        String sender,
        String senderRole,
        String context,
        LocalDateTime sendAT
) {
}
