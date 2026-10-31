package org.anuj.campusledger.csv;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** A generated first-login password, kept only until the admin downloads it once (then the row is deleted). */
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Entity
public class CredentialRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String rawPassword;
    private LocalDateTime createdAt = LocalDateTime.now();
}
