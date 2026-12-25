package org.anuj.campusledger.dashboard;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.user.*;
import org.anuj.campusledger.fee.FeeStatus;
import org.anuj.campusledger.fee.StudentFee;
import org.anuj.campusledger.fee.StudentFeeRepo;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@RequiredArgsConstructor
@Service
public class AdminDashBoardService {
    private final UserRepo userRepo;
    private final BranchRepo branchRepo;
    private final StudentFeeRepo studentFeeRepo;

    // year
    public List<YearSummary> getYearOverview() {
        return userRepo.findDistinctYears().stream().map(year->{
            List<User> students = userRepo.findByYearAndRole(year, Role.STUDENT);
            long active = students.stream().filter(
                    s->Boolean.TRUE.equals(s.getActive()))
                    .count();

            return new YearSummary(year,students.size(),active);
        }).collect(Collectors.toList());
    }
    //year->branches
    public List<BranchSummary> getBranchesByYear(Integer year) {
        List<Branch> branches = branchRepo.findAll();
        return branches.stream().map(branch -> {
            List<User> students = userRepo.findByYearAndBranchAndActiveTrue(String.valueOf(year),branch);
            return new BranchSummary(
                    branch.getId(),branch.getCourse(),students.size()
            );
        }).filter(b->b.getTotalStudents()>0).collect(Collectors.toList());
    }
    // year->branches->student
    @Transactional
    public List<StudentSummary> getStudentsByYearAndBranch(Integer year, Long branchId) {
        Branch branch = branchRepo.findById(branchId).orElseThrow(()->new NotFoundException("Branch not found"));
        List<User> students = userRepo.findByYearAndBranchAndActiveTrue(
                String.valueOf(year),branch
        );
        return  students.stream().map(student->{
            List<StudentFee> fees = studentFeeRepo.findByStudent(student);
            BigDecimal pending = fees.stream().filter(f->f.getFeeStatus()
            == FeeStatus.PENDING
                    ).map(StudentFee::getAmount).reduce(BigDecimal.ZERO,BigDecimal::add);
            BigDecimal totalFees = fees.stream().filter(f->f.getFeeStatus() == FeeStatus.PAID || f.getFeeStatus() == FeeStatus.DELAYED).
                    map(StudentFee::getAmount).
                    reduce(BigDecimal.ZERO, BigDecimal::add);
            return new StudentSummary(
                    student.getId(),
                    student.getFullName(),
                    student.getEmail(),
                    student.getYear(),
                    branch.getCourse(),
                    student.getActive(),
                    pending,
                    totalFees
                    );
        }).collect(
                Collectors.toList()

        );
    }

    @Transactional
    public StudentProfile getStudentProfile(Long studentId) {
        User student = userRepo.findById(studentId).filter(u->u.getRole() == Role.STUDENT)
                .orElseThrow(()->new NotFoundException("Student not found"));
        if (student.getYear() == null || !student.getYear().matches("\\d{1,4}")) {
            throw new BadRequestException("This student has no valid year on record");
        }

        List<StudentFee> fees = studentFeeRepo.findByStudent(student);

        long pending = fees.stream().filter(f->f.getFeeStatus() == FeeStatus.PENDING).count();
        long paid = fees.stream().filter(f->f.getFeeStatus() == FeeStatus.PAID).count();
        long delayed = fees.stream().filter(f->f.getFeeStatus() == FeeStatus.DELAYED).count();
        List<StudentProfile.FeeHistoryItem> feeHistory = fees.stream()
                .map(f->new StudentProfile.FeeHistoryItem(
                        f.getFeeRequest().getTitle(),
                        f.getFeeRequest().getSemester(),
                        f.getAmount(),
                        f.getDueDate(),
                        f.getFeeStatus().name(),
                        f.getPaidAt()
                )).collect(Collectors.toList());
        return new StudentProfile(
                student.getFullName(),
                student.getEmail(),
                Integer.parseInt(student.getYear()),
                student.getBranch() == null ? null : student.getBranch().getCourse(),
                student.getActive(),
                feeHistory,
                (int) pending,
                (int) paid,
                (int) delayed
        );
    }
}
