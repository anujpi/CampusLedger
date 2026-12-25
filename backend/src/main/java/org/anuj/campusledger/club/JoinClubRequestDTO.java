package org.anuj.campusledger.club;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code name} and {@code email} are accepted for compatibility; the applicant is always the logged-in user. */
public record JoinClubRequestDTO(@Size(max = 255) String name, @Size(max = 255) String email, @NotNull Long clubId) {
}
