package ubb.inothershoes.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.Conversation;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

  Optional<Conversation> findBySwapRequest_Id(Long swapRequestId);
}
