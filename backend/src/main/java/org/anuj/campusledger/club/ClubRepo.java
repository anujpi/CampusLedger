package org.anuj.campusledger.club;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ClubRepo extends JpaRepository<Club, Long> {
    List<Club> findClubByIsActive(Boolean isActive);

    boolean existsByNameIgnoreCase(String name);

    Optional<Club> findClubByNameAndIsActive(String clubName, boolean isActive);
}
