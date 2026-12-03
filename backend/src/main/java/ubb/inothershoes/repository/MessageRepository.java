package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.Message;

public interface MessageRepository extends JpaRepository<Message, Long> {

  List<Message> findByConversation_IdOrderByCreatedAtAscIdAsc(Long conversationId);

  List<Message> findByConversation_IdAndIdGreaterThanOrderByCreatedAtAscIdAsc(
      Long conversationId, Long afterId);
}
