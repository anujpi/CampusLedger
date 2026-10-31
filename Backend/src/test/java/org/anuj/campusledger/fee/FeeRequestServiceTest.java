package org.anuj.campusledger.fee;

import org.anuj.campusledger.notification.FeeRequestCreatedEvent;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.BranchRepo;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FeeRequestServiceTest {
    @Mock BranchRepo branchRepo;
    @Mock FeeRequestRepo feeRequestRepo;
    @Mock UserRepo userRepo;
    @Mock StudentFeeRepo studentFeeRepo;
    @Mock ApplicationEventPublisher events;

    @Test
    void fanOutCreatesOnePendingFeePerMatchingStudentAndPublishesTheEvent() {
        Branch branch = new Branch();
        branch.setId(1L);
        List<User> students = List.of(student("a"), student("b"), student("c"));
        when(branchRepo.findById(1L)).thenReturn(Optional.of(branch));
        when(userRepo.findByYearAndBranchAndActiveTrue("2", branch)).thenReturn(students);
        FeeRequestService service = new FeeRequestService(branchRepo, feeRequestRepo, userRepo, studentFeeRepo, events);

        FeeRequestSummary summary = service.createAndFanOut(dto());

        assertEquals(3, summary.getStudentsMatched());
        assertEquals(3, summary.getStudentFeesCreated());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StudentFee>> saved = ArgumentCaptor.forClass(List.class);
        verify(studentFeeRepo).saveAll(saved.capture());
        assertEquals(3, saved.getValue().size());
        assertEquals(students, saved.getValue().stream().map(StudentFee::getStudent).toList());
        assertTrue(saved.getValue().stream().allMatch(f -> f.getFeeStatus() == FeeStatus.PENDING
                && f.getAmount().compareTo(new BigDecimal("1000")) == 0));

        ArgumentCaptor<FeeRequestCreatedEvent> published = ArgumentCaptor.forClass(FeeRequestCreatedEvent.class);
        verify(events).publishEvent(published.capture());
        assertEquals(List.of("a@campus.test", "b@campus.test", "c@campus.test"), published.getValue().studentEmails());
    }

    private static User student(String name) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(name + "@campus.test");
        return u;
    }

    private static CreateFeeRequestDTO dto() {
        CreateFeeRequestDTO dto = new CreateFeeRequestDTO();
        dto.setTitle("Exam fee");
        dto.setAmount(new BigDecimal("1000"));
        dto.setDueDate(LocalDate.now().plusDays(10));
        dto.setTargetYear(2);
        dto.setSemester(3);
        dto.setBranchId(1L);
        return dto;
    }
}
