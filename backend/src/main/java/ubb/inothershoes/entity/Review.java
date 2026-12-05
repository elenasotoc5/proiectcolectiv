
package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "reviews", uniqueConstraints = {@UniqueConstraint(name = "uk_review_swap_reviewer", columnNames = {"swap_request_id", "reviewer_id"})})
public class Review {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "swap_request_id", nullable = false)
  private SwapRequest swapRequest;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "reviewer_id", nullable = false)
  private User reviewer;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "reviewed_user_id", nullable = false)
  private User reviewedUser;

  @Column(nullable = false)
  private Integer rating;

  @Column(columnDefinition = "TEXT")
  private String comment;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt = OffsetDateTime.now();

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public SwapRequest getSwapRequest() {
    return swapRequest;
  }

  public void setSwapRequest(SwapRequest swapRequest) {
    this.swapRequest = swapRequest;
  }

  public User getReviewer() {
    return reviewer;
  }

  public void setReviewer(User reviewer) {
    this.reviewer = reviewer;
  }

  public User getReviewedUser() {
    return reviewedUser;
  }

  public void setReviewedUser(User reviewedUser) {
    this.reviewedUser = reviewedUser;
  }

  public Integer getRating() {
    return rating;
  }

  public void setRating(Integer rating) {
    this.rating = rating;
  }

  public String getComment() {
    return comment;
  }

  public void setComment(String comment) {
    this.comment = comment;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }
}
