package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.Message;

public interface MessageRepository extends JpaRepository<Message, Long> {

  List<Message> findByConversation_IdOrderByCreatedAtAscIdAsc(Long conversationId);

  List<Message> findByConversation_IdAndIdGreaterThanOrderByCreatedAtAscIdAsc(
      Long conversationId, Long afterId);

  @Query(value = """
      SELECT latest.*
      FROM conversations c
      CROSS JOIN LATERAL (
          SELECT m.* FROM messages m
          WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT 1
      ) latest
      WHERE c.first_user_id = :userId OR c.second_user_id = :userId
      """, nativeQuery = true)
  List<Message> findLatestForParticipant(@Param("userId") Long userId);
}
