package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "notifications")
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipient_id", nullable = false)
    private Long recipientId;

    @Enumerated(EnumType.STRING)
    private NotificationType type;

    @Column(name = "event_key")
    private String eventKey;

    @Column(name = "target_id")
    private Long targetId;

    private String subject;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @Column(name = "is_read")
    private boolean read;

    public Long getId() {
        return id;
    }

    public NotificationType getType() {
        return type;
    }

    public Long getTargetId() {
        return targetId;
    }

    public String getSubject() {
        return subject;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public boolean isRead() {
        return read;
    }
}
