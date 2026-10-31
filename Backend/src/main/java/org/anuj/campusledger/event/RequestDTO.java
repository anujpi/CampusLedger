package org.anuj.campusledger.event;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record RequestDTO(@NotBlank @Size(max = 150) String name, @Size(max = 5000) String description,
                         LocalDateTime createdAt, @Future LocalDateTime dueDate, String clubName,
                         @PositiveOrZero BigDecimal amount, Boolean solo, @Positive Integer teamSize,
                         @Size(max = 200) String venue) {
}
