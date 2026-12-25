package org.anuj.campusledger.payment;

import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.event.Event;
import org.anuj.campusledger.event.EventMember;
import org.anuj.campusledger.event.EventMemberRepo;
import org.anuj.campusledger.event.MakeEventPaymentRequest;
import org.anuj.campusledger.fee.FeeRequest;
import org.anuj.campusledger.fee.FeeStatus;
import org.anuj.campusledger.fee.StudentFee;
import org.anuj.campusledger.fee.StudentFeeRepo;
import org.anuj.campusledger.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {
    @Mock PaymentRepo paymentRepo;
    @Mock StudentFeeRepo studentFeeRepo;
    @Mock EventMemberRepo eventMemberRepo;

    PaymentService service;
    User student = user(1L);

    @BeforeEach
    void setUp() {
        service = new PaymentService(paymentRepo, studentFeeRepo, eventMemberRepo, new ManualPaymentProcessor());
    }

    @Test
    void studentPaysOwnFee() {
        StudentFee fee = fee(student, LocalDate.now().plusDays(5));
        when(studentFeeRepo.findByIdForUpdate(10L)).thenReturn(Optional.of(fee));

        PaymentReceipt receipt = service.makePayment(student, payRequest(10L));

        assertEquals(FeeStatus.PAID, fee.getFeeStatus());
        assertEquals(LocalDate.now(), fee.getPaidAt());
        assertFalse(receipt.isWasDelayed());
        assertTrue(receipt.getTransactionId().matches("TXN-[0-9A-F]{12}"));
        ArgumentCaptor<Payment> saved = ArgumentCaptor.forClass(Payment.class);
        verify(paymentRepo).save(saved.capture());
        assertEquals(PaymentGateway.MANUAL, saved.getValue().getPaymentGateway());
        assertEquals(PaymentStatus.SUCCESS, saved.getValue().getPaymentStatus());
    }

    @Test
    void someoneElsesFeeIsForbidden() {
        when(studentFeeRepo.findByIdForUpdate(10L)).thenReturn(Optional.of(fee(user(2L), LocalDate.now().plusDays(5))));

        assertThrows(ForbiddenException.class, () -> service.makePayment(student, payRequest(10L)));
        verifyNoInteractions(paymentRepo);
    }

    @Test
    void alreadyPaidFeeIsAConflict() {
        StudentFee fee = fee(student, LocalDate.now().plusDays(5));
        fee.setFeeStatus(FeeStatus.PAID);
        when(studentFeeRepo.findByIdForUpdate(10L)).thenReturn(Optional.of(fee));

        assertThrows(ConflictException.class, () -> service.makePayment(student, payRequest(10L)));
        verifyNoInteractions(paymentRepo);
    }

    @Test
    void latePaymentIsFlaggedAsDelayed() {
        StudentFee fee = fee(student, LocalDate.now().minusDays(3));
        when(studentFeeRepo.findByIdForUpdate(10L)).thenReturn(Optional.of(fee));

        PaymentReceipt receipt = service.makePayment(student, payRequest(10L));

        assertTrue(receipt.isWasDelayed());
        ArgumentCaptor<Payment> saved = ArgumentCaptor.forClass(Payment.class);
        verify(paymentRepo).save(saved.capture());
        assertTrue(saved.getValue().getIsDelayed());
    }

    @Test
    void paidEventRegistrationCanBePaid() {
        EventMember member = registration(student, true);
        when(eventMemberRepo.findByIdForUpdate(5L)).thenReturn(Optional.of(member));

        PaymentReceipt receipt = service.makeEventPayment(student, new MakeEventPaymentRequest(5L, PaymentMode.UPI));

        assertTrue(member.getPaymentDone());
        assertEquals(receipt.getTransactionId(), member.getPaymentTxnId());
    }

    @Test
    void freeEventPaymentIsRejected() {
        when(eventMemberRepo.findByIdForUpdate(5L)).thenReturn(Optional.of(registration(student, false)));

        assertThrows(BadRequestException.class,
                () -> service.makeEventPayment(student, new MakeEventPaymentRequest(5L, PaymentMode.UPI)));
        verifyNoInteractions(paymentRepo);
    }

    @Test
    void someoneElsesEventRegistrationIsForbidden() {
        when(eventMemberRepo.findByIdForUpdate(5L)).thenReturn(Optional.of(registration(user(2L), true)));

        assertThrows(ForbiddenException.class,
                () -> service.makeEventPayment(student, new MakeEventPaymentRequest(5L, PaymentMode.UPI)));
    }

    @Test
    void failedChargeMarksNothingPaid() {
        PaymentProcessor declining = new PaymentProcessor() {
            public PaymentGateway gateway() {
                return PaymentGateway.MANUAL;
            }

            public PaymentOutcome charge(PaymentCharge charge) {
                return new PaymentOutcome("TXN-DECLINED", PaymentStatus.FAILED);
            }
        };
        service = new PaymentService(paymentRepo, studentFeeRepo, eventMemberRepo, declining);
        StudentFee fee = fee(student, LocalDate.now().plusDays(5));
        EventMember member = registration(student, true);
        when(studentFeeRepo.findByIdForUpdate(10L)).thenReturn(Optional.of(fee));
        when(eventMemberRepo.findByIdForUpdate(5L)).thenReturn(Optional.of(member));

        assertThrows(BadRequestException.class, () -> service.makePayment(student, payRequest(10L)));
        assertThrows(BadRequestException.class,
                () -> service.makeEventPayment(student, new MakeEventPaymentRequest(5L, PaymentMode.UPI)));
        assertEquals(FeeStatus.PENDING, fee.getFeeStatus());
        assertFalse(member.getPaymentDone());
        verifyNoInteractions(paymentRepo);
    }

    @Test
    void studentCannotRecordACashPayment() {
        when(studentFeeRepo.findByIdForUpdate(10L))
                .thenReturn(Optional.of(fee(student, LocalDate.now().plusDays(5))));
        MakePaymentRequest cash = payRequest(10L);
        cash.setPaymentMode(PaymentMode.CASH);

        assertThrows(BadRequestException.class, () -> service.makePayment(student, cash));
        verifyNoInteractions(paymentRepo);
    }

    @Test
    void endedEventCannotBePaidFor() {
        EventMember member = registration(student, true);
        member.getEvent().setDueAt(LocalDateTime.now().minusDays(1));
        when(eventMemberRepo.findByIdForUpdate(5L)).thenReturn(Optional.of(member));

        assertThrows(BadRequestException.class,
                () -> service.makeEventPayment(student, new MakeEventPaymentRequest(5L, PaymentMode.UPI)));
        verifyNoInteractions(paymentRepo);
    }

    private static User user(Long id) {
        User u = new User();
        u.setId(id);
        u.setFullName("User " + id);
        u.setEmail("u" + id + "@campus.test");
        return u;
    }

    private static StudentFee fee(User owner, LocalDate dueDate) {
        FeeRequest request = new FeeRequest();
        request.setTitle("Tuition");
        request.setSemester(3);
        StudentFee fee = new StudentFee();
        fee.setId(10L);
        fee.setStudent(owner);
        fee.setFeeRequest(request);
        fee.setAmount(new BigDecimal("1500.00"));
        fee.setDueDate(dueDate);
        fee.setFeeStatus(FeeStatus.PENDING);
        return fee;
    }

    private static EventMember registration(User owner, boolean paidEvent) {
        Event event = new Event();
        event.setName("Hackathon");
        event.setPaid(paidEvent);
        event.setAmount(paidEvent ? new BigDecimal("200") : BigDecimal.ZERO);
        EventMember member = new EventMember();
        member.setUser(owner);
        member.setEvent(event);
        member.setPaymentDone(false);
        return member;
    }

    private static MakePaymentRequest payRequest(Long feeId) {
        MakePaymentRequest r = new MakePaymentRequest();
        r.setStudentFeeId(feeId);
        r.setPaymentMode(PaymentMode.CARD);
        return r;
    }
}
