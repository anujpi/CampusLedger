package org.anuj.campusledger.payment;

import java.math.BigDecimal;

/** What the processor is asked to collect. */
public record PaymentCharge(BigDecimal amount, PaymentMode mode, String payerEmail, String description) {
}
