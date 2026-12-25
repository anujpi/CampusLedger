package org.anuj.campusledger.fee;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.notification.FeeNotificationDTO;
import org.anuj.campusledger.notification.FeeRequestCreatedEvent;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@RequiredArgsConstructor
@Service
public class FeeRequestService {
    private final FeeRequestRepo feeRequestRepo;
    private final UserRepo userRepo;
    private final StudentFeeRepo studentFeeRepo;
    private final ApplicationEventPublisher events;

    /** Creates the fee request and one pending fee for every active student of that year and branch. */
    @Transactional
    public FeeRequestSummary createAndFanOut(CreateFeeRequestDTO dto) {
        Branch branch = feeRequestRepo.lockBranch(dto.getBranchId())
                .orElseThrow(() -> new NotFoundException("Branch not found"));
        String title = dto.getTitle().trim();
        if (feeRequestRepo.alreadyRaised(title, branch, dto.getTargetYear(), dto.getSemester())) {
            throw new ConflictException("This fee has already been raised for this branch, year and semester");
        }

        FeeRequest feeRequest = new FeeRequest();
        feeRequest.setTitle(title);
        feeRequest.setDescription(dto.getDescription());
        feeRequest.setAmount(dto.getAmount());
        feeRequest.setDueDate(dto.getDueDate());
        feeRequest.setTargetYear(dto.getTargetYear());
        feeRequest.setSemester(dto.getSemester());
        feeRequest.setTargetBranch(branch);
        feeRequestRepo.save(feeRequest);

        List<User> students = userRepo.findByYearAndBranchAndActiveTrue(String.valueOf(dto.getTargetYear()), branch);
        List<StudentFee> studentFees = students.stream().map(student -> {
            StudentFee studentFee = new StudentFee();
            studentFee.setStudent(student);
            studentFee.setFeeRequest(feeRequest);
            studentFee.setAmount(dto.getAmount());
            studentFee.setDueDate(dto.getDueDate());
            studentFee.setFeeStatus(FeeStatus.PENDING);
            studentFee.setCreatedAt(LocalDate.now());
            return studentFee;
        }).toList();
        studentFeeRepo.saveAll(studentFees);

        events.publishEvent(new FeeRequestCreatedEvent(
                students.stream().map(User::getEmail).toList(), toNotDto(feeRequest)));

        return new FeeRequestSummary(feeRequest.getId(), students.size(), studentFees.size());
    }

    public List<FeeRequestDTO> getByYear(Integer year) {
        return feeRequestRepo.findByTargetYear(year).stream().map(FeeRequestDTO::from).toList();
    }

    public List<StudentFeeDTO> getStudentFees(User student) {
        return studentFeeRepo.findByStudentAndFeeStatus(student, FeeStatus.PENDING).stream()
                .map(StudentFeeDTO::from).toList();
    }

    @Transactional
    public List<StudentFeeDTO> getMySemesterFees(User user, Integer semester) {
        return studentFeeRepo.findByStudentAndFeeRequest_Semester(user, semester).stream()
                .map(StudentFeeDTO::from).toList();
    }

    public Page<FeeNotificationDTO> getFeeNotifications(User user, int page, int size) {
        Pageable pageable = PageRequest.of(Math.clamp(page, 0, 100_000), Math.clamp(size, 1, 50), Sort.by("feeRequest.createdAt", "id").descending());
        return studentFeeRepo.findByStudent(user, pageable).map(sf -> toNotDto(sf.getFeeRequest()));
    }

    private FeeNotificationDTO toNotDto(FeeRequest fr) {
        return new FeeNotificationDTO(fr.getId(), fr.getTitle(), fr.getDescription(), fr.getSemester(), fr.getCreatedAt(), fr.getDueDate());
    }
}
