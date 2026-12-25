package org.anuj.campusledger.security;

import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@RequiredArgsConstructor
@Component
public class MyUserDetailsService implements UserDetailsService {
    private final UserRepo userRepo;
    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepo.findByEmail(email).or(() -> onlyMatchIgnoringCase(email)).orElseThrow(
                ()->new UsernameNotFoundException("User not found")
        );
        return new MyCustomUserDetails(user);
    }

    private Optional<User> onlyMatchIgnoringCase(String email) {
        List<User> matches = userRepo.findAllByEmailIgnoreCase(email);
        return matches.size() == 1 ? Optional.of(matches.getFirst()) : Optional.empty();
    }
}
