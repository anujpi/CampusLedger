package org.anuj.campusledger.websocket;

import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.security.MyUserDetailsService;
import org.jspecify.annotations.Nullable;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

/** Rejects STOMP CONNECT frames that do not carry a valid {@code Authorization: Bearer <jwt>} header. */
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {
    private final JwtService jwtService;
    private final MyUserDetailsService myUserDetailsService;

    @Override
    public @Nullable Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || !StompCommand.CONNECT.equals(accessor.getCommand())) {
            return message;
        }
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new MessageDeliveryException(message, "Missing bearer token in WebSocket connection");
        }
        String token = authHeader.substring(7);
        try {
            UserDetails userDetails = myUserDetailsService.loadUserByUsername(jwtService.extractUsername(token));
            if (!userDetails.isEnabled() || !jwtService.isTokenValid(token, userDetails)) {
                throw new MessageDeliveryException(message, "Invalid token in WebSocket connection");
            }
            accessor.setUser(new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities()));
        } catch (JwtException | IllegalArgumentException | UsernameNotFoundException e) {
            throw new MessageDeliveryException(message, "Invalid token in WebSocket connection");
        }
        return message;
    }
}
