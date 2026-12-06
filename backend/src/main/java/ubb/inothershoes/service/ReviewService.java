
package ubb.inothershoes.service;

import java.time.LocalDate;
import java.util.List;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import ubb.inothershoes.entity.Review;
import ubb.inothershoes.entity.SwapRequest;
import ubb.inothershoes.entity.SwapRequestStatus;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.model.CreateReviewRequest;
import ubb.inothershoes.model.ReviewResponse;
import ubb.inothershoes.model.ReviewSummaryResponse;
import ubb.inothershoes.repository.ReviewRepository;
import ubb.inothershoes.repository.SwapRequestRepository;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final SwapRequestRepository swapRequestRepository;
    private final UserRepository userRepository;

    public ReviewService(
            ReviewRepository reviewRepository,
            SwapRequestRepository swapRequestRepository,
            UserRepository userRepository) {
        this.reviewRepository = reviewRepository;
        this.swapRequestRepository = swapRequestRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public ReviewResponse createReview(Long swapRequestId, CreateReviewRequest request) {
        Long reviewerId = authenticatedUserId();

        SwapRequest swapRequest = swapRequestRepository.findById(swapRequestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Swap request not found"));

        User requester = swapRequest.getRequesterHome().getOwner();
        User target = swapRequest.getTargetHome().getOwner();

        User reviewer;
        User reviewedUser;

        if (requester.getId().equals(reviewerId)) {
            reviewer = requester;
            reviewedUser = target;
        } else if (target.getId().equals(reviewerId)) {
            reviewer = target;
            reviewedUser = requester;
        } else {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only swap participants can leave reviews");
        }

        if (swapRequest.getStatus() != SwapRequestStatus.ACCEPTED
                || !swapRequest.getEndDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Reviews can only be submitted after a completed swap");
        }

        if (reviewRepository.existsBySwapRequest_IdAndReviewer_Id(
                swapRequestId, reviewerId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already reviewed this swap");
        }

        Integer rating = request.getRating();
        String comment = request.getComment().orElse(null);

        if (rating == null || rating < 1 || rating > 5) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5");
        }

        if (comment != null && comment.length() > 1000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Comment cannot exceed 1000 characters");
        }

        Review review = new Review();
        review.setSwapRequest(swapRequest);
        review.setReviewer(reviewer);
        review.setReviewedUser(reviewedUser);
        review.setRating(rating);
        review.setComment(comment);

        try {
            Review savedReview = reviewRepository.saveAndFlush(review);
            return toResponse(savedReview);
        } catch (DataIntegrityViolationException exception) {
            if (isDuplicateReviewConstraint(exception)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "You have already reviewed this swap",
                        exception);
            }

            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public ReviewSummaryResponse getUserReviews(Long userId) {
        userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"));

        List<Review> reviews =
                reviewRepository.findByReviewedUser_IdOrderByCreatedAtDesc(userId);

        double averageRating = reviews.stream()
                .mapToInt(Review::getRating)
                .average()
                .orElse(0.0);

        List<ReviewResponse> reviewResponses = reviews.stream()
                .map(this::toResponse)
                .toList();

        return new ReviewSummaryResponse()
                .userId(userId)
                .averageRating(averageRating)
                .reviewCount((long) reviews.size())
                .reviews(reviewResponses);
    }

    private boolean isDuplicateReviewConstraint(Throwable exception) {
        Throwable cause = exception;

        while (cause != null) {
            if (cause instanceof ConstraintViolationException constraintException) {
                return "uq_reviews_swap_request_reviewer"
                        .equals(constraintException.getConstraintName());
            }

            cause = cause.getCause();
        }

        return false;
    }

    private Long authenticatedUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        if (auth == null
                || !(auth.getPrincipal() instanceof UserPrincipal principal)
                || principal.getId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        return principal.getId();
    }

    private ReviewResponse toResponse(Review review) {
        User reviewer = review.getReviewer();

        String reviewerName = (
                (reviewer.getFirstName() == null ? "" : reviewer.getFirstName())
                + " "
                + (reviewer.getLastName() == null ? "" : reviewer.getLastName())
        ).trim();

        return new ReviewResponse()
                .id(review.getId())
                .swapRequestId(review.getSwapRequest().getId())
                .reviewerId(reviewer.getId())
                .reviewerName(reviewerName)
                .rating(review.getRating())
                .comment(review.getComment())
                .createdAt(review.getCreatedAt());
    }
}
