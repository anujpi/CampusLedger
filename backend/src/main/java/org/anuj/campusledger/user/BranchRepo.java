package org.anuj.campusledger.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface BranchRepo extends JpaRepository<Branch,Long> {
    /** "v branch" is the same branch as "V Branch"; the oldest wins if old data already holds both. */
    Optional<Branch> findFirstByCourseIgnoreCaseOrderById(String course);
}
