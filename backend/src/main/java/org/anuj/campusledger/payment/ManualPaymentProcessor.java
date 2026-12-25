package org.anuj.campusledger.payment;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * The simulated gateway: no money moves, every charge succeeds with a generated reference.
 * This is what the app uses today; payments in CampusLedger are not real.
 */
@Component
@ConditionalOnProperty(prefix = "app.payment", name = "gateway", havingValue = "MANUAL", matchIfMissing = true)
public class ManualPaymentProcessor implements PaymentProcessor {

    @Override
    public PaymentGateway gateway() {
        return PaymentGateway.MANUAL;
    }

    @Override
    public PaymentOutcome charge(PaymentCharge charge) {
        String transactionId = "TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        return new PaymentOutcome(transactionId, PaymentStatus.SUCCESS);
    }
}
