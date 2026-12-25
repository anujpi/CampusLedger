package org.anuj.campusledger.fee;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
public class CreateFeeRequestDTO {
    @NotBlank
    @Size(max = 150)
    private String title;
    @Size(max = 1000)
    private String description;
    @NotNull
    @Positive
    @Digits(integer = 10, fraction = 2)
    private BigDecimal amount;
    @NotNull
    @Future
    private LocalDate dueDate;
    @NotNull
    @Min(1) @Max(4)
    private Integer targetYear;
    @NotNull
    @Min(1) @Max(8)
    private Integer semester;
    @NotNull
    private Long branchId;
}
