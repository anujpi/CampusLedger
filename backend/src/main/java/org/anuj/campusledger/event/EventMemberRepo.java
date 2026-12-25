package org.anuj.campusledger.event;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface EventMemberRepo extends JpaRepository<EventMember, Long> {
    boolean existsByUserIdAndEventId(Long userId, Long eventId);

    Optional<EventMember> findByUserIdAndEventId(Long userId, Long eventId);

    boolean existsByEventId(Long eventId);

    /** Same row lock as below, so a registration cannot be cancelled while it is being paid. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from EventMember m where m.user.id = :userId and m.event.id = :eventId")
    Optional<EventMember> findForUpdate(Long userId, Long eventId);

    List<EventMember> findAllByEventId(Long eventId);

    List<EventMember> findAllByUserId(Long userId);

    /** Row lock so two simultaneous payments for one registration cannot both succeed. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from EventMember m where m.id = :id")
    Optional<EventMember> findByIdForUpdate(Long id);
}
