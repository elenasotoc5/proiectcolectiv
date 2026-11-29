package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.Message;

public interface MessageRepository extends JpaRepository<Message, Long> {

  /** Chronological history; the id breaks ties between messages sent in the same instant. */
  List<Message> findByConversation_IdOrderByCreatedAtAscIdAsc(Long conversationId);

  /** Messages sent after the given one, for clients recovering what they missed. */
  List<Message> findByConversation_IdAndIdGreaterThanOrderByCreatedAtAscIdAsc(
      Long conversationId, Long afterId);
}
