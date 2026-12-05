package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.Review;

public interface ReviewRepository extends JpaRepository<Review, Long> {

  List<Review> findByReviewedUser_IdOrderByCreatedAtDesc(Long userId);

  boolean existsBySwapRequest_IdAndReviewer_Id(Long swapRequestId, Long reviewerId);

  List<Review> findBySwapRequest_Id(Long swapRequestId);

  long countByReviewedUser_Id(Long userId);
  List<Review> findByReviewedUser_IdOrderByCreatedAtDesc(Long reviewedUserId);
}
