package org.anuj.campusledger.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RequiredArgsConstructor
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        // the socket address, not X-Forwarded-For, which any client can fake
        return ResponseEntity.ok(authService.login(request, http.getRemoteAddr()));
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, String>> changePassword(
            @AuthenticationPrincipal MyCustomUserDetails currentUser,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        String token = authService.changePassword(currentUser.getUsername(), request);
        return ResponseEntity.ok(Map.of("message", "Password changed", "token", token));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(@AuthenticationPrincipal MyCustomUserDetails currentUser) {
        var user = currentUser.getUser();
        return ResponseEntity.ok(Map.of(
                "id", user.getId(),
                "email", user.getEmail(),
                "fullName", user.getFullName(),
                "role", user.getRole().name(),
                "mustChangePassword", Boolean.TRUE.equals(user.getMustChangePassword())
        ));
    }
}
