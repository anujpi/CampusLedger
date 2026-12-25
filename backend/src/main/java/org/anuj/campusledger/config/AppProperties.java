package org.anuj.campusledger.config;

import org.anuj.campusledger.payment.PaymentGateway;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Typed view of the {@code app.*} settings in application.properties.
 * Every value that differs between machines (secrets, origins, bootstrap admin) lives here.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Cors cors, Admin admin, Payment payment) {

    public record Jwt(String secret, long expirationMinutes) {
    }

    public record Cors(List<String> allowedOrigins) {
    }

    /** Bootstrap admin account. If {@code password} is blank a random one is generated and logged once. */
    public record Admin(String email, String fullName, String password) {
    }

    public record Payment(PaymentGateway gateway) {
    }
}
