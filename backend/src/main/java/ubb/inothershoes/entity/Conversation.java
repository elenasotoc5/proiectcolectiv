package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "conversations")
public class Conversation {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "first_user_id", nullable = false)
  private User firstUser;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "second_user_id", nullable = false)
  private User secondUser;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt = OffsetDateTime.now();

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public User getFirstUser() {
    return firstUser;
  }

  public void setFirstUser(User firstUser) {
    this.firstUser = firstUser;
  }

  public User getSecondUser() {
    return secondUser;
  }

  public void setSecondUser(User secondUser) {
    this.secondUser = secondUser;
  }

  public boolean hasParticipant(Long userId) {
    return firstUser.getId().equals(userId) || secondUser.getId().equals(userId);
  }

  public User otherParticipant(Long userId) {
    return firstUser.getId().equals(userId) ? secondUser : firstUser;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }
}
