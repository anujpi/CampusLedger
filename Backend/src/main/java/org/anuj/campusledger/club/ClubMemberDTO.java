package org.anuj.campusledger.club;

import org.anuj.campusledger.user.User;

import java.time.LocalDate;

public record ClubMemberDTO(Long id, UserRef user, ClubRole role, MemberShipStatus status,
                            LocalDate joinedAt, LocalDate leftAt) {

    public record UserRef(Long id, String fullName, String email) {
    }

    static ClubMemberDTO from(ClubMember m) {
        User u = m.getUser();
        return new ClubMemberDTO(m.getId(), new UserRef(u.getId(), u.getFullName(), u.getEmail()),
                m.getRole(), m.getStatus(), m.getJoinedAt(), m.getLeftAt());
    }
}
