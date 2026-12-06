
package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import ubb.inothershoes.entity.Home;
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

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    @Mock
    private ReviewRepository reviewRepository;

    @Mock
    private SwapRequestRepository swapRequestRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private ReviewService service;

    private User me;
    private User other;
    private Home myHome;
    private Home otherHome;
    private SwapRequest completedSwap;

    @BeforeEach
    void setUp() {
        me = user(1L, "John", "Doe");
        other = user(2L, "Jane", "Smith");

        myHome = home(100L, me);
        otherHome = home(200L, other);

        completedSwap = swapRequest(10L, myHome, otherHome);

        authenticateAs(1L);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void requesterCanCreateReviewForTargetUserAfterSwapCompletion() {
        stubCompletedSwap();

        when(reviewRepository.saveAndFlush(any(Review.class)))
                .thenAnswer(invocation -> {
                    Review review = invocation.getArgument(0);
                    review.setId(50L);
                    return review;
                });

        ReviewResponse response =
                service.createReview(10L, request(5, "Great experience!"));

        assertEquals(50L, response.getId());
        assertEquals(10L, response.getSwapRequestId());
        assertEquals(1L, response.getReviewerId());
        assertEquals("John Doe", response.getReviewerName());
        assertEquals(5, response.getRating());

        verify(reviewRepository).saveAndFlush(any(Review.class));
    }

    @Test
    void targetUserCanCreateReviewForRequester() {
        authenticateAs(2L);
        stubCompletedSwap();

        when(reviewRepository.saveAndFlush(any(Review.class)))
                .thenAnswer(invocation -> {
                    Review review = invocation.getArgument(0);
                    review.setId(51L);
                    return review;
                });

        ReviewResponse response =
                service.createReview(10L, request(4, "Very nice stay"));

        assertEquals(2L, response.getReviewerId());
        assertEquals("Jane Smith", response.getReviewerName());
        assertEquals(4, response.getRating());

        verify(reviewRepository).saveAndFlush(any(Review.class));
    }

    @Test
    void nonParticipantCannotCreateReview() {
        authenticateAs(3L);
        stubCompletedSwap();

        assertStatus(
                HttpStatus.FORBIDDEN,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsUnknownSwapRequest() {
        when(swapRequestRepository.findById(10L))
                .thenReturn(Optional.empty());

        assertStatus(
                HttpStatus.NOT_FOUND,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsReviewForPendingSwap() {
        completedSwap.setStatus(SwapRequestStatus.PENDING);
        stubCompletedSwap();

        assertStatus(
                HttpStatus.CONFLICT,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsReviewForAcceptedSwapAfterEndDate() {
        completedSwap.setStatus(SwapRequestStatus.ACCEPTED);
        stubCompletedSwap();

        assertStatus(
                HttpStatus.CONFLICT,
                () -> service.createReview(10L, request(5, "Good")));
        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsReviewForAcceptedSwapBeforeEndDate() {
        completedSwap.setStatus(SwapRequestStatus.ACCEPTED);
        completedSwap.setEndDate(LocalDate.now().plusDays(1));
        stubCompletedSwap();

        assertStatus(
                HttpStatus.CONFLICT,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsDuplicateReview() {
        stubCompletedSwap();

        when(reviewRepository.existsBySwapRequest_IdAndReviewer_Id(10L, 1L))
                .thenReturn(true);

        assertStatus(
                HttpStatus.CONFLICT,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void returnsConflictWhenConcurrentReviewViolatesUniqueConstraint() {
        stubCompletedSwap();

        // The initial duplicate check finds no review.
        when(reviewRepository.existsBySwapRequest_IdAndReviewer_Id(10L, 1L))
                .thenReturn(false);

        // The database rejects the insert because another request
        // has already inserted a review for this swap and reviewer.
        ConstraintViolationException constraintException =
                new ConstraintViolationException(
                        "Duplicate review",
                        new SQLException("Unique constraint violation"),
                        "uq_reviews_swap_request_reviewer");

        when(reviewRepository.saveAndFlush(any(Review.class)))
                .thenThrow(new DataIntegrityViolationException(
                        "Duplicate review",
                        constraintException));

        assertStatus(
                HttpStatus.CONFLICT,
                () -> service.createReview(10L, request(5, "Good")));

        verify(reviewRepository).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsRatingBelowMinimum() {
        stubCompletedSwap();

        assertStatus(
                HttpStatus.BAD_REQUEST,
                () -> service.createReview(10L, request(0, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsRatingAboveMaximum() {
        stubCompletedSwap();

        assertStatus(
                HttpStatus.BAD_REQUEST,
                () -> service.createReview(10L, request(6, "Good")));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void rejectsCommentLongerThan1000Characters() {
        stubCompletedSwap();

        String longComment = "a".repeat(1001);

        assertStatus(
                HttpStatus.BAD_REQUEST,
                () -> service.createReview(10L, request(5, longComment)));

        verify(reviewRepository, never()).saveAndFlush(any(Review.class));
    }

    @Test
    void allowsReviewWithoutComment() {
        stubCompletedSwap();

        when(reviewRepository.saveAndFlush(any(Review.class)))
                .thenAnswer(invocation -> {
                    Review review = invocation.getArgument(0);
                    review.setId(52L);
                    return review;
                });

        ReviewResponse response =
                service.createReview(10L, request(5, null));

        assertEquals(5, response.getRating());
        assertNull(response.getComment().orElse(null));

        verify(reviewRepository).saveAndFlush(any(Review.class));
    }

    @Test
    void calculatesAverageRatingAndReviewCount() {
        when(userRepository.findById(2L))
                .thenReturn(Optional.of(other));

        Review first = review(1L, me, other, 5, "Excellent");
        Review second = review(
                2L,
                user(3L, "Alice", "Brown"),
                other,
                3,
                "Good");

        when(reviewRepository.findByReviewedUser_IdOrderByCreatedAtDesc(2L))
                .thenReturn(List.of(first, second));

        ReviewSummaryResponse response = service.getUserReviews(2L);

        assertEquals(2L, response.getUserId());
        assertEquals(4.0, response.getAverageRating(), 0.001);
        assertEquals(2L, response.getReviewCount());
        assertEquals(2, response.getReviews().size());
    }

    @Test
    void returnsZeroAverageWhenUserHasNoReviews() {
        when(userRepository.findById(2L))
                .thenReturn(Optional.of(other));

        when(reviewRepository.findByReviewedUser_IdOrderByCreatedAtDesc(2L))
                .thenReturn(List.of());

        ReviewSummaryResponse response = service.getUserReviews(2L);

        assertEquals(0.0, response.getAverageRating());
        assertEquals(0L, response.getReviewCount());
        assertTrue(response.getReviews().isEmpty());
    }

    @Test
    void returnsNotFoundForUnknownUserProfile() {
        when(userRepository.findById(99L))
                .thenReturn(Optional.empty());

        assertStatus(
                HttpStatus.NOT_FOUND,
                () -> service.getUserReviews(99L));
    }

    private void stubCompletedSwap() {
        when(swapRequestRepository.findById(10L))
                .thenReturn(Optional.of(completedSwap));
    }

    private void authenticateAs(Long userId) {
        User currentUser = userId.equals(1L)
                ? me
                : userId.equals(2L)
                    ? other
                    : user(userId, "Test", "User");

        UserPrincipal principal = UserPrincipal.create(currentUser);

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        principal.getAuthorities()));
    }

    private void assertStatus(HttpStatus expected, Runnable action) {
        ResponseStatusException exception =
                assertThrows(ResponseStatusException.class, action::run);

        assertEquals(expected.value(), exception.getStatusCode().value());
    }

    private CreateReviewRequest request(Integer rating, String comment) {
        return new CreateReviewRequest()
                .rating(rating)
                .comment(comment);
    }

    private Review review(
            Long id,
            User reviewer,
            User reviewedUser,
            Integer rating,
            String comment) {

        Review review = new Review();
        review.setId(id);
        review.setSwapRequest(completedSwap);
        review.setReviewer(reviewer);
        review.setReviewedUser(reviewedUser);
        review.setRating(rating);
        review.setComment(comment);

        return review;
    }

    private SwapRequest swapRequest(Long id, Home from, Home to) {
        SwapRequest request = new SwapRequest();
        request.setId(id);
        request.setRequesterHome(from);
        request.setTargetHome(to);
        request.setStartDate(LocalDate.now().minusDays(14));
        request.setEndDate(LocalDate.now().minusDays(8));
        request.setStatus(SwapRequestStatus.COMPLETED);

        return request;
    }

    private static User user(Long id, String firstName, String lastName) {
        User user = new User();
        user.setId(id);
        user.setEmail("user" + id + "@example.com");
        user.setFirstName(firstName);
        user.setLastName(lastName);

        return user;
    }

    private static Home home(Long id, User owner) {
        Home home = new Home();
        home.setId(id);
        home.setOwner(owner);

        return home;
    }
}
