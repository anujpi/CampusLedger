package org.anuj.campusledger.chat;

import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class ChatTicketIT {
    @Autowired ChatBoxService service;
    @Autowired ChatBoxRepo chatBoxRepo;
    @Autowired MessageRepo messageRepo;
    @Autowired UserRepo userRepo;
    @Autowired PlatformTransactionManager transactions;

    @Test
    void twoAdminsTakingOneTicketAtOnceGiveOneWinnerAndOneConflict() {
        User student = user("ticket-student@test.local", Role.STUDENT);
        User first = user("ticket-admin1@test.local", Role.ADMIN);
        User second = user("ticket-admin2@test.local", Role.ADMIN);
        Long id = openTicket(student, "hello").id();

        CompletableFuture<ChatBoxDTO> loser = new CompletableFuture<>();
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            service.takeTicket(first, id);
            // the second admin arrives while the first one's transaction is still open
            Thread.ofPlatform().start(() -> {
                try {
                    loser.complete(service.takeTicket(second, id));
                } catch (RuntimeException e) {
                    loser.completeExceptionally(e);
                }
            });
            pause();
        });

        Throwable failure = assertThrows(Exception.class, loser::join).getCause();
        assertInstanceOf(ConflictException.class, failure);
        assertEquals("User ticket-admin1@test.local", chatBoxRepo.findById(id).orElseThrow().getAdmin().getFullName());
    }

    @Test
    void aMessageAsLongAsValidationAllowsIsStored() {
        User student = user("long-message@test.local", Role.STUDENT);
        String text = "x".repeat(2000);

        Long id = openTicket(student, text).id();

        assertEquals(text, service.getTicket(student, id).getFirst().context());
    }

    @Test
    void parallelRequestsCannotOpenMoreThanFiveTickets() {
        User student = user("flood@test.local", Role.STUDENT);
        CountDownLatch start = new CountDownLatch(1);
        try (ExecutorService pool = Executors.newFixedThreadPool(12)) {
            for (int i = 0; i < 12; i++) {
                pool.submit(() -> {
                    start.await();
                    return openTicket(student, "hello");
                });
            }
            start.countDown();
        }

        assertEquals(5, chatBoxRepo.findByStudent(student).size());
    }

    private ChatBoxDTO openTicket(User student, String firstMessage) {
        CreateChatBoxRequest request = new CreateChatBoxRequest();
        request.setSubject("Fee question");
        request.setFirstMessage(firstMessage);
        return service.createChatBox(student, request);
    }

    private User user(String email, Role role) {
        User u = new User();
        u.setFullName("User " + email);
        u.setEmail(email);
        u.setPassword("unused");
        u.setRole(role);
        u.setActive(true);
        return userRepo.save(u);
    }

    private static void pause() {
        try {
            Thread.sleep(500);
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
