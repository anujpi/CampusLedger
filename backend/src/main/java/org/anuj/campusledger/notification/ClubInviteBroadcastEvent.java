package org.anuj.campusledger.notification;

/** A club leader invited everyone to join; fanned out on {@code /topic/club-invites}. */
public record ClubInviteBroadcastEvent(Long clubId, String clubName, String description, String leaderName) {
}
