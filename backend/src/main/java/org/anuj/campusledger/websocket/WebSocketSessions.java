package org.anuj.campusledger.websocket;

import org.anuj.campusledger.auth.PasswordChangedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.WebSocketHandlerDecorator;
import org.springframework.web.socket.handler.WebSocketHandlerDecoratorFactory;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Keeps the open sockets so that a password change can cut off the ones opened with the old password;
 * checking inbound frames alone would still deliver messages to them.
 */
@Component
class WebSocketSessions implements WebSocketHandlerDecoratorFactory {
    /** Session attribute holding the email authenticated at CONNECT. */
    static final String USER_ATTRIBUTE = "campusledger.user";
    private static final Logger log = LoggerFactory.getLogger(WebSocketSessions.class);

    private final Set<WebSocketSession> open = ConcurrentHashMap.newKeySet();

    @Override
    public WebSocketHandler decorate(WebSocketHandler handler) {
        return new WebSocketHandlerDecorator(handler) {
            @Override
            public void afterConnectionEstablished(WebSocketSession session) throws Exception {
                open.add(session);
                super.afterConnectionEstablished(session);
            }

            @Override
            public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
                open.remove(session);
                super.afterConnectionClosed(session, status);
            }
        };
    }

    /** After commit, so a client that reconnects at once is already checked against the new password. */
    @TransactionalEventListener
    void onPasswordChanged(PasswordChangedEvent event) {
        for (WebSocketSession session : open) {
            if (event.email().equals(session.getAttributes().get(USER_ATTRIBUTE))) {
                try {
                    session.close(CloseStatus.POLICY_VIOLATION);
                } catch (IOException e) {
                    log.warn("Could not close a WebSocket session after a password change: {}", e.toString());
                }
            }
        }
    }
}
