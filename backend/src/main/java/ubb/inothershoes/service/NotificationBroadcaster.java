package ubb.inothershoes.service;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import ubb.inothershoes.config.WebSocketConfig;

@Component
public class NotificationBroadcaster {
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationBroadcaster(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onNotificationChanged(NotificationChangedEvent event) {
        messagingTemplate.convertAndSend(WebSocketConfig.NOTIFICATION_TOPIC_PREFIX + event.recipientId(), "changed");
    }
}
