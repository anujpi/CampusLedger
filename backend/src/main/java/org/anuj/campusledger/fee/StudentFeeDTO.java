package org.anuj.campusledger.fee;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A student's fee as the API shows it. The student is implicit (the caller), so it is not repeated. */
public record StudentFeeDTO(Long id, FeeRequestDTO feeRequest, LocalDate dueDate, BigDecimal amount,
                            FeeStatus feeStatus, LocalDate paidAt, LocalDate createdAt) {

    public static StudentFeeDTO from(StudentFee f) {
        return new StudentFeeDTO(f.getId(), FeeRequestDTO.from(f.getFeeRequest()), f.getDueDate(), f.getAmount(),
                f.getFeeStatus(), f.getPaidAt(), f.getCreatedAt());
    }
}
