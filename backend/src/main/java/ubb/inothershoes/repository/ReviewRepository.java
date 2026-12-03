package ubb.inothershoes.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.Review;

public interface ReviewRepository extends JpaRepository<Review, Long> {

  boolean existsBySwapRequest_IdAndReviewer_Id(Long swapRequestId, Long reviewerId);

  List<Review> findBySwapRequest_Id(Long swapRequestId);

  List<Review> findByReviewedUser_IdOrderByCreatedAtDesc(Long reviewedUserId);
}
