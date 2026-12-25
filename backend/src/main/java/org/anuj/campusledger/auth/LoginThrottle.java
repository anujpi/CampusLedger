package org.anuj.campusledger.auth;

import org.anuj.campusledger.common.exception.TooManyRequestsException;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/** At most 10 failed password checks per key in a 15 minute window. */
@Component
class LoginThrottle {
    private static final int MAX_FAILURES = 10;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_KEYS = 10_000;

    private record Window(Instant start, int attempts) {
    }

    // ponytail: in memory, so per instance and reset by a restart; the oldest key is dropped when full.
    // Move to a shared store if the app ever runs on more than one instance.
    private final Map<String, Window> windows = new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Window> eldest) {
            return size() > MAX_KEYS;
        }
    };

    /** Counts the attempt before the password is checked, so parallel guesses cannot slip past the limit. */
    synchronized void attempt(String key) {
        Instant now = Instant.now();
        Window w = windows.get(key);
        if (w == null || w.start().plus(WINDOW).isBefore(now)) {
            w = new Window(now, 0);
        }
        if (w.attempts() >= MAX_FAILURES) {
            throw new TooManyRequestsException("Too many failed attempts. Wait 15 minutes and try again.");
        }
        windows.put(key, new Window(w.start(), w.attempts() + 1));
    }

    synchronized void succeeded(String key) {
        windows.remove(key);
    }
}
