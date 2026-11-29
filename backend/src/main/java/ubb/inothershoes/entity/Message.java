package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "messages")
public class Message {

  /** Maximum message length, matching the {@code messages.content} column. */
  public static final int MAX_CONTENT_LENGTH = 2000;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "conversation_id", nullable = false)
  private Conversation conversation;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sender_id", nullable = false)
  private User sender;

  @Column(nullable = false, length = MAX_CONTENT_LENGTH)
  private String content;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt = OffsetDateTime.now();

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public Conversation getConversation() {
    return conversation;
  }

  public void setConversation(Conversation conversation) {
    this.conversation = conversation;
  }

  public User getSender() {
    return sender;
  }

  public void setSender(User sender) {
    this.sender = sender;
  }

  public String getContent() {
    return content;
  }

  /**
   * Sets the message text, trimmed.
   *
   * @throws IllegalArgumentException if the text is empty after trimming or longer than {@link
   *     #MAX_CONTENT_LENGTH}
   */
  public void setContent(String content) {
    String trimmed = content == null ? "" : content.strip();
    if (trimmed.isEmpty()) {
      throw new IllegalArgumentException("Message content cannot be empty");
    }
    if (trimmed.length() > MAX_CONTENT_LENGTH) {
      throw new IllegalArgumentException(
          "Message content cannot exceed " + MAX_CONTENT_LENGTH + " characters");
    }
    this.content = trimmed;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }
}
