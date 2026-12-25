package org.anuj.campusledger.club;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NewClubDTO(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 1000) String description
) {
}
