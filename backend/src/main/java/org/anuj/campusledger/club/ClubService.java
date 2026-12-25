package org.anuj.campusledger.club;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.notification.ClubInviteBroadcastEvent;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@RequiredArgsConstructor
@Service
public class ClubService {
    private static final Set<ClubRole> LEADERSHIP = Set.of(ClubRole.LEADER, ClubRole.CO_LEADER);

    private final ClubRepo clubRepo;
    private final UserRepo userRepo;
    private final ClubMemberRepo clubMemberRepo;
    private final ApplicationEventPublisher events;

    public String addNewCLub(NewClubDTO newClubDTO) {
        String name = newClubDTO.name().trim();
        if (clubRepo.existsByNameIgnoreCase(name)) {
            throw new ConflictException("A club with this name already exists");
        }
        Club club = new Club();
        club.setName(name);
        club.setDescription(newClubDTO.description());
        clubRepo.save(club);
        return "New club " + club.getName() + " is successfully added";
    }

    @Transactional
    public String addLeader(Long clubId, Long userId) {
        return addLeadership(clubId, userId, ClubRole.LEADER, "leader");
    }

    @Transactional
    public String addCoLeader(Long clubId, Long userId) {
        return addLeadership(clubId, userId, ClubRole.CO_LEADER, "co-leader");
    }

    private String addLeadership(Long clubId, Long userId, ClubRole role, String label) {
        Club club = getActiveClub(clubId);
        User user = getStudent(userId);
        // promote the member's or applicant's own row: one row per club and user
        ClubMember clubMember = clubMemberRepo.findByClubIdAndUserId(clubId, userId).orElseGet(ClubMember::new);
        if (clubMember.getRole() == ClubRole.LEADER && clubMember.getStatus() == MemberShipStatus.ACTIVE) {
            throw new ConflictException("This student is already the leader of this club");
        }
        if (clubMemberRepo.existsByClubIdAndRoleAndStatus(clubId, role, MemberShipStatus.ACTIVE)) {
            throw new ConflictException("This club already has a " + label);
        }
        claimOnlyClub(userId, clubId);
        clubMember.setClub(club);
        clubMember.setUser(user);
        clubMember.setRole(role);
        clubMember.setStatus(MemberShipStatus.ACTIVE);
        clubMember.setLeftAt(null);
        clubMemberRepo.save(clubMember);
        return "Club " + label + " has been added for the club " + club.getName();
    }

    @Transactional
    public String addMembers(Long clubId, Long userId, User student) {
        Club club = getActiveClub(clubId);
        requireLeadership(student, clubId);
        User user = getStudent(userId);
        if (clubMemberRepo.existsByClubIdAndUserId(clubId, userId)) {
            throw new ConflictException("The user is already a member");
        }
        claimOnlyClub(userId, clubId);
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
        Club club = getActiveClub(rdto.clubId());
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
        getActiveClub(clubId);
        ClubMember clubMember = pendingRequest(student, clubId, requestId);
        claimOnlyClub(clubMember.getUser().getId(), clubId);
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
        requireLeadership(student, clubId);
        ClubMember clubMember = clubMemberRepo.findById(requestId)
                .orElseThrow(() -> new NotFoundException("Club member not found"));
        if (!clubMember.getClub().getId().equals(clubId)) {
            throw new BadRequestException("This request belongs to a different club");
        }
        if (clubMember.getStatus() != MemberShipStatus.PENDING) {
            throw new BadRequestException("This request is not pending");
        }
        return clubMember;
    }

    /** Lets only the leader or co-leader of the club continue. */
    public void requireLeadership(User user, Long clubId) {
        if (!isLeadership(user.getId(), clubId)) {
            throw new ForbiddenException("Only the leader or co-leader of this club is allowed to do this");
        }
    }

    private boolean isLeadership(Long userId, Long clubId) {
        return clubMemberRepo.existsByClubIdAndUserIdAndRoleInAndStatus(clubId, userId, LEADERSHIP,
                MemberShipStatus.ACTIVE);
    }

    public boolean isActiveMember(Long clubId, Long userId) {
        return clubMemberRepo.existsByClubIdAndUserIdAndStatus(clubId, userId, MemberShipStatus.ACTIVE);
    }

    public List<ClubDTO> viewAllClubs(User viewer) {
        Map<Long, ClubMember> mine = clubMemberRepo.findByUserId(viewer.getId()).stream()
                .collect(Collectors.toMap(m -> m.getClub().getId(), Function.identity()));
        return clubRepo.findClubByIsActive(true).stream().map(c -> ClubDTO.from(c, mine.get(c.getId()))).toList();
    }

    public ClubDTO viewClubByName(String clubName, User viewer) {
        return clubRepo.findClubByNameAndIsActive(clubName, true)
                .map(c -> ClubDTO.from(c, clubMemberRepo.findByClubIdAndUserId(c.getId(), viewer.getId()).orElse(null)))
                .orElseThrow(() -> new NotFoundException("Club not found"));
    }

    public List<ClubMemberDTO> viewAllApplicants(Long clubId, User user) {
        requireLeadership(user, clubId);
        return clubMemberRepo.findByClubIdAndStatus(clubId, MemberShipStatus.PENDING).stream()
                .map(ClubMemberDTO::from).toList();
    }

    /** Active members only; other people's emails are for admins and the club's leadership. */
    public List<ClubMemberDTO> viewAllMembers(Long clubId, User viewer) {
        boolean seesEmails = viewer.getRole() == Role.ADMIN || isLeadership(viewer.getId(), clubId);
        return clubMemberRepo.findByClubIdAndStatus(clubId, MemberShipStatus.ACTIVE).stream()
                .map(m -> seesEmails || m.getUser().getId().equals(viewer.getId())
                        ? ClubMemberDTO.from(m) : ClubMemberDTO.withoutEmail(m))
                .toList();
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

    private Club getActiveClub(Long clubId) {
        Club club = getClubById(clubId);
        if (!Boolean.TRUE.equals(club.getIsActive())) {
            throw new BadRequestException("This club is no longer active");
        }
        return club;
    }

    private User getStudent(Long userId) {
        User user = userRepo.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
        if (user.getRole() != Role.STUDENT) {
            throw new BadRequestException("Only students can be club members");
        }
        return user;
    }

    /** Call before making the student active here; runs inside the caller's transaction. */
    private void claimOnlyClub(Long userId, Long clubId) {
        clubMemberRepo.lockUser(userId);
        if (clubMemberRepo.existsByUserIdAndStatusAndClubIdNot(userId, MemberShipStatus.ACTIVE, clubId)) {
            throw new ConflictException("This student is already an active member of another club");
        }
        // one club per student: their requests to other clubs can no longer be accepted
        clubMemberRepo.deleteByUserIdAndStatusAndClubIdNot(userId, MemberShipStatus.PENDING, clubId);
    }

    private static ResponseDTO toResponse(ClubMember m) {
        return new ResponseDTO(m.getId(), m.getClub().getId(), m.getUser().getId(), m.getStatus());
    }
}
