package org.anuj.campusledger.websocket;

import org.anuj.campusledger.auth.AuthService;
import org.anuj.campusledger.auth.ChangePasswordRequest;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** A real server and socket, because what is under test is the wiring that closes it. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class WebSocketPasswordChangeIT {
    @LocalServerPort int port;
    @Autowired AuthService authService;
    @Autowired JwtService jwtService;
    @Autowired UserRepo userRepo;
    @Autowired PasswordEncoder passwordEncoder;

    @Test
    void changingThePasswordClosesTheSocketOpenedWithTheOldOne() throws Exception {
        User user = new User();
        user.setFullName("Socket Student");
        user.setEmail("socket@test.local");
        user.setPassword(passwordEncoder.encode("Old-Pass-1234"));
        user.setRole(Role.STUDENT);
        user.setActive(true);
        userRepo.save(user);

        CompletableFuture<Throwable> dropped = new CompletableFuture<>();
        StompHeaders connect = new StompHeaders();
        connect.add("Authorization", "Bearer " + jwtService.generateToken(user.getEmail(), false));
        new WebSocketStompClient(new StandardWebSocketClient())
                .connectAsync("ws://localhost:" + port + "/ws/websocket", new WebSocketHttpHeaders(), connect,
                        new StompSessionHandlerAdapter() {
                            @Override
                            public void handleTransportError(StompSession session, Throwable e) {
                                dropped.complete(e);
                            }
                        })
                .get(10, TimeUnit.SECONDS);

        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("Old-Pass-1234");
        request.setNewPassword("New-Pass-5678");
        authService.changePassword(user.getEmail(), request);

        dropped.get(10, TimeUnit.SECONDS);
    }
}
