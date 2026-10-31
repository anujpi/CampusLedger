package org.anuj.campusledger;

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

    @Autowired MockMvc mvc;
    @Autowired JwtService jwtService;
    @Autowired UserRepo userRepo;
    @Autowired PasswordEncoder passwordEncoder;
    @Value("${app.admin.email}") String adminEmail;
    @Value("${app.admin.password}") String adminPassword;
    @Value("${app.jwt.secret}") String jwtSecret;

    @BeforeEach
    void ensureStudent() {
        if (userRepo.findByEmail(STUDENT_EMAIL).isEmpty()) {
            User student = new User();
            student.setFullName("Test Student");
            student.setEmail(STUDENT_EMAIL);
            student.setPassword(passwordEncoder.encode(STUDENT_PASSWORD));
            student.setRole(Role.STUDENT);
            student.setActive(true);
            userRepo.save(student);
        }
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
    void healthAndApiDocsArePublic() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
    }

    @Test
    void adminOnAdminRouteIs200() throws Exception {
        mvc.perform(get(ADMIN_ONLY).header("Authorization", bearer(adminEmail)))
                .andExpect(status().isOk());
    }

    private String bearer(String email) {
        return "Bearer " + jwtService.generateToken(email, false);
    }

    private static String loginJson(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }
}
