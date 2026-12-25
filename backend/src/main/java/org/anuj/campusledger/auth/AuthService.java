package org.anuj.campusledger.auth;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

@RequiredArgsConstructor
@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;
    private final LoginThrottle throttle;
    private final ApplicationEventPublisher events;

    public LoginResponse login(LoginRequest request, String clientIp) {
        // upper then lower, like the case-insensitive user lookup: the long s and dotless i are s and i there
        String key = clientIp + "|" + request.getEmail().toUpperCase(Locale.ROOT).toLowerCase(Locale.ROOT);
        throttle.attempt(key);
        Authentication auth = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.getEmail(), request.getPassword()));
        throttle.succeeded(key);
        MyCustomUserDetails userDetails = (MyCustomUserDetails) auth.getPrincipal();
        User user = userDetails.getUser();
        boolean mustChange = Boolean.TRUE.equals(user.getMustChangePassword());
        return new LoginResponse(jwtService.generateToken(user.getEmail(), mustChange), user.getRole().name(), mustChange);
    }

    @Transactional
    public String changePassword(String email, ChangePasswordRequest request) {
        User user = userRepo.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
        // a stolen token must not become unlimited guesses at the password
        String key = "change|" + email;
        throttle.attempt(key);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        throttle.succeeded(key);
        if (request.getNewPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadRequestException("New password is too long. Use at most 72 characters.");
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new BadRequestException("New password must be different from the current one");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setMustChangePassword(false);
        user.setPasswordChangedAt(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        userRepo.save(user);
        events.publishEvent(new PasswordChangedEvent(user.getEmail()));
        return jwtService.generateToken(user.getEmail(), false);
    }
}
