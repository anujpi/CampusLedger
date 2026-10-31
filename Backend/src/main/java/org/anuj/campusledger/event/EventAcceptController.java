package org.anuj.campusledger.event;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.MessageResponse;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/event")
@PreAuthorize("hasRole('STUDENT')")
public class EventAcceptController{
    private final EventAcceptService eventAcceptService;
    @PostMapping("/accept/{clubId}")
    public ResponseEntity<EventAcceptResponse> acceptEventRequest(
            @PathVariable Long clubId,
            @Valid @RequestBody EventMemberDTO memberDTO, @AuthenticationPrincipal MyCustomUserDetails myCustomUserDetails
            ){
        return ResponseEntity.ok(eventAcceptService.acceptEventRequest(clubId, memberDTO, myCustomUserDetails.getUser()));
    }
    @DeleteMapping("/registration")
    public ResponseEntity<MessageResponse> unregisterEvent(
            @RequestParam Long eventId,
            @RequestParam Long clubId,
            @AuthenticationPrincipal MyCustomUserDetails myCustomUserDetails
    ){
        return ResponseEntity.ok(new MessageResponse(eventAcceptService.unregisterEvent(eventId,clubId,myCustomUserDetails.getUser())));
    }
}
