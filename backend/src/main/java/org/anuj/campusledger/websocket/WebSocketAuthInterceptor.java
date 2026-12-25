package org.anuj.campusledger.websocket;

import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.club.ClubService;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.security.MyCustomUserDetails;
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
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gatekeeper for every inbound STOMP frame. Everything not listed here is refused:
 * <ul>
 *   <li>CONNECT needs a valid {@code Authorization: Bearer <jwt>} header and no pending password change;</li>
 *   <li>every other frame needs the authenticated user set at CONNECT;</li>
 *   <li>SEND and SUBSCRIBE check that token again, so an expired one or a changed password stops it;</li>
 *   <li>SUBSCRIBE only to the exact destinations below (the broker treats a destination as an Ant pattern,
 *       so a wildcard would read other people's messages); club chat also needs ACTIVE membership;</li>
 *   <li>SEND only to {@code /app/**}, whose handlers authorize the call;</li>
 *   <li>UNSUBSCRIBE and DISCONNECT. A client-sent MESSAGE frame would be delivered like a SEND, so it is refused.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {
    private static final Set<String> OPEN_DESTINATIONS = Set.of("/user/queue/notifications",
            "/user/queue/club-notifications", "/user/queue/messages", "/topic/club-invites");
    private static final Pattern CLUB_CHAT = Pattern.compile("/topic/club/(\\d{1,18})/chat");

    private final JwtService jwtService;
    private final MyUserDetailsService myUserDetailsService;
    private final ClubService clubService;

    @Override
    public @Nullable Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        StompCommand command = accessor == null ? null : accessor.getCommand();
        if (command == null) {
            return message; // heartbeat
        }
        if (StompCommand.CONNECT.equals(command)) {
            authenticate(message, accessor);
            return message;
        }
        if (!(accessor.getUser() instanceof Authentication auth) || !(auth.getPrincipal() instanceof MyCustomUserDetails)
                || !(auth.getCredentials() instanceof String token)) {
            throw new MessageDeliveryException(message, "Not authenticated");
        }
        String destination = accessor.getDestination();
        switch (command) {
            case SUBSCRIBE -> authorizeSubscription(message, destination, verify(message, token));
            case SEND -> {
                verify(message, token);
                if (destination == null || !destination.startsWith("/app/")) {
                    throw new MessageDeliveryException(message, "Send to /app destinations only");
                }
            }
            case UNSUBSCRIBE, DISCONNECT -> {
            }
            default -> throw new MessageDeliveryException(message, "Unsupported command");
        }
        return message;
    }

    private void authorizeSubscription(Message<?> message, @Nullable String destination, MyCustomUserDetails details) {
        if (destination != null && OPEN_DESTINATIONS.contains(destination)) {
            return;
        }
        Matcher m = destination == null ? null : CLUB_CHAT.matcher(destination);
        if (m == null || !m.matches()) {
            throw new MessageDeliveryException(message, "Unknown destination");
        }
        if (!clubService.isActiveMember(Long.valueOf(m.group(1)), details.getUser().getId())) {
            throw new MessageDeliveryException(message, "Only active club members can subscribe");
        }
    }

    private void authenticate(Message<?> message, StompHeaderAccessor accessor) {
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new MessageDeliveryException(message, "Missing bearer token in WebSocket connection");
        }
        String token = authHeader.substring(7);
        MyCustomUserDetails details = verify(message, token);
        accessor.setUser(new UsernamePasswordAuthenticationToken(details, token, details.getAuthorities()));
        if (accessor.getSessionAttributes() != null) {
            accessor.getSessionAttributes().put(WebSocketSessions.USER_ATTRIBUTE, details.getUsername());
        }
    }

    /** The token against the user as stored now. */
    private MyCustomUserDetails verify(Message<?> message, String token) {
        try {
            UserDetails userDetails = myUserDetailsService.loadUserByUsername(jwtService.extractUsername(token));
            if (!(userDetails instanceof MyCustomUserDetails details) || !details.isEnabled()
                    || !jwtService.isTokenValid(token, details)) {
                throw new MessageDeliveryException(message, "Invalid token in WebSocket connection");
            }
            if (Boolean.TRUE.equals(details.getUser().getMustChangePassword())) {
                throw new MessageDeliveryException(message, "You must change your password before continuing");
            }
            return details;
        } catch (JwtException | IllegalArgumentException | UsernameNotFoundException e) {
            throw new MessageDeliveryException(message, "Invalid token in WebSocket connection");
        }
    }
}
