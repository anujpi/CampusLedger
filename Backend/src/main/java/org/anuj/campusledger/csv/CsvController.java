package org.anuj.campusledger.csv;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RequestMapping("/api/admin/csv")
@RestController
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class CsvController {
    private final CsvService csvService;

    @PostMapping("/import-students")
    public ResponseEntity<CsvUploadResult> importStudents(@RequestParam("file") MultipartFile file) throws IOException {
        return ResponseEntity.ok(csvService.importStudents(file));
    }

    /** One-time download: the credentials are deleted as they are handed out. */
    @GetMapping("/download-credentials")
    public ResponseEntity<String> downloadCredentials() {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"student-credentials.csv\"")
                .body(csvService.exportAndPurgeCredentials());
    }

    @GetMapping("/pending-credentials-count")
    public ResponseEntity<Long> pendingCount() {
        return ResponseEntity.ok(csvService.pendingCredentialCount());
    }
}
