package org.anuj.campusledger.club;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.MessageResponse;
import org.anuj.campusledger.security.MyCustomUserDetails;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RequiredArgsConstructor
@RestController
@RequestMapping("/api/club")
public class ClubController {
    private final ClubService clubService;

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/new")
    public ResponseEntity<MessageResponse> newClub(@Valid @RequestBody NewClubDTO newClubDTO) {
        return ResponseEntity.ok(new MessageResponse(clubService.addNewCLub(newClubDTO)));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/addleaders/{clubId}/{userId}")
    public ResponseEntity<MessageResponse> addLeaders(@PathVariable Long clubId, @PathVariable Long userId) {
        return ResponseEntity.ok(new MessageResponse(clubService.addLeader(clubId, userId)));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/addColeaders/{clubId}/{userId}")
    public ResponseEntity<MessageResponse> addCoLeaders(@PathVariable Long clubId, @PathVariable Long userId) {
        return ResponseEntity.ok(new MessageResponse(clubService.addCoLeader(clubId, userId)));
    }

    // leaders and co-leaders add members directly; everyone else goes through request -> accept/reject
    @PreAuthorize("hasRole('STUDENT')")
    @PostMapping("/add/{clubId}/{userId}")
    public ResponseEntity<MessageResponse> addMembers(@PathVariable Long clubId, @PathVariable Long userId,
                                                      @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(new MessageResponse(clubService.addMembers(clubId, userId, currentUser.getUser())));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @PostMapping("/request")
    public ResponseEntity<ResponseDTO> sendRequestToClub(@Valid @RequestBody JoinClubRequestDTO rdto,
                                                         @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(clubService.sendRequestClub(rdto, currentUser.getUser()));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @PostMapping("/accept/{clubId}/{userId}")
    public ResponseEntity<ResponseDTO> acceptRequest(@AuthenticationPrincipal MyCustomUserDetails currentUser,
                                                     @PathVariable Long clubId, @PathVariable Long userId) {
        return ResponseEntity.ok(clubService.acceptRequest(currentUser.getUser(), clubId, userId));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @PostMapping("/reject/{clubId}/{userId}")
    public ResponseEntity<MessageResponse> rejectRequest(@AuthenticationPrincipal MyCustomUserDetails currentUser,
                                                         @PathVariable Long clubId, @PathVariable Long userId) {
        return ResponseEntity.ok(new MessageResponse(clubService.rejectRequest(currentUser.getUser(), clubId, userId)));
    }

    @GetMapping("/find/all")
    public ResponseEntity<List<ClubDTO>> viewAllClubs(@AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(clubService.viewAllClubs(currentUser.getUser()));
    }

    @GetMapping("/find/{clubName}")
    public ResponseEntity<ClubDTO> findClubByName(@PathVariable String clubName,
                                                  @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(clubService.viewClubByName(clubName, currentUser.getUser()));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @GetMapping("/get/applicants/{clubId}")
    public ResponseEntity<List<ClubMemberDTO>> viewAllApplicants(@PathVariable Long clubId,
                                                                 @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(clubService.viewAllApplicants(clubId, currentUser.getUser()));
    }

    @GetMapping("/members/{clubId}")
    public ResponseEntity<List<ClubMemberDTO>> viewAllMembers(@PathVariable Long clubId,
                                                              @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        return ResponseEntity.ok(clubService.viewAllMembers(clubId, currentUser.getUser()));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @PostMapping("/broadcast/{clubId}")
    public ResponseEntity<MessageResponse> broadcastInvite(@PathVariable Long clubId,
                                                           @AuthenticationPrincipal MyCustomUserDetails currentUser) {
        clubService.broadcastInvite(clubId, currentUser.getUser());
        return ResponseEntity.ok(new MessageResponse("Broadcast sent"));
    }
}
