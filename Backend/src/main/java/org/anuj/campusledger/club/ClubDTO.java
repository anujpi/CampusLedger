package org.anuj.campusledger.club;

import java.time.LocalDate;

public record ClubDTO(Long id, String name, String description, Boolean isActive, LocalDate createdAt) {
    static ClubDTO from(Club c) {
        return new ClubDTO(c.getId(), c.getName(), c.getDescription(), c.getIsActive(), c.getCreatedAt());
    }
}
