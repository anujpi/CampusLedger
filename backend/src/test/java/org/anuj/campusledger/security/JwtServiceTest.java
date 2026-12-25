package org.anuj.campusledger.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.anuj.campusledger.config.AppProperties;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtServiceTest {
    private static final String SECRET = "unit-test-secret-that-is-long-enough-for-hs256";

    private static JwtService serviceWith(String secret, long expirationMinutes) {
        return new JwtService(new AppProperties(new AppProperties.Jwt(secret, expirationMinutes), null, null, null));
    }

    @Test
    void tokenRoundTripReturnsTheSubject() {
        JwtService jwt = serviceWith(SECRET, 60);
        assertEquals("a@b.com", jwt.extractUsername(jwt.generateToken("a@b.com", false)));
    }

    @Test
    void expiredTokenIsRejected() {
        JwtService jwt = serviceWith(SECRET, -1);
        String token = jwt.generateToken("a@b.com", false);
        assertThrows(ExpiredJwtException.class, () -> jwt.extractUsername(token));
    }

    @Test
    void tamperedTokenIsRejected() {
        JwtService jwt = serviceWith(SECRET, 60);
        String token = jwt.generateToken("a@b.com", false);
        int signatureStart = token.lastIndexOf('.') + 1;
        char flipped = token.charAt(signatureStart + 3) == 'A' ? 'B' : 'A';
        String tampered = token.substring(0, signatureStart + 3) + flipped + token.substring(signatureStart + 4);
        assertThrows(JwtException.class, () -> jwt.extractUsername(tampered));
    }

    @Test
    void tokenSignedWithAnotherSecretIsRejected() {
        String foreign = serviceWith("another-secret-another-secret-another-secret", 60).generateToken("a@b.com", false);
        assertThrows(JwtException.class, () -> serviceWith(SECRET, 60).extractUsername(foreign));
    }

    @Test
    void shortSecretFailsStartup() {
        assertThrows(IllegalStateException.class, () -> serviceWith("too-short", 60));
    }

    @Test
    void missingSecretFailsStartup() {
        assertThrows(IllegalStateException.class, () -> serviceWith(null, 60));
    }
}
