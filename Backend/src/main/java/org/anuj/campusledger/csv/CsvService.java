package org.anuj.campusledger.csv;

import com.opencsv.CSVReader;
import com.opencsv.exceptions.CsvException;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.user.Branch;
import org.anuj.campusledger.user.BranchRepo;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CsvService {
    private static final String PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    private static final DateTimeFormatter JOIN_DATE = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final String FORMAT_HINT = "fullName, email, year, branch, joinDate (dd-MM-yyyy)";
    private static final int COLUMNS = 5;

    private final UserRepo userRepo;
    private final BranchRepo branchRepo;
    private final PasswordEncoder passwordEncoder;
    private final CredentialRepo credentialRepo;
    private final SecureRandom random = new SecureRandom();

    /**
     * Imports students from a CSV with the header {@value #FORMAT_HINT}. Bad rows are reported by row number
     * and skipped; all good rows are saved in one transaction together with their one-time credentials.
     */
    @Transactional
    public CsvUploadResult importStudents(MultipartFile file) throws IOException {
        List<String[]> rows = readRows(file);
        if (rows.isEmpty()) {
            throw new BadRequestException("The CSV file is empty. Expected columns: " + FORMAT_HINT);
        }
        if (rows.get(0).length < COLUMNS) {
            throw new BadRequestException("The CSV header must have " + COLUMNS + " columns: " + FORMAT_HINT);
        }

        List<String> errors = new ArrayList<>();
        List<User> students = new ArrayList<>();
        List<CredentialRecord> credentials = new ArrayList<>();
        Set<String> emailsInFile = new HashSet<>();

        for (int i = 1; i < rows.size(); i++) {
            int rowNumber = i + 1;
            String[] line = rows.get(i);
            if (line.length == 1 && line[0].isBlank()) {
                continue;
            }
            if (line.length < COLUMNS) {
                errors.add("Row " + rowNumber + ": expected " + COLUMNS + " columns (" + FORMAT_HINT + ") but found " + line.length);
                continue;
            }
            String fullName = line[0].trim();
            String email = line[1].trim().toLowerCase();
            String year = line[2].trim();
            String branchName = line[3].trim();
            if (fullName.isEmpty() || email.isEmpty() || year.isEmpty() || branchName.isEmpty()) {
                errors.add("Row " + rowNumber + ": fullName, email, year and branch must not be empty");
                continue;
            }
            if (!email.matches("^[^@\\s]+@[^@\\s]+$")) {
                errors.add("Row " + rowNumber + ": invalid email - " + email);
                continue;
            }
            if (!emailsInFile.add(email)) {
                errors.add("Row " + rowNumber + ": duplicate email in this file - " + email);
                continue;
            }
            if (userRepo.findByEmail(email).isPresent()) {
                errors.add("Row " + rowNumber + ": email already exists - " + email);
                continue;
            }
            LocalDate joinDate;
            try {
                joinDate = LocalDate.parse(line[4].trim(), JOIN_DATE);
            } catch (DateTimeParseException e) {
                errors.add("Row " + rowNumber + ": joinDate must look like 31-07-2025, got '" + line[4].trim() + "'");
                continue;
            }
            Branch branch = branchRepo.findByCourse(branchName).orElseGet(() -> {
                Branch b = new Branch();
                b.setCourse(branchName);
                b.setCreatedAt(LocalDate.now());
                return branchRepo.save(b);
            });

            String rawPassword = generatePassword();
            CredentialRecord cred = new CredentialRecord();
            cred.setEmail(email);
            cred.setRawPassword(rawPassword);
            credentials.add(cred);

            User student = new User();
            student.setFullName(fullName);
            student.setEmail(email);
            student.setYear(year);
            student.setBranch(branch);
            student.setJoinInDate(joinDate);
            student.setRole(Role.STUDENT);
            student.setActive(true);
            student.setMustChangePassword(true);
            student.setPassword(passwordEncoder.encode(rawPassword));
            students.add(student);
        }
        userRepo.saveAll(students);
        credentialRepo.saveAll(credentials);
        return new CsvUploadResult(students.size(), errors.size(), errors);
    }

    /** Returns the generated credentials as CSV and deletes them, so a password can be read only once. */
    @Transactional
    public String exportAndPurgeCredentials() {
        List<CredentialRecord> records = credentialRepo.findAll();
        StringBuilder csv = new StringBuilder("email,password\n");
        for (CredentialRecord r : records) {
            csv.append(r.getEmail()).append(',').append(r.getRawPassword()).append('\n');
        }
        credentialRepo.deleteAll(records);
        return csv.toString();
    }

    public long pendingCredentialCount() {
        return credentialRepo.count();
    }

    private List<String[]> readRows(MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw new BadRequestException("No file uploaded");
        }
        try (CSVReader reader = new CSVReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            return reader.readAll();
        } catch (CsvException e) {
            throw new BadRequestException("Could not read the CSV file: " + e.getMessage());
        }
    }

    private String generatePassword() {
        StringBuilder sb = new StringBuilder(10);
        for (int i = 0; i < 10; i++) {
            sb.append(PASSWORD_CHARS.charAt(random.nextInt(PASSWORD_CHARS.length())));
        }
        return sb.toString();
    }
}
