package org.anuj.campusledger.fee;

import org.anuj.campusledger.Race;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.BranchRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class DuplicateFeeRequestIT {
    @Autowired FeeRequestService service;
    @Autowired FeeRequestRepo feeRequestRepo;
    @Autowired BranchRepo branchRepo;
    @Autowired PlatformTransactionManager transactions;

    @Test
    void theSameFeeCannotBeRaisedTwice() {
        Branch branch = branch();
        service.createAndFanOut(dto("Exam fee", branch, 2, 3));

        assertThrows(ConflictException.class, () -> service.createAndFanOut(dto("  EXAM FEE ", branch, 2, 3)));
        // a different semester, year, branch or title is a different fee
        service.createAndFanOut(dto("Exam fee", branch, 2, 4));
        service.createAndFanOut(dto("Exam fee", branch, 3, 3));
        service.createAndFanOut(dto("Exam fee", branch(), 2, 3));
        service.createAndFanOut(dto("Lab fee", branch, 2, 3));
    }

    @Test
    void twoSimultaneousRequestsRaiseTheFeeOnce() {
        Branch branch = branch();
        long before = feeRequestRepo.count();

        Throwable late = Race.second(transactions,
                () -> service.createAndFanOut(dto("Tuition", branch, 1, 1)),
                () -> service.createAndFanOut(dto("Tuition", branch, 1, 1)));

        assertInstanceOf(ConflictException.class, late);
        assertEquals(before + 1, feeRequestRepo.count());
    }

    private Branch branch() {
        Branch branch = new Branch();
        branch.setCourse("Course " + UUID.randomUUID());
        return branchRepo.save(branch);
    }

    private static CreateFeeRequestDTO dto(String title, Branch branch, int year, int semester) {
        CreateFeeRequestDTO dto = new CreateFeeRequestDTO();
        dto.setTitle(title);
        dto.setAmount(new BigDecimal("100"));
        dto.setDueDate(LocalDate.now().plusDays(10));
        dto.setTargetYear(year);
        dto.setSemester(semester);
        dto.setBranchId(branch.getId());
        return dto;
    }
}
