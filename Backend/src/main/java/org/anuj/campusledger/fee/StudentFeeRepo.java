package org.anuj.campusledger.fee;

import jakarta.persistence.LockModeType;
import org.anuj.campusledger.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface StudentFeeRepo extends JpaRepository<StudentFee, Long> {
    List<StudentFee> findByStudent(User user);

    List<StudentFee> findByStudentAndFeeRequest_Semester(User user, Integer semester);

    List<StudentFee> findByStudentAndFeeStatus(User student, FeeStatus feeStatus);

    Page<StudentFee> findByStudent(User user, Pageable pageable);

    /** Row lock so two simultaneous payments for one fee cannot both succeed. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select f from StudentFee f where f.id = :id")
    Optional<StudentFee> findByIdForUpdate(Long id);
}
