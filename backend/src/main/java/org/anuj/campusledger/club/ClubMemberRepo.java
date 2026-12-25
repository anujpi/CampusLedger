package org.anuj.campusledger.club;

import jakarta.persistence.LockModeType;
import org.anuj.campusledger.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ClubMemberRepo extends JpaRepository<ClubMember, Long> {
    List<ClubMember> findByUserId(Long userId);

    List<ClubMember> findByClubIdAndStatus(Long clubId, MemberShipStatus status);

    boolean existsByClubIdAndRoleAndStatus(Long clubId, ClubRole clubRole, MemberShipStatus status);

    boolean existsByClubIdAndUserId(Long clubId, Long userId);

    boolean existsByClubIdAndUserIdAndRoleInAndStatus(Long clubId, Long userId, Collection<ClubRole> roles,
                                                      MemberShipStatus status);

    Optional<ClubMember> findByClubIdAndUserId(Long clubId, Long userId);

    boolean existsByUserIdAndStatus(Long userId, MemberShipStatus status);

    boolean existsByClubIdAndUserIdAndStatus(Long clubId, Long userId, MemberShipStatus status);

    boolean existsByUserIdAndStatusAndClubIdNot(Long userId, MemberShipStatus status, Long clubId);

    void deleteByUserIdAndStatusAndClubIdNot(Long userId, MemberShipStatus status, Long clubId);

    /** Row lock on the user, so two clubs cannot activate the same student at the same moment. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :userId")
    Optional<User> lockUser(Long userId);
}
