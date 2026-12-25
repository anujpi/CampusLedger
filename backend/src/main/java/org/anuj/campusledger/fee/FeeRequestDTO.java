package org.anuj.campusledger.fee;

import java.math.BigDecimal;
import java.time.LocalDate;

public record FeeRequestDTO(Long id, String title, String description, Integer semester, BigDecimal amount,
                            LocalDate dueDate, Integer targetYear, LocalDate createdAt, String branch) {

    public static FeeRequestDTO from(FeeRequest r) {
        return new FeeRequestDTO(r.getId(), r.getTitle(), r.getDescription(), r.getSemester(), r.getAmount(),
                r.getDueDate(), r.getTargetYear(), r.getCreatedAt(),
                r.getTargetBranch() == null ? null : r.getTargetBranch().getCourse());
    }
}
