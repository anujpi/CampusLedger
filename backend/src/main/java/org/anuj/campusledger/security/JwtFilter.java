package org.anuj.campusledger.security;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Reads the bearer token. A missing, expired, tampered or unknown-user token just leaves the request
 * unauthenticated; the entry point then answers 401 for protected routes.
 */
@Component
@RequiredArgsConstructor
public class JwtFilter extends OncePerRequestFilter {
    /** The only routes a user flagged with mustChangePassword may call (login is public anyway). */
    private static final Set<String> PASSWORD_CHANGE_ROUTES =
            Set.of("/api/auth/change-password", "/api/auth/me", "/api/auth/login");

    private final JwtService jwtService;
    private final MyUserDetailsService myUserDetailsService;
    private final JsonErrorHandlers errorHandlers;

    /** Reads the flag from the database row, not from the token, so it cannot be bypassed with an old token. */
    private static boolean mustChangePassword(UserDetails userDetails) {
        return userDetails instanceof MyCustomUserDetails d && Boolean.TRUE.equals(d.getUser().getMustChangePassword());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("Bearer ")
                && SecurityContextHolder.getContext().getAuthentication() == null) {
            String token = authHeader.substring(7);
            try {
                UserDetails userDetails = myUserDetailsService.loadUserByUsername(jwtService.extractUsername(token));
                if (userDetails.isEnabled() && jwtService.isTokenValid(token, userDetails)) {
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails, null, userDetails.getAuthorities());
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                    if (mustChangePassword(userDetails) && !PASSWORD_CHANGE_ROUTES.contains(request.getRequestURI())) {
                        errorHandlers.forbidden(request, response, "You must change your password before continuing");
                        return;
                    }
                }
            } catch (JwtException | IllegalArgumentException | UsernameNotFoundException e) {
                logger.debug("Ignoring invalid bearer token: " + e.getMessage());
            }
        }
        filterChain.doFilter(request, response);
    }
}
