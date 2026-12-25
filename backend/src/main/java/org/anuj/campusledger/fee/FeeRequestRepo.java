package org.anuj.campusledger.fee;

import jakarta.persistence.LockModeType;
import org.anuj.campusledger.user.Branch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface FeeRequestRepo extends JpaRepository<FeeRequest, Long> {
    List<FeeRequest> findByTargetYear(Integer year);

    /** Row lock on the branch, so the same fee cannot be raised twice at the same moment. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Branch b where b.id = :branchId")
    Optional<Branch> lockBranch(Long branchId);

    @Query("select count(f) > 0 from FeeRequest f where lower(trim(f.title)) = lower(:title) "
            + "and f.targetBranch = :branch and f.targetYear = :year and f.semester = :semester")
    boolean alreadyRaised(String title, Branch branch, Integer year, Integer semester);
}
