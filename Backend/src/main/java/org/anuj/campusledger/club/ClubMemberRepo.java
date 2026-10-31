package org.anuj.campusledger.club;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ClubMemberRepo extends JpaRepository<ClubMember, Long> {
    List<ClubMember> findByClubIdAndStatus(Long clubId, MemberShipStatus status);

    boolean existsByClubIdAndRole(Long clubId, ClubRole clubRole);

    boolean existsByClubIdAndUserId(Long clubId, Long userId);

    boolean existsByClubIdAndUserIdAndRoleIn(Long clubId, Long userId, Collection<ClubRole> roles);

    Optional<ClubMember> findByClubIdAndUserId(Long clubId, Long userId);

    boolean existsByUserIdAndStatus(Long userId, MemberShipStatus status);
}
