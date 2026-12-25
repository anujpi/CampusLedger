package org.anuj.campusledger.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginRequest {
    @Email @NotBlank
    private String email;
    @NotBlank
    private String password;

    /** Trimmed before validation, so a pasted trailing space is not "an invalid email". */
    public void setEmail(String email) {
        this.email = email == null ? null : email.trim();
    }
}
