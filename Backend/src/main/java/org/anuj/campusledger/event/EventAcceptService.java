package org.anuj.campusledger.event;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.anuj.campusledger.club.Club;
import org.anuj.campusledger.club.ClubRepo;
import org.anuj.campusledger.common.exception.BadRequestException;
import org.anuj.campusledger.common.exception.ConflictException;
import org.anuj.campusledger.common.exception.NotFoundException;
import org.anuj.campusledger.user.User;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class EventAcceptService{
    private final EventMemberRepo eventMemberRepo;
    private final ClubRepo clubRepo;
    private final EventRepo eventRepo;

    @Transactional
    public EventAcceptResponse acceptEventRequest(Long clubId, EventMemberDTO memberDTO, User currentUser) {
        Club club = clubRepo.findById(clubId).orElseThrow(() -> new NotFoundException("Club not found"));
        if (!Boolean.TRUE.equals(club.getIsActive())) {
            throw new BadRequestException("Club is not active");
        }
        Event event = eventRepo.findByIdAndClub_id(memberDTO.eventId(), club.getId()).orElseThrow(() -> new NotFoundException("Event doesn't exist"));
        validateEventRegistrationWindow(event);
        if(eventMemberRepo.existsByUserIdAndEventId(currentUser.getId(),event.getId())){
            throw new ConflictException("Already registered");
        }
        EventMember member = new EventMember();
        member.setUser(currentUser);
        member.setClub(club);
        member.setEvent(event);
        member.setTeamName(memberDTO.teamName());
        member.setTeamDetails(memberDTO.teamDetails());
        boolean requiresPayment = Boolean.TRUE.equals(event.getPaid()) && event.getAmount() != null && event.getAmount().signum() > 0;
        if (!requiresPayment) {
            member.setPaymentDone(true);
        }
        member = eventMemberRepo.save(member);
        if(requiresPayment){
            return new EventAcceptResponse(
                    true,
                    "Payment required",
                    member.getId(),
                    event.getAmount(),
                    "INR"
            );
        }
        return new EventAcceptResponse(
                false,
                "Successfully registered for the event",
                member.getId(),
                BigDecimal.ZERO,
                "INR"
        );

    }
    @Transactional
    public String unregisterEvent(Long eventId,Long clubId,User currentUser){
        Event event = eventRepo.findByIdAndClub_id(eventId,clubId)
                .orElseThrow(() -> new NotFoundException("Event not found"));
        EventMember member = eventMemberRepo.findByUserIdAndEventId(currentUser.getId(),event.getId())
                .orElseThrow(() -> new NotFoundException("Registration not found"));
        eventMemberRepo.delete(member);
        return "Registration cancelled";
    }
    private void validateEventRegistrationWindow(Event event){
        LocalDateTime now = LocalDateTime.now();
        if(event.getLastRegisterAt()!=null && now.isAfter(event.getLastRegisterAt())){
            throw new BadRequestException("Registration closed");
        }
        if(event.getDueAt() != null && now.isAfter(event.getDueAt())){
            throw new BadRequestException("Event already ended");
        }
    }
}
