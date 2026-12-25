package org.anuj.campusledger.csv;

import com.opencsv.CSVReader;
import com.opencsv.exceptions.CsvException;
import com.opencsv.exceptions.CsvMalformedLineException;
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
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class CsvService {
    private static final String PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    private static final DateTimeFormatter JOIN_DATE = DateTimeFormatter.ofPattern("dd-MM-uuuu")
            .withResolverStyle(ResolverStyle.STRICT);
    private static final String FORMAT_HINT = "fullName, email, year, branch, joinDate (dd-MM-yyyy)";
    private static final List<String> HEADER = List.of("fullname", "email", "year", "branch", "joindate");
    private static final int COLUMNS = HEADER.size();
    private static final String NOT_UTF_8 = "Save the file as CSV UTF-8";
    // each row costs one BCrypt hash inside one request, so a larger file keeps the admin waiting for minutes
    private static final int MAX_ROWS = 200;
    private static final Pattern EMAIL = Pattern.compile("[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\\.[a-z0-9-]+)+");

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
        checkHeader(rows.get(0));

        if (rows.size() - 1 > MAX_ROWS) {
            throw new BadRequestException("The CSV file has more than " + MAX_ROWS + " rows. Split it into smaller files");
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
            // the reader puts U+FFFD where the bytes are not UTF-8
            if (Arrays.stream(line).anyMatch(cell -> cell.indexOf('\uFFFD') >= 0)) {
                errors.add("Row " + rowNumber + ": " + NOT_UTF_8);
                continue;
            }
            String fullName = line[0].trim();
            String email = line[1].trim().toLowerCase(Locale.ROOT);
            String year = line[2].trim();
            String branchName = line[3].trim().replaceAll("(?U)\\s+", " ");
            if (fullName.isEmpty() || email.isEmpty() || year.isEmpty() || branchName.isEmpty()) {
                errors.add("Row " + rowNumber + ": fullName, email, year and branch must not be empty");
                continue;
            }
            if (fullName.length() > 255 || email.length() > 255 || branchName.length() > 255) {
                errors.add("Row " + rowNumber + ": fullName, email and branch must be at most 255 characters");
                continue;
            }
            // a leading = + - @ is run as a formula when a spreadsheet opens an export
            if ("=+-@".indexOf(fullName.charAt(0)) >= 0 || fullName.chars().anyMatch(Character::isISOControl)) {
                errors.add("Row " + rowNumber + ": fullName must not start with = + - @ or contain line breaks");
                continue;
            }
            if (!year.matches("[1-4]")) {
                errors.add("Row " + rowNumber + ": year must be 1, 2, 3 or 4");
                continue;
            }
            if (!EMAIL.matcher(email).matches()) {
                errors.add("Row " + rowNumber + ": invalid email - " + email);
                continue;
            }
            if (emailsInFile.contains(email)) {
                errors.add("Row " + rowNumber + ": duplicate email in this file - " + email);
                continue;
            }
            if (!userRepo.findAllByEmailIgnoreCase(email).isEmpty()) {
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
            emailsInFile.add(email);
            Branch branch = branchRepo.findFirstByCourseIgnoreCaseOrderById(branchName).orElseGet(() -> {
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

    private static void checkHeader(String[] header) {
        if (String.join(",", header).indexOf('\uFFFD') >= 0) {
            throw new BadRequestException(NOT_UTF_8);
        }
        // Excel starts a UTF-8 file with a byte order mark
        List<String> names = Arrays.stream(header).limit(COLUMNS)
                .map(name -> name.replace("\uFEFF", "").trim().toLowerCase(Locale.ROOT))
                .toList();
        if (!names.equals(HEADER)) {
            throw new BadRequestException("The first line of the CSV file must be this header: " + FORMAT_HINT);
        }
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
        } catch (CsvException | CsvMalformedLineException e) {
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
