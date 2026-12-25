package org.anuj.campusledger.notification;

import java.util.List;

/** A fee request was committed; every listed student gets {@code notification} on {@code /user/queue/notifications}. */
public record FeeRequestCreatedEvent(List<String> studentEmails, FeeNotificationDTO notification) {
}
