package org.anuj.campusledger.notification;

import java.time.LocalDate;

public record FeeNotificationDTO(
        Long id,
        String title,
        String context,
        Integer semester,
        LocalDate createdAt,
        LocalDate dueDate
) {
}
