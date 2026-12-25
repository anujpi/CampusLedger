package org.anuj.campusledger.payment;

/** What the processor reports back: the gateway's transaction reference and whether it went through. */
public record PaymentOutcome(String transactionId, PaymentStatus status) {
}
