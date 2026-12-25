package org.anuj.campusledger.payment;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.event.Event;
import org.anuj.campusledger.event.EventMember;
import org.anuj.campusledger.event.EventMemberRepo;
import org.anuj.campusledger.event.MakeEventPaymentRequest;
import org.anuj.campusledger.fee.FeeStatus;
import org.anuj.campusledger.fee.StudentFee;
import org.anuj.campusledger.fee.StudentFeeRepo;
import org.anuj.campusledger.user.User;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RequiredArgsConstructor
@Service
public class PaymentService {
    private final PaymentRepo paymentRepo;
    private final StudentFeeRepo studentFeeRepo;
    private final EventMemberRepo eventMemberRepo;
    private final PaymentProcessor paymentProcessor;

    @Transactional
    public PaymentReceipt makePayment(User user, MakePaymentRequest request) {
        // row lock: a second simultaneous request waits here and then sees the fee as PAID
        StudentFee studentFee = studentFeeRepo.findByIdForUpdate(request.getStudentFeeId())
                .orElseThrow(() -> new NotFoundException("Fee not found"));
        if (!studentFee.getStudent().getId().equals(user.getId())) {
            throw new ForbiddenException("This fee doesn't belong to you");
        }
        if (studentFee.getFeeStatus() == FeeStatus.PAID) {
            throw new ConflictException("This fee is already paid");
        }
        LocalDate today = LocalDate.now();
        boolean isDelayed = today.isAfter(studentFee.getDueDate());

        PaymentOutcome outcome = charge(new PaymentCharge(
                studentFee.getAmount(), request.getPaymentMode(), user.getEmail(),
                studentFee.getFeeRequest().getTitle()));

        Payment payment = new Payment();
        payment.setStudentFee(studentFee);
        payment.setUser(user);
        payment.setAmount(studentFee.getAmount());
        payment.setPaymentMode(request.getPaymentMode());
        payment.setTransactionId(outcome.transactionId());
        payment.setPaymentStatus(outcome.status());
        payment.setPaymentGateway(paymentProcessor.gateway());
        payment.setIsDelayed(isDelayed);
        payment.setPaidAt(today);
        paymentRepo.save(payment);

        studentFee.setFeeStatus(FeeStatus.PAID);
        studentFee.setPaidAt(today);
        studentFeeRepo.save(studentFee);

        return new PaymentReceipt(
                outcome.transactionId(),
                user.getFullName(),
                studentFee.getFeeRequest().getTitle(),
                studentFee.getFeeRequest().getSemester(),
                studentFee.getAmount(),
                request.getPaymentMode(),
                outcome.status(),
                isDelayed,
                today
        );
    }

    @Transactional
    public List<PaymentHistoryDTO> getPaymentHistory(User user) {
        return paymentsOf(user).stream().map(p -> toHistory(p, null)).toList();
    }

    @Transactional
    public List<PaymentHistoryDTO> getSemesterWisePaymentHistory(User user, Integer semester) {
        return paymentsOf(user).stream()
                .filter(p -> p.getStudentFee() == null || p.getStudentFee().getFeeRequest().getSemester().equals(semester))
                .map(p -> toHistory(p, semester))
                .toList();
    }

    @Transactional
    public PaymentReceipt makeEventPayment(User user, MakeEventPaymentRequest request) {
        EventMember member = eventMemberRepo.findByIdForUpdate(request.eventMemberId())
                .orElseThrow(() -> new NotFoundException("Event registration not found"));
        if (!member.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("This event registration doesn't belong to you");
        }
        if (Boolean.TRUE.equals(member.getPaymentDone())) {
            throw new ConflictException("Payment already completed for this registration");
        }
        Event event = member.getEvent();
        if (!Boolean.TRUE.equals(event.getPaid()) || event.getAmount() == null || event.getAmount().signum() <= 0) {
            throw new BadRequestException("This event does not require payment");
        }
        if (event.getDueAt() != null && LocalDateTime.now().isAfter(event.getDueAt())) {
            throw new BadRequestException("This event has already ended, so it can no longer be paid for");
        }
        LocalDate today = LocalDate.now();
        PaymentOutcome outcome = charge(new PaymentCharge(
                event.getAmount(), request.paymentMode(), user.getEmail(), event.getName()));

        Payment payment = new Payment();
        payment.setEvent(event);
        payment.setUser(user);
        payment.setAmount(event.getAmount());
        payment.setPaymentMode(request.paymentMode());
        payment.setPaymentGateway(paymentProcessor.gateway());
        payment.setTransactionId(outcome.transactionId());
        payment.setPaymentStatus(outcome.status());
        payment.setIsDelayed(false);
        payment.setPaidAt(today);
        paymentRepo.save(payment);

        member.setPaymentDone(true);
        member.setPaymentTxnId(outcome.transactionId());
        eventMemberRepo.save(member);

        return new PaymentReceipt(
                outcome.transactionId(),
                user.getFullName(),
                event.getName(),
                null,
                event.getAmount(),
                request.paymentMode(),
                outcome.status(),
                false,
                today
        );
    }

    /** Every student payment goes through here: cash is not a student option, and only SUCCESS counts as paid. */
    private PaymentOutcome charge(PaymentCharge charge) {
        if (charge.mode() == PaymentMode.CASH) {
            throw new BadRequestException("Cash cannot be paid online. Choose UPI, card or net banking");
        }
        PaymentOutcome outcome = paymentProcessor.charge(charge);
        if (outcome.status() != PaymentStatus.SUCCESS) {
            throw new BadRequestException("The payment did not go through and nothing was marked as paid. Please try again");
        }
        return outcome;
    }

    /**
     * Payments saved with a {@code user} link plus older ones that are only reachable through
     * {@code studentFee.student} (written before {@code user_id} existed), without duplicates.
     */
    private List<Payment> paymentsOf(User user) {
        Set<Long> seen = new HashSet<>();
        List<Payment> all = new ArrayList<>();
        for (Payment p : paymentRepo.findByUser(user)) {
            if (seen.add(p.getId())) all.add(p);
        }
        for (Payment p : paymentRepo.findByStudentFee_Student(user)) {
            if (seen.add(p.getId())) all.add(p);
        }
        return all;
    }

    private PaymentHistoryDTO toHistory(Payment p, Integer fallbackSemester) {
        StudentFee fee = p.getStudentFee();
        String title = fee != null ? fee.getFeeRequest().getTitle()
                : (p.getEvent() != null ? p.getEvent().getName() : "Unknown");
        Integer semester = fee != null ? fee.getFeeRequest().getSemester() : fallbackSemester;
        return new PaymentHistoryDTO(p.getTransactionId(), title, semester, p.getAmount(),
                p.getPaymentMode().name(), p.getPaidAt(), p.getIsDelayed());
    }
}
