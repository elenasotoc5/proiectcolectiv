
package ubb.inothershoes.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import ubb.inothershoes.api.ReviewsApi;
import ubb.inothershoes.model.CreateReviewRequest;
import ubb.inothershoes.model.ReviewResponse;
import ubb.inothershoes.model.ReviewSummaryResponse;
import ubb.inothershoes.service.ReviewService;

@RestController
public class ReviewController implements ReviewsApi {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @Override
    public ResponseEntity<ReviewResponse> createReview(Long swapRequestId,CreateReviewRequest createReviewRequest) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reviewService.createReview(swapRequestId, createReviewRequest));
    }

    @Override
    public ResponseEntity<ReviewSummaryResponse> getUserReviews(Long userId) {
        return ResponseEntity.ok(reviewService.getUserReviews(userId));
    }
}
