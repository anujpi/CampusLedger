package org.anuj.campusledger.chat;

import jakarta.persistence.LockModeType;
import org.anuj.campusledger.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ChatBoxRepo extends JpaRepository<ChatBox,Long> {

    int countByStudentAndStatusIn(User user, Collection<TicketStatus> statuses);

    /** Row lock: two writers on one ticket queue up, and the second sees what the first did. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ChatBox c where c.id = :id")
    Optional<ChatBox> findByIdForUpdate(Long id);

    List<ChatBox> findByStatusAndAdminIsNull(TicketStatus ticketStatus);

    List<ChatBox> findByAdmin(User admin);

    List<ChatBox> findByStudent(User user);
}
