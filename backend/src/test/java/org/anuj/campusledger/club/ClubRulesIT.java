package org.anuj.campusledger.club;

import org.anuj.campusledger.Race;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.user.Role;
import org.anuj.campusledger.user.User;
import org.anuj.campusledger.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class ClubRulesIT {
    @Autowired ClubService service;
    @Autowired ClubRepo clubRepo;
    @Autowired ClubMemberRepo memberRepo;
    @Autowired UserRepo userRepo;
    @Autowired PlatformTransactionManager transactions;

    @Test
    void aKickedOrDepartedLeaderHasNoRights() {
        Club club = club();
        User leader = student();
        service.addLeader(club.getId(), leader.getId());
        assertDoesNotThrow(() -> service.requireLeadership(leader, club.getId()));

        for (MemberShipStatus gone : new MemberShipStatus[]{MemberShipStatus.KICKED, MemberShipStatus.LEFT}) {
            ClubMember row = row(club, leader);
            row.setStatus(gone);
            memberRepo.save(row);

            assertThrows(ForbiddenException.class, () -> service.requireLeadership(leader, club.getId()));
        }
        // and the vacant post can be filled again
        assertDoesNotThrow(() -> service.addLeader(club.getId(), student().getId()));
    }

    @Test
    void makingAnApplicantLeaderPromotesTheirRow() {
        Club club = club();
        User applicant = student();
        Long rowId = request(club, applicant);

        service.addLeader(club.getId(), applicant.getId());

        ClubMember row = row(club, applicant);
        assertEquals(rowId, row.getId());
        assertEquals(ClubRole.LEADER, row.getRole());
        assertEquals(MemberShipStatus.ACTIVE, row.getStatus());
    }

    @Test
    void aStudentIsNeverActiveInTwoClubs() {
        Club first = club();
        Club second = club();
        User leader = student();
        service.addLeader(second.getId(), leader.getId());
        User applicant = student();
        request(first, applicant);
        Long pending = request(second, applicant);
        service.addLeader(first.getId(), applicant.getId());

        // joining one club drops the request waiting at the other
        assertTrue(memberRepo.findById(pending).isEmpty());
        assertThrows(NotFoundException.class, () -> service.acceptRequest(leader, second.getId(), pending));
        assertThrows(ConflictException.class, () -> service.addCoLeader(second.getId(), applicant.getId()));
        User elsewhere = student();
        service.addMembers(first.getId(), elsewhere.getId(), applicant);
        assertThrows(ConflictException.class, () -> service.addMembers(second.getId(), elsewhere.getId(), leader));
    }

    @Test
    void theLeaderCannotAlsoBecomeCoLeader() {
        Club club = club();
        User leader = student();
        service.addLeader(club.getId(), leader.getId());

        assertThrows(ConflictException.class, () -> service.addCoLeader(club.getId(), leader.getId()));
        assertEquals(ClubRole.LEADER, row(club, leader).getRole());
    }

    @Test
    void aCoLeaderCanBePromotedToAVacantLeaderPost() {
        Club club = club();
        User coLeader = student();
        service.addCoLeader(club.getId(), coLeader.getId());
        service.addLeader(club.getId(), coLeader.getId());
        assertEquals(ClubRole.LEADER, row(club, coLeader).getRole());
    }

    @Test
    void twoClubsAcceptingTheSameStudentAtOnceKeepOnlyOne() {
        Club first = club();
        Club second = club();
        User firstLeader = student();
        User secondLeader = student();
        service.addLeader(first.getId(), firstLeader.getId());
        service.addLeader(second.getId(), secondLeader.getId());
        User applicant = student();
        Long toFirst = request(first, applicant);
        Long toSecond = request(second, applicant);

        Throwable late = Race.second(transactions,
                () -> service.acceptRequest(firstLeader, first.getId(), toFirst),
                () -> service.acceptRequest(secondLeader, second.getId(), toSecond));

        assertInstanceOf(ConflictException.class, late);
        assertEquals(1, memberRepo.findByUserId(applicant.getId()).size());
    }

    @Test
    void onlyStudentsCanBeMembers() {
        Club club = club();
        User admin = user(Role.ADMIN);

        assertThrows(BadRequestException.class, () -> service.addLeader(club.getId(), admin.getId()));
    }

    @Test
    void anInactiveClubTakesNobody() {
        Club club = club();
        User leader = student();
        service.addLeader(club.getId(), leader.getId());
        Long pending = request(club, student());
        club.setIsActive(false);
        clubRepo.save(club);

        assertThrows(BadRequestException.class, () -> request(club, student()));
        assertThrows(BadRequestException.class, () -> service.acceptRequest(leader, club.getId(), pending));
        assertThrows(BadRequestException.class, () -> service.addMembers(club.getId(), student().getId(), leader));
        assertThrows(BadRequestException.class, () -> service.addCoLeader(club.getId(), student().getId()));
    }

    @Test
    void clubNamesAreUniqueIgnoringCaseAndLongDescriptionsFit() {
        String name = "Robotics " + UUID.randomUUID();
        service.addNewCLub(new NewClubDTO(name, "d".repeat(1000)));

        assertThrows(ConflictException.class,
                () -> service.addNewCLub(new NewClubDTO(" " + name.toUpperCase() + " ", null)));
    }

    @Test
    void memberEmailsAreHiddenFromOutsidersAndOrdinaryMembers() {
        Club club = club();
        User leader = student();
        service.addLeader(club.getId(), leader.getId());
        User member = student();
        service.addMembers(club.getId(), member.getId(), leader);
        request(club, student());

        assertEquals(java.util.List.of(), emails(club, student()));
        assertEquals(java.util.List.of(member.getEmail()), emails(club, member));
        assertEquals(2, emails(club, leader).size());
        assertEquals(2, emails(club, user(Role.ADMIN)).size());
        assertEquals(2, service.viewAllMembers(club.getId(), student()).size());
    }

    @Test
    void theClubListShowsOnlyTheViewersOwnMembership() {
        Club club = club();
        User applicant = student();
        request(club, applicant);

        assertEquals(MemberShipStatus.PENDING, listed(club, applicant).myStatus());
        assertNull(listed(club, student()).myStatus());
    }

    private ClubDTO listed(Club club, User viewer) {
        return service.viewAllClubs(viewer).stream().filter(c -> c.id().equals(club.getId())).findFirst().orElseThrow();
    }

    private java.util.List<String> emails(Club club, User viewer) {
        return service.viewAllMembers(club.getId(), viewer).stream()
                .map(m -> m.user().email()).filter(java.util.Objects::nonNull).toList();
    }

    private Club club() {
        Club club = new Club();
        club.setName("Club " + UUID.randomUUID());
        return clubRepo.save(club);
    }

    private User student() {
        return user(Role.STUDENT);
    }

    private User user(Role role) {
        User u = new User();
        u.setFullName("Club Tester");
        u.setEmail(UUID.randomUUID() + "@test.local");
        u.setPassword("unused");
        u.setRole(role);
        u.setActive(true);
        return userRepo.save(u);
    }

    private Long request(Club club, User applicant) {
        return service.sendRequestClub(new JoinClubRequestDTO(null, null, club.getId()), applicant).requestId();
    }

    private ClubMember row(Club club, User user) {
        return memberRepo.findByClubIdAndUserId(club.getId(), user.getId()).orElseThrow();
    }
}
