package org.anuj.campusledger.payment;

import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.fee.FeeStatus;
import org.anuj.campusledger.fee.StudentFee;
import org.anuj.campusledger.fee.StudentFeeRepo;
import org.anuj.campusledger.fee.FeeRequest;
import org.anuj.campusledger.fee.FeeRequestRepo;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.BranchRepo;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Runs against a real database because the guarantee under test is the row lock. */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:payments;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;NON_KEYWORDS=YEAR")
@ActiveProfiles("test")
class PaymentConcurrencyTest {
    @Autowired PaymentService paymentService;
    @Autowired PaymentRepo paymentRepo;
    @Autowired StudentFeeRepo studentFeeRepo;
    @Autowired FeeRequestRepo feeRequestRepo;
    @Autowired BranchRepo branchRepo;
    @Autowired UserRepo userRepo;
    @MockitoBean PaymentProcessor processor;

    @Test
    void twoSimultaneousPaymentsForOneFeeRecordOnlyOne() {
        when(processor.gateway()).thenReturn(PaymentGateway.MANUAL);
        when(processor.charge(any())).thenAnswer(call -> {
            Thread.sleep(500); // hold the first transaction open while the second one arrives
            return new PaymentOutcome("TXN-" + System.nanoTime(), PaymentStatus.SUCCESS);
        });
        User student = student();
        MakePaymentRequest request = new MakePaymentRequest();
        request.setStudentFeeId(fee(student).getId());
        request.setPaymentMode(PaymentMode.UPI);

        var first = CompletableFuture.supplyAsync(() -> attempt(student, request));
        var second = CompletableFuture.supplyAsync(() -> attempt(student, request));
        Object a = first.join();
        Object b = second.join();

        assertInstanceOf(ConflictException.class, a instanceof PaymentReceipt ? b : a);
        assertEquals(1, paymentRepo.count());
    }

    private Object attempt(User student, MakePaymentRequest request) {
        try {
            return paymentService.makePayment(student, request);
        } catch (RuntimeException e) {
            return e;
        }
    }

    private User student() {
        User u = new User();
        u.setFullName("Payer");
        u.setEmail("payer@test.local");
        u.setPassword("x");
        u.setRole(Role.STUDENT);
        u.setActive(true);
        return userRepo.save(u);
    }

    private StudentFee fee(User student) {
        Branch branch = new Branch();
        branch.setCourse("Test Course");
        branchRepo.save(branch);
        FeeRequest request = new FeeRequest();
        request.setTitle("Tuition");
        request.setAmount(new BigDecimal("100"));
        request.setDueDate(LocalDate.now().plusDays(5));
        request.setTargetYear(1);
        request.setSemester(1);
        request.setTargetBranch(branch);
        feeRequestRepo.save(request);
        StudentFee fee = new StudentFee();
        fee.setStudent(student);
        fee.setFeeRequest(request);
        fee.setAmount(new BigDecimal("100"));
        fee.setDueDate(LocalDate.now().plusDays(5));
        fee.setFeeStatus(FeeStatus.PENDING);
        fee.setCreatedAt(LocalDate.now());
        return studentFeeRepo.save(fee);
    }
}
