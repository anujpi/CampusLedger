package org.anuj.campusledger.club;

import java.time.LocalDate;

public record ClubDTO(Long id, String name, String description, Boolean isActive, LocalDate createdAt,
                      /** The viewer's own membership; both null when there is none */
                      MemberShipStatus myStatus, ClubRole myRole) {
    static ClubDTO from(Club c, ClubMember mine) {
        return new ClubDTO(c.getId(), c.getName(), c.getDescription(), c.getIsActive(), c.getCreatedAt(),
                mine == null ? null : mine.getStatus(), mine == null ? null : mine.getRole());
    }
}
