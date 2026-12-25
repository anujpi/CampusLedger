package org.anuj.campusledger.club;

import org.anuj.campusledger.user.User;

import java.time.LocalDate;

public record ClubMemberDTO(Long id, UserRef user, ClubRole role, MemberShipStatus status,
                            LocalDate joinedAt, LocalDate leftAt) {

    public record UserRef(Long id, String fullName, String email) {
    }

    static ClubMemberDTO from(ClubMember m) {
        return of(m, m.getUser().getEmail());
    }

    static ClubMemberDTO withoutEmail(ClubMember m) {
        return of(m, null);
    }

    private static ClubMemberDTO of(ClubMember m, String email) {
        User u = m.getUser();
        return new ClubMemberDTO(m.getId(), new UserRef(u.getId(), u.getFullName(), email),
                m.getRole(), m.getStatus(), m.getJoinedAt(), m.getLeftAt());
    }
}
