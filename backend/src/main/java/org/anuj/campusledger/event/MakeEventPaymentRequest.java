package org.anuj.campusledger.event;

import jakarta.validation.constraints.NotNull;
import org.anuj.campusledger.payment.PaymentMode;

public record MakeEventPaymentRequest(@NotNull Long eventMemberId, @NotNull PaymentMode paymentMode) {
}
