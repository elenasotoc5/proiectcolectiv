package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

/** The message thread between the two participants of one swap request. */
@Entity
@Table(name = "conversations")
public class Conversation {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "swap_request_id", nullable = false, unique = true)
  private SwapRequest swapRequest;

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

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }
}
