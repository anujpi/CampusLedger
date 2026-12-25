package org.anuj.campusledger.dashboard;

import org.anuj.campusledger.fee.FeeRequestRepo;
import org.anuj.campusledger.fee.FeeStatus;
import org.anuj.campusledger.fee.StudentFee;
import org.anuj.campusledger.fee.StudentFeeDTO;
import org.anuj.campusledger.fee.StudentFeeRepo;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.payment.*;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class StudentDashBoardService {

    private final StudentFeeRepo studentFeeRepo;
    private final FeeRequestRepo feeRequestRepo;

    public StudentDashBoardSummary getOverview(User student) {
        List<StudentFee> allFees = studentFeeRepo.findByStudent(student);
        long pending = allFees.stream().filter(f->f.getFeeStatus()== FeeStatus.PENDING).count();
        long paid = allFees.stream().filter(f->f.getFeeStatus()==FeeStatus.PAID).count();
        BigDecimal totalDue = allFees.stream().filter(f->f.getFeeStatus()==FeeStatus.PENDING)
                .map(StudentFee::getAmount)
                .reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal totalPaid = allFees.stream().filter(f->f.getFeeStatus()==FeeStatus.PAID
                )
                .map(StudentFee::getAmount)
                .reduce(BigDecimal.ZERO,BigDecimal::add);
        return new StudentDashBoardSummary(
                student.getFullName(),
                student.getBranch() == null ? null : student.getBranch().getCourse(),
                student.getYear(),
                allFees.size(),
                pending,
                paid,
                totalDue,
                totalPaid
        );
    }
    @Transactional
    public List<StudentFeeDTO> getSemesterWiseOverview(User user, Integer semester) {
       return studentFeeRepo.findByStudentAndFeeRequest_Semester(user,semester).stream().map(StudentFeeDTO::from).toList();
    }

    public List<StudentFeeDTO> getPendingFee(User student) {
        return studentFeeRepo.findByStudentAndFeeStatus(student,FeeStatus.PENDING).stream().map(StudentFeeDTO::from).toList();
    }
}
