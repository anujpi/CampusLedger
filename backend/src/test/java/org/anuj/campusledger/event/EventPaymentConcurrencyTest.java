package org.anuj.campusledger.event;

import org.anuj.campusledger.Race;
import org.anuj.campusledger.club.Club;
import org.anuj.campusledger.club.ClubRepo;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.payment.*;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:eventpay;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;NON_KEYWORDS=YEAR")
@ActiveProfiles("test")
class EventPaymentConcurrencyTest {
    @Autowired PaymentService paymentService;
    @Autowired PaymentRepo paymentRepo;
    @Autowired EventMemberRepo eventMemberRepo;
    @Autowired EventRepo eventRepo;
    @Autowired ClubRepo clubRepo;
    @Autowired UserRepo userRepo;
    @Autowired PlatformTransactionManager transactions;
    @MockitoBean PaymentProcessor processor;

    @Test
    void twoSimultaneousPaymentsForOneRegistrationRecordOnlyOne() {
        when(processor.gateway()).thenReturn(PaymentGateway.MANUAL);
        when(processor.charge(any()))
                .thenAnswer(call -> new PaymentOutcome("TXN-" + System.nanoTime(), PaymentStatus.SUCCESS));
        User student = student();
        var request = new MakeEventPaymentRequest(registration(student).getId(), PaymentMode.UPI);

        Throwable late = Race.second(transactions,
                () -> paymentService.makeEventPayment(student, request),
                () -> paymentService.makeEventPayment(student, request));

        assertInstanceOf(ConflictException.class, late);
        assertEquals(1, paymentRepo.count());
    }

    private User student() {
        User u = new User();
        u.setFullName("Payer");
        u.setEmail("event-payer@test.local");
        u.setPassword("x");
        u.setRole(Role.STUDENT);
        u.setActive(true);
        return userRepo.save(u);
    }

    private EventMember registration(User student) {
        Club club = new Club();
        club.setName("Paying Club");
        clubRepo.save(club);
        Event event = new Event();
        event.setName("Hackathon");
        event.setClub(club);
        event.setPaid(true);
        event.setAmount(new BigDecimal("200"));
        eventRepo.save(event);
        EventMember member = new EventMember();
        member.setUser(student);
        member.setClub(club);
        member.setEvent(event);
        return eventMemberRepo.save(member);
    }
}
