package ubb.inothershoes.service;

import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

class NotificationBroadcasterTest {
    @Test
    void sendsOnlyAnInvalidationToTheRecipientsTopic() {
        var template = mock(SimpMessagingTemplate.class);
        new NotificationBroadcaster(template).onNotificationChanged(new NotificationChangedEvent(42L));
        verify(template).convertAndSend("/topic/notifications/42", "changed");
        verifyNoMoreInteractions(template);
    }
}
