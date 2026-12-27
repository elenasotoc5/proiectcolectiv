package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import ubb.inothershoes.entity.Notification;

public interface NotificationRepository extends Repository<Notification, Long> {
    @Modifying
    @Query(value = """
        INSERT INTO notifications (recipient_id, type, event_key, target_id, subject)
        VALUES (?1, ?2, ?3, ?4, ?5)
        ON CONFLICT (recipient_id, type, event_key) DO NOTHING
        """, nativeQuery = true)
    int insert(Long recipientId, String type, String eventKey, Long targetId, String subject);

    List<Notification> findByRecipientIdAndIdLessThanOrderByIdDesc(Long recipientId, Long beforeId, Pageable page);

    long countByRecipientIdAndReadFalse(Long recipientId);

    boolean existsByRecipientIdAndId(Long recipientId, Long id);

    @Modifying
    @Query("update Notification n set n.read = true where n.recipientId = ?1 and n.id = ?2 and n.read = false")
    int markRead(Long recipientId, Long id);

    @Modifying
    @Query("update Notification n set n.read = true where n.recipientId = ?1 and n.read = false")
    int markAllRead(Long recipientId);
}
