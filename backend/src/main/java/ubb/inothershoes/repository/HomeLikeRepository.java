package ubb.inothershoes.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.HomeLike;

public interface HomeLikeRepository extends JpaRepository<HomeLike, Long> {
    List<HomeLike> findByUser_IdOrderByIdDesc(Long userId);
    Optional<HomeLike> findByUser_IdAndHome_Id(Long userId, Long homeId);

    List<HomeLike> findByUser_IdAndHome_Owner_IdAndHome_ArchivedFalseOrderById(Long userId, Long ownerId);

    @Modifying
    @Query(value = """
        INSERT INTO mutual_home_matches (first_like_id, second_like_id)
        VALUES (LEAST(:likeId, :otherLikeId), GREATEST(:likeId, :otherLikeId))
        ON CONFLICT DO NOTHING
        """, nativeQuery = true)
    int insertMutualMatch(@Param("likeId") Long likeId, @Param("otherLikeId") Long otherLikeId);

    @Query(value = """
        SELECT DISTINCT CASE WHEN first_like.user_id = :userId THEN first_home.id ELSE second_home.id END
        FROM mutual_home_matches match
        JOIN home_likes first_like ON first_like.id = match.first_like_id
        JOIN home_likes second_like ON second_like.id = match.second_like_id
        JOIN homes first_home ON first_home.id = first_like.home_id
        JOIN homes second_home ON second_home.id = second_like.home_id
        WHERE (first_like.user_id = :userId OR second_like.user_id = :userId)
          AND NOT first_home.archived AND NOT second_home.archived
        ORDER BY 1 DESC
        """, nativeQuery = true)
    List<Long> findMutualMatchHomeIds(@Param("userId") Long userId);
}
