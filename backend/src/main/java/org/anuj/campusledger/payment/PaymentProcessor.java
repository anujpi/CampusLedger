package org.anuj.campusledger.payment;

/**
 * Strategy for moving money. {@link PaymentService} owns the business rules (who may pay what, locking,
 * receipts) and delegates only the actual charge to the processor selected by {@code app.payment.gateway}.
 *
 * <p>To add a real gateway, implement this interface (e.g. a {@code RazorpayPaymentProcessor} that creates and
 * verifies an order), annotate it with
 * {@code @ConditionalOnProperty(prefix = "app.payment", name = "gateway", havingValue = "RAZORPAY")}
 * and set {@code PAYMENT_GATEWAY=RAZORPAY}. Nothing else changes.
 */
public interface PaymentProcessor {

    /** The gateway recorded on every payment this processor handles. */
    PaymentGateway gateway();

    PaymentOutcome charge(PaymentCharge charge);
}
