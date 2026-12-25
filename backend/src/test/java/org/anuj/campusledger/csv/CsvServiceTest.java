package org.anuj.campusledger.csv;

import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.BranchRepo;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CsvServiceTest {
    private static final String HEADER = "fullName,email,year,branch,joinDate\n";

    @Mock UserRepo userRepo;
    @Mock BranchRepo branchRepo;
    @Mock PasswordEncoder passwordEncoder;
    @Mock CredentialRepo credentialRepo;
    @InjectMocks CsvService service;

    @Test
    void eachUnsafeRowIsReportedAndTheGoodOneStillImports() throws IOException {
        CsvUploadResult result = importCsv(HEADER
                + "Good Student,  Good.One@Campus.Test ,1,CSE,31-07-2025\n"
                + "Same Again,good.one@campus.test,1,CSE,31-07-2025\n"
                + "=HYPERLINK(1),a@campus.test,1,CSE,31-07-2025\n"
                + "Formula Mail,=cmd@campus.test,1,CSE,31-07-2025\n"
                + "Comma Mail,\"a,b@campus.test\",1,CSE,31-07-2025\n"
                + "Quote Mail,\"a\"\"b@campus.test\",1,CSE,31-07-2025\n"
                + "Year Five,five@campus.test,5,CSE,31-07-2025\n"
                + "x".repeat(256) + ",long@campus.test,1,CSE,31-07-2025\n");

        assertEquals(1, result.imported(), result.errors().toString());
        assertEquals(7, result.failed(), result.errors().toString());
        for (int i = 0; i < 7; i++) {
            assertTrue(result.errors().get(i).startsWith("Row " + (i + 3) + ":"), result.errors().get(i));
        }
    }

    @Test
    void anOversizedOrBrokenFileIsA400() {
        String row = "Name,a@campus.test,1,CSE,31-07-2025\n";

        assertThrows(BadRequestException.class, () -> importCsv(HEADER + row.repeat(201)));
        assertThrows(BadRequestException.class, () -> importCsv(HEADER + "\"never closed,a@campus.test"));
    }

    @Test
    void anAccountStoredInMixedCaseIsNotImportedASecondTime() throws IOException {
        when(userRepo.findAllByEmailIgnoreCase("a@x.com")).thenReturn(List.of(new User()));

        CsvUploadResult result = importCsv(HEADER + "Legacy Student,a@x.com,1,CSE,31-07-2025\n");

        assertEquals(0, result.imported());
        assertEquals(List.of("Row 2: email already exists - a@x.com"), result.errors());
    }

    @Test
    void theHeaderMustNameTheFiveColumnsSoNoStudentIsSwallowedAsOne() throws IOException {
        assertThrows(BadRequestException.class, () -> importCsv("First Student,first@campus.test,1,CSE,31-07-2025\n"));
        assertEquals(0, importCsv("\uFEFF FullName, Email ,YEAR,branch,joinDate\n").failed());
    }

    @Test
    void impossibleDatesAndNonUtf8RowsAreReported() throws IOException {
        byte[] csv = (HEADER
                + "Late Date,late@campus.test,1,CSE,31-02-2025\n"
                + "Jos\u00e9,jose@campus.test,1,CSE,31-07-2025\n").getBytes(StandardCharsets.ISO_8859_1);

        CsvUploadResult result = service.importStudents(new MockMultipartFile("file", csv));

        assertEquals(0, result.imported());
        assertTrue(result.errors().get(0).contains("31-02-2025"), result.errors().toString());
        assertEquals("Row 3: Save the file as CSV UTF-8", result.errors().get(1));
    }

    @Test
    void theBranchIsLookedUpIgnoringCaseAndExtraSpaces() throws IOException {
        when(branchRepo.findFirstByCourseIgnoreCaseOrderById("v branch")).thenReturn(Optional.of(new Branch()));

        assertEquals(1, importCsv(HEADER + "A Student,a@campus.test,1,  v   branch ,31-07-2025\n").imported());
        verify(branchRepo, never()).save(any());
    }

    private CsvUploadResult importCsv(String csv) throws IOException {
        return service.importStudents(new MockMultipartFile("file", csv.getBytes(StandardCharsets.UTF_8)));
    }
}
