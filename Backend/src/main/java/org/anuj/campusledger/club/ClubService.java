package org.anuj.campusledger.club;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.notification.ClubInviteBroadcastEvent;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

@RequiredArgsConstructor
@Service
public class ClubService {
    private static final Set<ClubRole> LEADERSHIP = Set.of(ClubRole.LEADER, ClubRole.CO_LEADER);

    private final ClubRepo clubRepo;
    private final UserRepo userRepo;
    private final ClubMemberRepo clubMemberRepo;
    private final ApplicationEventPublisher events;

    public String addNewCLub(NewClubDTO newClubDTO) {
        Club club = new Club();
        club.setName(newClubDTO.name());
        club.setDescription(newClubDTO.description());
        clubRepo.save(club);
        return "New club " + club.getName() + " is successfully added";
    }

    public String addLeader(Long clubId, Long userId) {
        return addLeadership(clubId, userId, ClubRole.LEADER, "leader");
    }

    public String addCoLeader(Long clubId, Long userId) {
        return addLeadership(clubId, userId, ClubRole.CO_LEADER, "co-leader");
    }

    private String addLeadership(Long clubId, Long userId, ClubRole role, String label) {
        Club club = getClubById(clubId);
        User user = userRepo.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
        if (clubMemberRepo.existsByClubIdAndRole(clubId, role)) {
            throw new ConflictException("This club already has a " + label);
        }
        ClubMember clubMember = new ClubMember();
        clubMember.setClub(club);
        clubMember.setUser(user);
        clubMember.setRole(role);
        clubMember.setStatus(MemberShipStatus.ACTIVE);
        clubMemberRepo.save(clubMember);
        return "Club " + label + " has been added for the club " + club.getName();
    }

    public String addMembers(Long clubId, Long userId, User student) {
        Club club = getClubById(clubId);
        User user = userRepo.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
        requireLeadership(student, clubId);
        if (clubMemberRepo.existsByClubIdAndUserId(clubId, userId)) {
            throw new ConflictException("The user is already a member");
        }
        ClubMember clubMember = new ClubMember();
        clubMember.setClub(club);
        clubMember.setUser(user);
        clubMember.setRole(ClubRole.MEMBER);
        clubMember.setStatus(MemberShipStatus.ACTIVE);
        clubMemberRepo.save(clubMember);
        return "A new club member is successfully added";
    }

    @Transactional
    public ResponseDTO sendRequestClub(JoinClubRequestDTO rdto, User student) {
        Club club = getClubById(rdto.clubId());
        if (clubMemberRepo.existsByClubIdAndUserId(club.getId(), student.getId())) {
            throw new ConflictException("Already part of this club");
        }
        if (clubMemberRepo.existsByUserIdAndStatus(student.getId(), MemberShipStatus.ACTIVE)) {
            throw new ConflictException("You are already an active member of another club");
        }
        ClubMember clubMember = new ClubMember();
        clubMember.setUser(student);
        clubMember.setStatus(MemberShipStatus.PENDING);
        clubMember.setClub(club);
        clubMemberRepo.save(clubMember);
        return toResponse(clubMember);
    }

    @Transactional
    public ResponseDTO acceptRequest(User student, Long clubId, Long requestId) {
        ClubMember clubMember = pendingRequest(student, clubId, requestId);
        clubMember.setRole(ClubRole.MEMBER);
        clubMember.setStatus(MemberShipStatus.ACTIVE);
        clubMemberRepo.save(clubMember);
        return toResponse(clubMember);
    }

    @Transactional
    public String rejectRequest(User student, Long clubId, Long requestId) {
        clubMemberRepo.delete(pendingRequest(student, clubId, requestId));
        return "Request rejected";
    }

    /** The pending join request {@code requestId} of this club, provided {@code student} leads the club. */
    private ClubMember pendingRequest(User student, Long clubId, Long requestId) {
        getClubById(clubId);
        ClubMember clubMember = clubMemberRepo.findById(requestId)
                .orElseThrow(() -> new NotFoundException("Club member not found"));
        if (!clubMember.getClub().getId().equals(clubId)) {
            throw new BadRequestException("This request belongs to a different club");
        }
        requireLeadership(student, clubId);
        if (clubMember.getStatus() != MemberShipStatus.PENDING) {
            throw new BadRequestException("This request is not pending");
        }
        return clubMember;
    }

    /** Lets only the leader or co-leader of the club continue. */
    public void requireLeadership(User user, Long clubId) {
        if (!clubMemberRepo.existsByClubIdAndUserIdAndRoleIn(clubId, user.getId(), LEADERSHIP)) {
            throw new ForbiddenException("Only the leader or co-leader of this club is allowed to do this");
        }
    }

    public List<ClubDTO> viewAllClubs() {
        return clubRepo.findClubByIsActive(true).stream().map(ClubDTO::from).toList();
    }

    public ClubDTO viewClubByName(String clubName) {
        return clubRepo.findClubByNameAndIsActive(clubName, true).map(ClubDTO::from)
                .orElseThrow(() -> new NotFoundException("Club not found"));
    }

    public List<ClubMemberDTO> viewAllApplicants(Long clubId, User user) {
        requireLeadership(user, clubId);
        return clubMemberRepo.findByClubIdAndStatus(clubId, MemberShipStatus.PENDING).stream()
                .map(ClubMemberDTO::from).toList();
    }

    public List<ClubMemberDTO> viewAllMembers(Long clubId) {
        return clubMemberRepo.findByClubIdAndStatus(clubId, MemberShipStatus.ACTIVE).stream()
                .map(ClubMemberDTO::from).toList();
    }

    /** Invites every connected student to the club; only its leader or co-leader may do it. */
    @Transactional
    public void broadcastInvite(Long clubId, User sender) {
        Club club = getClubById(clubId);
        requireLeadership(sender, clubId);
        events.publishEvent(new ClubInviteBroadcastEvent(clubId, club.getName(),
                club.getDescription() != null ? club.getDescription() : "", sender.getFullName()));
    }

    private Club getClubById(Long clubId) {
        return clubRepo.findById(clubId).orElseThrow(() -> new NotFoundException("Club not found"));
    }

    private static ResponseDTO toResponse(ClubMember m) {
        return new ResponseDTO(m.getId(), m.getClub().getId(), m.getUser().getId(), m.getStatus());
    }
}
