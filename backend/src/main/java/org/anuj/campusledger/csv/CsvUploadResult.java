package org.anuj.campusledger.csv;

import java.util.List;

public record CsvUploadResult(int imported, int failed, List<String> errors) {
}
