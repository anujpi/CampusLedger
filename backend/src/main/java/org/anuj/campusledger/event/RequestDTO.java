package org.anuj.campusledger.event;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record RequestDTO(@NotBlank @Size(max = 150) String name, @Size(max = 5000) String description,
                         LocalDateTime createdAt, LocalDateTime dueDate, String clubName,
                         @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal amount, Boolean solo, @Positive Integer teamSize,
                         @Size(max = 200) String venue) {
}
