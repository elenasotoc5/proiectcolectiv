package ubb.inothershoes.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.Conversation;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

  Optional<Conversation> findBySwapRequest_Id(Long swapRequestId);

  @Modifying
  @Query(
      value =
          "INSERT INTO conversations (swap_request_id) VALUES (:swapRequestId)"
              + " ON CONFLICT (swap_request_id) DO NOTHING",
      nativeQuery = true)
  void insertIfMissing(@Param("swapRequestId") Long swapRequestId);
}
