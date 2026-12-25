package org.anuj.campusledger.websocket;

import org.anuj.campusledger.club.ClubService;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.security.JwtService;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.anuj.campusledger.security.MyUserDetailsService;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketSecurityTest {
    @Mock JwtService jwtService;
    @Mock MyUserDetailsService userDetailsService;
    @Mock ClubService clubService;
    @Mock MessageChannel channel;

    WebSocketAuthInterceptor interceptor;
    ClubChatController chat;
    UsernamePasswordAuthenticationToken member = login(1L, "Real Member");
    UsernamePasswordAuthenticationToken stranger = login(2L, "Stranger");

    @BeforeEach
    void setUp() {
        interceptor = new WebSocketAuthInterceptor(jwtService, userDetailsService, clubService);
        chat = new ClubChatController(clubService);
        lenient().when(clubService.isActiveMember(5L, 1L)).thenReturn(true);
        lenient().when(clubService.isActiveMember(5L, 2L)).thenReturn(false);
        for (var user : new UsernamePasswordAuthenticationToken[]{member, stranger}) {
            MyCustomUserDetails details = (MyCustomUserDetails) user.getPrincipal();
            lenient().when(jwtService.extractUsername((String) user.getCredentials())).thenReturn(details.getUsername());
            lenient().when(userDetailsService.loadUserByUsername(details.getUsername())).thenReturn(details);
        }
        lenient().when(jwtService.isTokenValid(anyString(), any())).thenReturn(true);
    }

    @Test
    void memberMayChatAndTheSenderNameComesFromThePrincipalNotThePayload() {
        ClubChatController.ChatOutput out = chat.send(5L, new ClubChatController.ChatInput("  hello  "), member);

        assertEquals("Real Member", out.senderName());
        assertEquals("hello", out.content());
        assertFalse(out.isSystem());
    }

    @Test
    void strangerCannotChat() {
        assertThrows(ForbiddenException.class,
                () -> chat.send(5L, new ClubChatController.ChatInput("hi"), stranger));
    }

    @Test
    void memberMaySubscribeToTheirClubTopic() {
        assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club/5/chat", member), channel));
    }

    @Test
    void strangerCannotSubscribeToAClubTopic() {
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club/5/chat", stranger), channel));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club/not-a-number/chat", member), channel));
    }

    @Test
    void anyUserMaySubscribeToTheInviteBroadcast() {
        assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club-invites", stranger), channel));
    }

    @Test
    void framesWithoutAnAuthenticatedUserAreRejected() {
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club-invites", null), channel));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SEND, "/app/club/5/chat", null), channel));
    }

    @Test
    void connectWithoutATokenIsRejected() {
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.CONNECT, null, null), channel));
    }

    @Test
    void clientsCannotSendStraightToATopicButMaySendToApp() {
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SEND, "/topic/club/5/chat", member), channel));
        assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SEND, "/app/club/5/chat", member), channel));
    }

    @Test
    void onlyTheExactDestinationsCanBeSubscribedSoWildcardsCannotReadOtherPeoplesMessages() {
        for (String open : new String[]{"/user/queue/notifications", "/user/queue/club-notifications",
                "/user/queue/messages"}) {
            assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, open, member), channel), open);
        }
        for (String bad : new String[]{"/topic/**", "/topic/*/5/chat", "/topic/club/*/chat", "/topic/club/5/**",
                "/queue/**", "/queue/messages-userabc", "/user/**", "/user/queue/*", "/topic/club/5", null}) {
            assertThrows(MessageDeliveryException.class,
                    () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, bad, member), channel), String.valueOf(bad));
        }
    }

    @Test
    void clientsCannotForgeNotificationsForAnotherUser() {
        String victim = "/user/u2@campus.test/queue/notifications";
        for (StompCommand command : new StompCommand[]{StompCommand.SEND, StompCommand.MESSAGE}) {
            assertThrows(MessageDeliveryException.class,
                    () -> interceptor.preSend(frame(command, victim, member), channel), command.name());
        }
    }

    @Test
    void connectIsRefusedUntilTheTemporaryPasswordIsChanged() {
        MyCustomUserDetails details = (MyCustomUserDetails) member.getPrincipal();
        details.getUser().setMustChangePassword(true);
        when(jwtService.extractUsername("t")).thenReturn(details.getUsername());
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setNativeHeader("Authorization", "Bearer t");
        accessor.setLeaveMutable(true);
        Message<byte[]> connect = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(connect, channel));
        assertNull(accessor.getUser());
    }

    @Test
    void aTokenThatStoppedCountingCanNoLongerSendOrSubscribe() {
        when(jwtService.isTokenValid(anyString(), any())).thenReturn(false);

        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SEND, "/app/club/5/chat", member), channel));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/club-invites", member), channel));
    }

    private static UsernamePasswordAuthenticationToken login(Long id, String fullName) {
        User u = new User();
        u.setId(id);
        u.setFullName(fullName);
        u.setEmail("u" + id + "@campus.test");
        u.setRole(Role.STUDENT);
        MyCustomUserDetails details = new MyCustomUserDetails(u);
        // the token is the credential the interceptor checks again on every SEND and SUBSCRIBE
        return new UsernamePasswordAuthenticationToken(details, "token-" + id, details.getAuthorities());
    }

    private static Message<?> frame(StompCommand command, String destination, UsernamePasswordAuthenticationToken user) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        if (destination != null) accessor.setDestination(destination);
        if (user != null) accessor.setUser(user);
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
