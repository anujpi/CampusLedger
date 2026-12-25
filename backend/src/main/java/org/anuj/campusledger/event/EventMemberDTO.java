package org.anuj.campusledger.event;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record EventMemberDTO(String name, Long id, String clubName, @NotNull Long eventId,
                             @Size(max = 100) String teamName, @Size(max = 2000) String teamDetails) {
}
