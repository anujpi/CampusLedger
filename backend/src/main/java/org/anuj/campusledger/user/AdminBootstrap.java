package org.anuj.campusledger.user;

import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Creates the first admin on an empty database from {@code app.admin.*}.
 * With no configured password a random one is generated and logged once, and must be changed at first login.
 */
@Component
@RequiredArgsConstructor
public class AdminBootstrap implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    private static final String PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties props;

    @Override
    public void run(String... args) {
        AppProperties.Admin cfg = props.admin();
        String email = cfg.email().trim().toLowerCase(Locale.ROOT);
        if (!userRepo.findAllByEmailIgnoreCase(email).isEmpty()) {
            return;
        }
        boolean generated = cfg.password() == null || cfg.password().isBlank();
        String password = generated ? randomPassword() : cfg.password();

        User admin = new User();
        admin.setEmail(email);
        admin.setFullName(cfg.fullName());
        admin.setRole(Role.ADMIN);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setActive(true);
        admin.setMustChangePassword(generated);
        userRepo.save(admin);

        if (generated) {
            log.warn("Bootstrap admin created: {} / {}  (generated, shown once, change it at first login)",
                    email, password);
        } else {
            log.info("Bootstrap admin created: {}", email);
        }
    }

    private static String randomPassword() {
        SecureRandom random = new SecureRandom();
        StringBuilder sb = new StringBuilder(16);
        for (int i = 0; i < 16; i++) {
            sb.append(PASSWORD_CHARS.charAt(random.nextInt(PASSWORD_CHARS.length())));
        }
        return sb.toString();
    }
}
