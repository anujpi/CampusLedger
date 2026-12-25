package org.anuj.campusledger.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.anuj.campusledger.config.AppProperties;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

@Service
public class JwtService {
    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKey signingKey;
    private final long expirationMillis;

    public JwtService(AppProperties props) {
        String secret = props.jwt().secret();
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "app.jwt.secret (JWT_SECRET) must be at least " + MIN_SECRET_BYTES + " bytes long");
        }
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMillis = props.jwt().expirationMinutes() * 60_000L;
    }

    public String generateToken(String username, boolean mustChangePassword) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .claims(Map.of("mustChangePassword", mustChangePassword))
                .subject(username)
                .issuedAt(new Date(now))
                .expiration(new Date(now + expirationMillis))
                .signWith(signingKey)
                .compact();
    }

    /** Verifies signature and expiry; throws a {@code JwtException} when the token is not acceptable. */
    public String extractUsername(String token) {
        return parse(token).getSubject();
    }

    /** The one place HTTP and WebSocket both decide whether a token still counts for this user. */
    public boolean isTokenValid(String token, UserDetails userDetails) {
        Claims claims = parse(token);
        if (!claims.getSubject().equals(userDetails.getUsername())) {
            return false;
        }
        Instant changedAt = userDetails instanceof MyCustomUserDetails d ? d.getUser().getPasswordChangedAt() : null;
        // iat has second precision, and passwordChangedAt is stored truncated to seconds to match
        return changedAt == null
                || claims.getIssuedAt() != null && !claims.getIssuedAt().toInstant().isBefore(changedAt);
    }

    private Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
