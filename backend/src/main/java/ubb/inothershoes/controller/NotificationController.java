package ubb.inothershoes.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import ubb.inothershoes.api.NotificationsApi;
import ubb.inothershoes.model.NotificationPage;
import ubb.inothershoes.service.NotificationService;

@RestController
public class NotificationController implements NotificationsApi {
    private final NotificationService notifications;

    public NotificationController(NotificationService notifications) {
        this.notifications = notifications;
    }

    @Override
    public ResponseEntity<NotificationPage> getNotifications(Long beforeId) {
        return ResponseEntity.ok(notifications.list(beforeId));
    }

    @Override
    public ResponseEntity<Long> getUnreadCount() {
        return ResponseEntity.ok(notifications.unreadCount());
    }

    @Override
    public ResponseEntity<Void> markNotificationRead(Long id) {
        notifications.markRead(id);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> markAllNotificationsRead() {
        notifications.markAllRead();
        return ResponseEntity.noContent().build();
    }
}
