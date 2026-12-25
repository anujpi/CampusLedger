package org.anuj.campusledger;

import com.jayway.jsonpath.JsonPath;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.anuj.campusledger.config.AppProperties;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthSecurityIT {
    private static final String ADMIN_ONLY = "/api/admin/csv/pending-credentials-count";
    private static final String STUDENT_EMAIL = "student@test.local";
    private static final String STUDENT_PASSWORD = "Student-Pass-1";
    private static final String FORCED_EMAIL = "forced@test.local";
    private static final String FORCED_PASSWORD = "Temp-Pass-1234";

    @Autowired MockMvc mvc;
    @Autowired JwtService jwtService;
    @Autowired UserRepo userRepo;
    @Autowired PasswordEncoder passwordEncoder;
    @Value("${app.admin.email}") String adminEmail;
    @Value("${app.admin.password}") String adminPassword;
    @Value("${app.jwt.secret}") String jwtSecret;

    @BeforeEach
    void ensureStudent() {
        saveStudent(STUDENT_EMAIL);
    }

    private void saveStudent(String email) {
        if (userRepo.findByEmail(email).isEmpty()) {
            User student = new User();
            student.setFullName("Test Student");
            student.setEmail(email);
            student.setPassword(passwordEncoder.encode(STUDENT_PASSWORD));
            student.setRole(Role.STUDENT);
            student.setActive(true);
            userRepo.save(student);
        }
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(loginJson(email, password)));
    }

    private String tokenIssuedAMinuteAgo(String email) {
        return Jwts.builder().subject(email)
                .issuedAt(Date.from(Instant.now().minusSeconds(60)))
                .expiration(Date.from(Instant.now().plusSeconds(600)))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    @Test
    void loginWithCorrectCredentialsReturnsAToken() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(adminEmail, adminPassword)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void wrongPasswordIs401WithTheStandardErrorBody() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(adminEmail, "not-the-password")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Invalid email or password"))
                .andExpect(jsonPath("$.path").value("/api/auth/login"));
    }

    @Test
    void invalidLoginBodyIs400WithFieldErrors() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"not-an-email\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void protectedRouteWithoutTokenIs401WithTheStandardErrorBody() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.path").value("/api/auth/me"));
    }

    @Test
    void garbageTokenIs401NotA500() throws Exception {
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer this.is.garbage"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiredTokenIs401NotA500() throws Exception {
        JwtService shortLived = new JwtService(new AppProperties(new AppProperties.Jwt(jwtSecret, -5), null, null, null));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + shortLived.generateToken(adminEmail, false)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void studentOnAdminRouteIs403() throws Exception {
        mvc.perform(get(ADMIN_ONLY).header("Authorization", bearer(STUDENT_EMAIL)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.path").value(ADMIN_ONLY));
    }

    @Test
    void userWhoMustChangePasswordIsLockedOutOfEverythingElse() throws Exception {
        resetForcedUser();
        String token = bearer(FORCED_EMAIL);

        mvc.perform(get("/api/student/fees").header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("You must change your password before continuing"))
                .andExpect(jsonPath("$.path").value("/api/student/fees"));
        mvc.perform(get("/api/auth/me").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true));
        // change-password reaches the controller (400 for the wrong current password, not the filter's 403)
        mvc.perform(post("/api/auth/change-password").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changeJson("wrong-current", "Brand-New-Pass-1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Current password is incorrect"));
    }

    @Test
    void reusingTheCurrentPasswordIsRejectedAndARealChangeUnlocksTheAccountAndKillsOldTokens() throws Exception {
        resetForcedUser();
        String token = "Bearer " + tokenIssuedAMinuteAgo(FORCED_EMAIL);

        mvc.perform(post("/api/auth/change-password").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changeJson(FORCED_PASSWORD, FORCED_PASSWORD)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("New password must be different from the current one"));

        String response = mvc.perform(post("/api/auth/change-password").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changeJson(FORCED_PASSWORD, "Brand-New-Pass-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String fresh = "Bearer " + JsonPath.<String>read(response, "$.token");

        mvc.perform(get("/api/student/fees").header("Authorization", fresh))
                .andExpect(status().isOk());
        mvc.perform(get("/api/student/fees").header("Authorization", token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void newPasswordLongerThanBcryptAcceptsIs400AndALongLoginAttemptIsNotA500() throws Exception {
        resetForcedUser();
        // 37 two-byte characters: short enough to type, 74 bytes to BCrypt
        mvc.perform(post("/api/auth/change-password").header("Authorization", bearer(FORCED_EMAIL))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changeJson(FORCED_PASSWORD, "\u00e9".repeat(37))))
                .andExpect(status().isBadRequest());
        login(FORCED_EMAIL, "x".repeat(100)).andExpect(status().isUnauthorized());
    }

    @Test
    void tenFailedLoginsBlockTheEleventhAndASuccessResetsTheCount() throws Exception {
        saveStudent("throttle@test.local");
        for (int i = 0; i < 9; i++) {
            login("throttle@test.local", "wrong").andExpect(status().isUnauthorized());
        }
        login("throttle@test.local", STUDENT_PASSWORD).andExpect(status().isOk());
        for (int i = 0; i < 10; i++) {
            login("Throttle@test.local", "wrong").andExpect(status().isUnauthorized());
        }
        login("throttle@test.local", STUDENT_PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.path").value("/api/auth/login"));
    }

    @Test
    void theLongSSpellingSharesTheFailureCountOfThePlainOne() throws Exception {
        assertSharedThrottle("v.sis-long@test.local", "v.\u017fis-long@test.local");
    }

    @Test
    void theDotlessISpellingSharesTheFailureCountOfThePlainOne() throws Exception {
        assertSharedThrottle("v.sis-dotless@test.local", "v.s\u0131s-dotless@test.local");
    }

    private void assertSharedThrottle(String plain, String lookalike) throws Exception {
        saveStudent(plain);
        for (int i = 0; i < 10; i++) {
            login(plain, "wrong").andExpect(status().isUnauthorized());
        }
        login(lookalike, STUDENT_PASSWORD).andExpect(status().isTooManyRequests());
    }

    @Test
    void loginIgnoresCaseAndSpacesEvenForOldMixedCaseRows() throws Exception {
        saveStudent("Legacy.Student@test.local");
        login("  legacy.student@TEST.local ", STUDENT_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void unknownUrlWrongMethodAndWrongContentTypeAreNot500() throws Exception {
        String admin = bearer(adminEmail);
        mvc.perform(get("/api/nope").header("Authorization", admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Not found"));
        mvc.perform(get("/api/auth/login"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
        mvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
    }

    @Test
    void meReturnsTheUserId() throws Exception {
        mvc.perform(get("/api/auth/me").header("Authorization", bearer(STUDENT_EMAIL)))
                .andExpect(jsonPath("$.id").isNumber());
    }

    @Test
    void healthAndApiDocsArePublic() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
    }

    @Test
    void adminOnAdminRouteIs200() throws Exception {
        mvc.perform(get(ADMIN_ONLY).header("Authorization", bearer(adminEmail)))
                .andExpect(status().isOk());
    }

    /** A student created with a temporary password; put back in that state before each test that needs it. */
    private void resetForcedUser() {
        User u = userRepo.findByEmail(FORCED_EMAIL).orElseGet(User::new);
        u.setFullName("Forced Student");
        u.setEmail(FORCED_EMAIL);
        u.setPassword(passwordEncoder.encode(FORCED_PASSWORD));
        u.setRole(Role.STUDENT);
        u.setActive(true);
        u.setMustChangePassword(true);
        u.setPasswordChangedAt(null);
        userRepo.save(u);
    }

    private static String changeJson(String current, String next) {
        return "{\"currentPassword\":\"" + current + "\",\"newPassword\":\"" + next + "\"}";
    }

    private String bearer(String email) {
        return "Bearer " + jwtService.generateToken(email, false);
    }

    private static String loginJson(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }
}
