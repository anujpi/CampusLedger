package org.anuj.campusledger.dashboard;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class YearSummary {
    private String year;
    private long totalStudent;
    private long activeStudent;
}
