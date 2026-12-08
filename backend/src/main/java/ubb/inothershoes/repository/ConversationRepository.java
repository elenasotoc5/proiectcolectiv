package ubb.inothershoes.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.Conversation;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

  Optional<Conversation> findByFirstUser_IdAndSecondUser_Id(Long firstUserId, Long secondUserId);

  @EntityGraph(attributePaths = {"firstUser", "secondUser"})
  @Query("SELECT c FROM Conversation c WHERE c.firstUser.id = :userId OR c.secondUser.id = :userId")
  List<Conversation> findForParticipant(@Param("userId") Long userId);

  @Modifying
  @Query(
      value =
          """
          INSERT INTO conversations (first_user_id, second_user_id)
          VALUES (LEAST(:userId, :otherUserId), GREATEST(:userId, :otherUserId))
          ON CONFLICT (first_user_id, second_user_id) DO NOTHING
          """,
      nativeQuery = true)
  void insertIfMissing(@Param("userId") Long userId, @Param("otherUserId") Long otherUserId);
}
