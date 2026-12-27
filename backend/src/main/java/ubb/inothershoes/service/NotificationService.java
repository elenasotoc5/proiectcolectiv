package ubb.inothershoes.service;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Notification;
import ubb.inothershoes.entity.NotificationType;
import ubb.inothershoes.model.NotificationPage;
import ubb.inothershoes.model.NotificationResponse;
import ubb.inothershoes.repository.NotificationRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
@Transactional(readOnly = true)
public class NotificationService {
    private static final int PAGE_SIZE = 20;
    private final NotificationRepository repository;
    private final ApplicationEventPublisher events;

    public NotificationService(NotificationRepository repository, ApplicationEventPublisher events) {
        this.repository = repository;
        this.events = events;
    }

    @Transactional
    public void create(Long recipientId, NotificationType type, String eventKey, Long targetId, String subject) {
        if (repository.insert(recipientId, type.name(), eventKey, targetId, subject) > 0) {
            events.publishEvent(new NotificationChangedEvent(recipientId));
        }
    }

    public NotificationPage list(Long beforeId) {
        Long userId = authenticatedUserId();
        var rows = repository.findByRecipientIdAndIdLessThanOrderByIdDesc(
                userId, beforeId == null ? Long.MAX_VALUE : beforeId, PageRequest.of(0, PAGE_SIZE + 1));
        return new NotificationPage()
                .items(rows.stream().limit(PAGE_SIZE).map(this::toResponse).toList())
                .hasMore(rows.size() > PAGE_SIZE)
                .unreadCount(repository.countByRecipientIdAndReadFalse(userId));
    }

    public long unreadCount() {
        return repository.countByRecipientIdAndReadFalse(authenticatedUserId());
    }

    @Transactional
    public void markRead(Long id) {
        Long userId = authenticatedUserId();
        if (repository.markRead(userId, id) > 0) {
            events.publishEvent(new NotificationChangedEvent(userId));
        } else if (!repository.existsByRecipientIdAndId(userId, id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found");
        }
    }

    @Transactional
    public void markAllRead() {
        Long userId = authenticatedUserId();
        if (repository.markAllRead(userId) > 0) {
            events.publishEvent(new NotificationChangedEvent(userId));
        }
    }

    private NotificationResponse toResponse(Notification item) {
        return new NotificationResponse()
                .id(item.getId())
                .type(NotificationResponse.TypeEnum.valueOf(item.getType().name()))
                .subject(item.getSubject())
                .targetId(item.getTargetId())
                .createdAt(item.getCreatedAt())
                .read(item.isRead());
    }

    private Long authenticatedUserId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal) || principal.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getId();
    }
}
