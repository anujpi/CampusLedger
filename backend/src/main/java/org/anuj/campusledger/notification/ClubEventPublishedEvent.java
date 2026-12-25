package org.anuj.campusledger.notification;

import java.util.List;

/** A club event was committed; goes to the club chat room and to each active member's personal queue. */
public record ClubEventPublishedEvent(Long clubId, String chatLine, List<String> memberEmails,
                                      ClubEventNotificationDTO notification) {
}
