package org.anuj.campusledger.dashboard;

import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.fee.StudentFeeRepo;
import org.anuj.campusledger.user.BranchRepo;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminDashBoardServiceTest {
    @Mock UserRepo userRepo;
    @Mock BranchRepo branchRepo;
    @Mock StudentFeeRepo studentFeeRepo;
    @InjectMocks AdminDashBoardService service;

    @Test
    void aProfileThatIsNotAStudentOrHasNoYearIsNotA500() {
        User user = new User();
        user.setRole(Role.ADMIN);
        when(userRepo.findById(1L)).thenReturn(Optional.of(user));
        assertThrows(NotFoundException.class, () -> service.getStudentProfile(1L));

        user.setRole(Role.STUDENT);
        user.setYear("second");
        assertThrows(BadRequestException.class, () -> service.getStudentProfile(1L));
    }
}
