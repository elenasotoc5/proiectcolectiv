package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.repository.NotificationRepository;
import ubb.inothershoes.security.UserPrincipal;

class NotificationServiceTest {
    private final NotificationRepository repository = mock(NotificationRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final NotificationService service = new NotificationService(repository, events);

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void rejectsUnauthenticatedAccess() {
        assertEquals(HttpStatus.UNAUTHORIZED,
                assertThrows(ResponseStatusException.class, service::unreadCount).getStatusCode());
        verifyNoInteractions(repository);
    }

    private void authenticate() {
        var principal = new UserPrincipal(5L, "user@example.test", "", true, List.of());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
    }

    @Test
    void publishesOnlyWhenReadStateChanges() {
        authenticate();
        when(repository.markRead(5L, 8L)).thenReturn(1, 0);
        when(repository.existsByRecipientIdAndId(5L, 8L)).thenReturn(true);
        when(repository.markAllRead(5L)).thenReturn(3, 0);
        service.markRead(8L);
        service.markRead(8L);
        verify(events).publishEvent(new NotificationChangedEvent(5L));
        service.markAllRead();
        service.markAllRead();
        verify(events, times(2)).publishEvent(new NotificationChangedEvent(5L));
    }

    @Test
    void restrictsReadsAndUpdatesToAuthenticatedRecipient() {
        authenticate();
        when(repository.countByRecipientIdAndReadFalse(5L)).thenReturn(3L);
        assertEquals(3L, service.unreadCount());
        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ResponseStatusException.class, () -> service.markRead(8L)).getStatusCode());
        verify(repository).markRead(5L, 8L);
        service.markAllRead();
        verify(repository).markAllRead(5L);
        verifyNoInteractions(events);
    }
}
