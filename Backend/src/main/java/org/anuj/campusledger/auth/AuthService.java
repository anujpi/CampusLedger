package org.anuj.campusledger.auth;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;

    public LoginResponse login(LoginRequest request) {
        Authentication auth = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.getEmail(), request.getPassword()));
        MyCustomUserDetails userDetails = (MyCustomUserDetails) auth.getPrincipal();
        User user = userDetails.getUser();
        boolean mustChange = Boolean.TRUE.equals(user.getMustChangePassword());
        return new LoginResponse(jwtService.generateToken(user.getEmail(), mustChange), user.getRole().name(), mustChange);
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepo.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepo.save(user);
    }
}
