package org.anuj.campusledger.event;

import jakarta.validation.Validation;
import org.anuj.campusledger.club.Club;
import org.anuj.campusledger.club.ClubMemberRepo;
import org.anuj.campusledger.club.ClubRepo;
import org.anuj.campusledger.club.MemberShipStatus;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventRulesTest {
    @Mock EventRepo eventRepo;
    @Mock EventMemberRepo eventMemberRepo;
    @Mock ClubRepo clubRepo;
    @Mock ClubMemberRepo clubMemberRepo;
    @Mock ApplicationEventPublisher events;

    EventRequestService service;
    final User leader = user(1L);
    final User viewer = user(2L);
    final Event event = event();

    @BeforeEach
    void setUp() {
        service = new EventRequestService(eventRepo, eventMemberRepo, clubRepo, clubMemberRepo, events);
        lenient().when(eventRepo.findByIdAndClub_id(7L, 3L)).thenReturn(Optional.of(event));
        // only an ACTIVE leadership row counts; a KICKED or LEFT leader gets false here
        lenient().when(clubMemberRepo.existsByClubIdAndUserIdAndRoleInAndStatus(
                eq(3L), eq(1L), anyCollection(), eq(MemberShipStatus.ACTIVE))).thenReturn(true);
    }

    @Test
    void formerLeaderCannotEditTheEvent() {
        assertThrows(ForbiddenException.class, () -> service.updateEvent(7L, 3L, edit("200", true, null), viewer));
        verify(clubMemberRepo).existsByClubIdAndUserIdAndRoleInAndStatus(
                eq(3L), eq(2L), anyCollection(), eq(MemberShipStatus.ACTIVE));
    }

    @Test
    void paidRegistrationCannotBeCancelled() {
        EventMember member = registration(viewer);
        member.setPaymentTxnId("TXN-1");
        when(eventMemberRepo.findForUpdate(2L, 7L)).thenReturn(Optional.of(member));
        EventAcceptService accept = new EventAcceptService(eventMemberRepo, clubRepo, eventRepo);

        assertThrows(ConflictException.class, () -> accept.unregisterEvent(7L, 3L, viewer));
        verify(eventMemberRepo, never()).delete(any());
    }

    @Test
    void freeRegistrationCannotBeCancelledAfterTheEvent() {
        event.setDueAt(LocalDateTime.now().minusDays(1));
        when(eventMemberRepo.findForUpdate(2L, 7L)).thenReturn(Optional.of(registration(viewer)));
        EventAcceptService accept = new EventAcceptService(eventMemberRepo, clubRepo, eventRepo);

        assertThrows(BadRequestException.class, () -> accept.unregisterEvent(7L, 3L, viewer));
        verify(eventMemberRepo, never()).delete(any());
    }

    @Test
    void teamRegistrationNeedsANameAndMembers() {
        event.setSolo(false);
        event.getClub().setIsActive(true);
        when(clubRepo.findById(3L)).thenReturn(Optional.of(event.getClub()));
        EventAcceptService accept = new EventAcceptService(eventMemberRepo, clubRepo, eventRepo);

        for (String[] team : new String[][]{{" ", "A, B"}, {"Bots", null}}) {
            var dto = new EventMemberDTO(null, null, null, 7L, team[0], team[1]);
            assertThrows(BadRequestException.class, () -> accept.acceptEventRequest(3L, dto, viewer));
        }
        verify(eventMemberRepo, never()).save(any());
    }

    @Test
    void aPastEventCanBeEditedButNotMovedToAnotherPastDate() {
        LocalDateTime past = LocalDateTime.now().minusDays(2).withSecond(30);
        event.setDueAt(past);

        // the form sends the stored date back without seconds
        service.updateEvent(7L, 3L, dated(past.truncatedTo(ChronoUnit.MINUTES)), leader);
        assertEquals("Renamed", event.getName());
        assertEquals(past, event.getDueAt());

        assertThrows(BadRequestException.class, () -> service.updateEvent(7L, 3L, dated(past.minusDays(1)), leader));
        LocalDateTime next = LocalDateTime.now().plusDays(3);
        service.updateEvent(7L, 3L, dated(next), leader);
        assertEquals(next, event.getDueAt());
    }

    @Test
    void aNewEventNeedsAFutureDate() {
        event.getClub().setIsActive(true);
        when(clubRepo.findById(3L)).thenReturn(Optional.of(event.getClub()));

        assertThrows(BadRequestException.class,
                () -> service.sendRequest(3L, dated(LocalDateTime.now().minusDays(1)), leader));
        verify(eventRepo, never()).save(any());
    }

    @Test
    void eventWithRegistrationsCannotBeDeleted() {
        when(eventMemberRepo.existsByEventId(7L)).thenReturn(true);

        assertThrows(ConflictException.class, () -> service.deleteRequest(leader, 7L, 3L));
        verify(eventRepo, never()).delete(any());
    }

    @Test
    void priceIsFrozenOnceStudentsRegisteredButOtherEditsWork() {
        when(eventMemberRepo.existsByEventId(anyLong())).thenReturn(true);

        assertThrows(ConflictException.class, () -> service.updateEvent(7L, 3L, edit("50", true, null), leader));
        service.updateEvent(7L, 3L, edit(null, true, null), leader);

        assertEquals("Renamed", event.getName());
        assertEquals(new BigDecimal("200"), event.getAmount());
    }

    @Test
    void teamEventNeedsATeamSize() {
        assertThrows(BadRequestException.class, () -> service.updateEvent(7L, 3L, edit(null, false, 1), leader));
    }

    @Test
    void emailAndTeamDetailsAreHiddenFromOtherStudents() {
        when(eventMemberRepo.findAllByEventId(7L)).thenReturn(List.of(registration(leader), registration(viewer)));

        List<EventMemberResponse> seen = service.listEventMembers(7L, 3L, viewer);
        assertNull(seen.get(0).email());
        assertNull(seen.get(0).teamDetails());
        assertEquals("u2@campus.test", seen.get(1).email());
        assertEquals("phone 99999", seen.get(1).teamDetails());

        assertEquals("u2@campus.test", service.listEventMembers(7L, 3L, leader).get(1).email());
    }

    @Test
    void detailsCarryTheViewersUnpaidRegistration() {
        when(eventMemberRepo.findByUserIdAndEventId(2L, 7L)).thenReturn(Optional.of(registration(viewer)));

        EventDetailsResponse details = service.getEventById(7L, 3L, viewer);

        assertEquals(12L, details.myEventMemberId());
        assertEquals(false, details.myPaymentDone());
        assertNull(service.getEventById(7L, 3L, leader).myEventMemberId());
    }

    @Test
    void amountWithTooManyDecimalsIsRejected() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var violations = factory.getValidator().validate(edit("10.999", true, null));
            assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("amount")));
        }
    }

    private static RequestDTO edit(String amount, boolean solo, Integer teamSize) {
        return new RequestDTO("Renamed", null, null, null, null,
                amount == null ? null : new BigDecimal(amount), solo, teamSize, null);
    }

    private static RequestDTO dated(LocalDateTime date) {
        return new RequestDTO("Renamed", null, null, date, null, null, true, null, null);
    }

    private static User user(Long id) {
        User u = new User();
        u.setId(id);
        u.setFullName("User " + id);
        u.setEmail("u" + id + "@campus.test");
        return u;
    }

    private static Event event() {
        Club club = new Club();
        club.setId(3L);
        club.setName("Robotics");
        Event event = new Event();
        event.setId(7L);
        event.setClub(club);
        event.setName("Hackathon");
        event.setPaid(true);
        event.setAmount(new BigDecimal("200"));
        return event;
    }

    private EventMember registration(User owner) {
        EventMember member = new EventMember();
        member.setId(10L + owner.getId());
        member.setUser(owner);
        member.setEvent(event);
        member.setTeamDetails("phone 99999");
        return member;
    }
}
