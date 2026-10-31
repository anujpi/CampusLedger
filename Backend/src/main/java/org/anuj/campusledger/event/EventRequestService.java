package org.anuj.campusledger.event;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.club.Club;
import org.anuj.campusledger.club.ClubMemberRepo;
import org.anuj.campusledger.club.ClubRepo;
import org.anuj.campusledger.club.ClubRole;
import org.anuj.campusledger.club.MemberShipStatus;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ForbiddenException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.notification.ClubEventNotificationDTO;
import org.anuj.campusledger.notification.ClubEventPublishedEvent;
import org.anuj.campusledger.user.User;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class EventRequestService {
    private static final Set<ClubRole> LEADERSHIP = Set.of(ClubRole.LEADER, ClubRole.CO_LEADER);

    private final EventRepo eventRepo;
    private final EventMemberRepo eventMemberRepo;
    private final ClubRepo clubRepo;
    private final ClubMemberRepo clubMemberRepo;
    private final ApplicationEventPublisher events;

    @Transactional
    public String sendRequest(Long clubId, RequestDTO requestDTO, User student) {
        Club club = clubRepo.findById(clubId).orElseThrow(() -> new NotFoundException("Club not found"));
        if (!Boolean.TRUE.equals(club.getIsActive())) {
            throw new BadRequestException("Club is not active");
        }
        requireLeadership(student, club.getId(), "publish events");
        Event event = new Event();
        event.setName(requestDTO.name());
        event.setDescription(requestDTO.description());
        event.setDueAt(requestDTO.dueDate());
        event.setClub(club);
        event.setSolo(requestDTO.solo());
        event.setTeamSize(requestDTO.teamSize());
        event.setVenue(requestDTO.venue());
        applyPaidConfiguration(event, requestDTO.amount());
        eventRepo.save(event);

        List<String> memberEmails = clubMemberRepo.findByClubIdAndStatus(clubId, MemberShipStatus.ACTIVE).stream()
                .map(m -> m.getUser().getEmail())
                .filter(email -> email != null && !email.isBlank())
                .toList();
        events.publishEvent(new ClubEventPublishedEvent(
                clubId,
                "📣 New Event Published: " + event.getName() + (event.getVenue() != null ? " @ " + event.getVenue() : ""),
                memberEmails,
                new ClubEventNotificationDTO("clubEvent", clubId, club.getName(), event.getId(), event.getName(),
                        event.getVenue(), event.getDueAt())));

        return "Event '" + event.getName() + "' created successfully!";
    }

    public String deleteRequest(User user, Long eventId, Long clubId) {
        requireLeadership(user, clubId, "delete an event");
        Event event = eventRepo.findByIdAndClub_id(eventId, clubId).orElseThrow(() -> new NotFoundException("Event not found"));
        eventRepo.delete(event);
        return "Event has been successfully deleted";
    }

    public String updateEvent(Long eventId, Long clubId, RequestDTO requestDTO, User student) {
        requireLeadership(student, clubId, "update an event");
        Event event = eventRepo.findByIdAndClub_id(eventId, clubId).orElseThrow(() -> new NotFoundException("Event not found"));
        if (requestDTO.name() != null && !requestDTO.name().isBlank()) {
            event.setName(requestDTO.name());
        }
        event.setDescription(requestDTO.description());
        event.setDueAt(requestDTO.dueDate());
        if (requestDTO.solo() != null) event.setSolo(requestDTO.solo());
        if (requestDTO.teamSize() != null) event.setTeamSize(requestDTO.teamSize());
        if (requestDTO.venue() != null) event.setVenue(requestDTO.venue());
        applyPaidConfiguration(event, requestDTO.amount());
        eventRepo.save(event);
        return "Event has been successfully updated";
    }

    public EventDetailsResponse getEventById(Long eventId, Long clubId, User student) {
        Event event = eventRepo.findByIdAndClub_id(eventId, clubId)
                .orElseThrow(() -> new NotFoundException("Event not found"));
        return toEventDetailsResponse(event, student, clubId);
    }

    public List<EventSummaryResponse> listEventsByClub(Long clubId, User student) {
        Club club = clubRepo.findById(clubId).orElseThrow(() -> new NotFoundException("Club not found"));
        if (!Boolean.TRUE.equals(club.getIsActive())) {
            throw new BadRequestException("Club is not active");
        }
        return eventRepo.findAllByClub_IdOrderByCreatedAtDesc(clubId)
                .stream()
                .map(e -> toEventSummaryResponse(e, student))
                .toList();
    }

    public List<MyEventResponse> listMyRegisteredEvents(User student) {
        return eventMemberRepo.findAllByUserId(student.getId())
                .stream()
                .map(this::toMyEventResponse)
                .toList();
    }

    public List<EventMemberResponse> listEventMembers(Long eventId, Long clubId, User student) {
        Event event = eventRepo.findByIdAndClub_id(eventId, clubId)
                .orElseThrow(() -> new NotFoundException("Event not found"));
        boolean leader = isLeaderOrCoLeader(student, clubId);
        return eventMemberRepo.findAllByEventId(event.getId())
                .stream()
                .map(m -> toEventMemberResponse(m, student, leader))
                .toList();
    }

    private void requireLeadership(User student, Long clubId, String action) {
        if (!isLeaderOrCoLeader(student, clubId)) {
            throw new ForbiddenException("Only Leaders and Co-Leaders can " + action);
        }
    }

    private boolean isLeaderOrCoLeader(User student, Long clubId) {
        return clubMemberRepo.existsByClubIdAndUserIdAndRoleIn(clubId, student.getId(), LEADERSHIP);
    }

    private void applyPaidConfiguration(Event event, BigDecimal amount) {
        if (amount != null && amount.signum() > 0) {
            event.setAmount(amount);
            event.setPaid(true);
            return;
        }
        event.setAmount(BigDecimal.ZERO);
        event.setPaid(false);
    }

    private EventSummaryResponse toEventSummaryResponse(Event event, User student) {
        boolean isJoined = eventMemberRepo.existsByUserIdAndEventId(student.getId(), event.getId());
        Long clubId = event.getClub().getId();
        BigDecimal totalRevenue = null;
        if (isLeaderOrCoLeader(student, clubId)) {
            List<EventMember> allMembers = eventMemberRepo.findAllByEventId(event.getId());
            totalRevenue = allMembers.stream()
                    .filter(m -> Boolean.TRUE.equals(m.getPaymentDone()))
                    .map(m -> event.getAmount() != null ? event.getAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
        }

        return new EventSummaryResponse(
                event.getId(),
                event.getName(),
                event.getDescription(),
                event.getDueAt(),
                Boolean.TRUE.equals(event.getPaid()),
                event.getAmount() == null ? BigDecimal.ZERO : event.getAmount(),
                event.getSolo(),
                event.getTeamSize(),
                event.getVenue(),
                isJoined,
                totalRevenue
        );
    }

    private EventDetailsResponse toEventDetailsResponse(Event event, User viewer, Long clubId) {
        boolean isJoined = eventMemberRepo.existsByUserIdAndEventId(viewer.getId(), event.getId());
        BigDecimal revenueCollected = null;
        Integer paidRegs = null;
        Integer pendingRegs = null;
        if (isLeaderOrCoLeader(viewer, clubId)) {
            List<EventMember> registrants = eventMemberRepo.findAllByEventId(event.getId());
            boolean priced = Boolean.TRUE.equals(event.getPaid()) && event.getAmount() != null && event.getAmount().signum() > 0;
            revenueCollected = registrants.stream()
                    .filter(m -> Boolean.TRUE.equals(m.getPaymentDone()))
                    .map(m -> event.getAmount() != null ? event.getAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            if (priced) {
                paidRegs = (int) registrants.stream().filter(m -> Boolean.TRUE.equals(m.getPaymentDone())).count();
                pendingRegs = (int) registrants.stream().filter(m -> !Boolean.TRUE.equals(m.getPaymentDone())).count();
            } else {
                paidRegs = registrants.size();
                pendingRegs = 0;
            }
        }
        return new EventDetailsResponse(
                event.getId(),
                event.getName(),
                event.getDescription(),
                event.getCreatedAt(),
                event.getDueAt(),
                event.getLastRegisterAt(),
                Boolean.TRUE.equals(event.getPaid()),
                event.getAmount() == null ? BigDecimal.ZERO : event.getAmount(),
                event.getClub().getName(),
                event.getSolo(),
                event.getTeamSize(),
                event.getVenue(),
                isJoined,
                revenueCollected,
                paidRegs,
                pendingRegs
        );
    }

    private MyEventResponse toMyEventResponse(EventMember eventMember) {
        Event event = eventMember.getEvent();
        return new MyEventResponse(
                eventMember.getId(),
                event.getId(),
                event.getName(),
                eventMember.getClub().getName(),
                eventMember.getClub().getId(),
                event.getDescription(),
                event.getDueAt(),
                event.getVenue(),
                Boolean.TRUE.equals(event.getPaid()) && event.getAmount() != null && event.getAmount().signum() > 0,
                Boolean.TRUE.equals(eventMember.getPaymentDone())
        );
    }

    private EventMemberResponse toEventMemberResponse(EventMember eventMember, User viewer, boolean viewerIsLeader) {
        User user = eventMember.getUser();
        boolean self = user.getId().equals(viewer.getId());
        Boolean paymentFlag = null;
        if (viewerIsLeader || self) {
            paymentFlag = Boolean.TRUE.equals(eventMember.getPaymentDone());
        }
        return new EventMemberResponse(
                eventMember.getId(),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                paymentFlag,
                eventMember.getTeamName(),
                eventMember.getTeamDetails(),
                eventMember.getRegisteredAt()
        );
    }
}
