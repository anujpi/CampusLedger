package org.anuj.campusledger.csv;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CredentialRepo extends JpaRepository<CredentialRecord, Long> {
}
