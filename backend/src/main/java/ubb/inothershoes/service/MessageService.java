package ubb.inothershoes.service;

import java.time.Instant;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Conversation;
import ubb.inothershoes.entity.Message;
import ubb.inothershoes.entity.NotificationType;
import ubb.inothershoes.entity.SwapRequest;
import ubb.inothershoes.entity.SwapRequestStatus;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.model.ConversationResponse;
import ubb.inothershoes.model.MessageResponse;
import ubb.inothershoes.model.SendMessageRequest;
import ubb.inothershoes.repository.ConversationRepository;
import ubb.inothershoes.repository.MessageRepository;
import ubb.inothershoes.repository.SwapRequestRepository;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
public class MessageService {

  static final Set<SwapRequestStatus> READ_ONLY_STATUSES =
      EnumSet.of(SwapRequestStatus.REJECTED, SwapRequestStatus.CANCELLED);

  private final SwapRequestRepository swapRequestRepository;
  private final ConversationRepository conversationRepository;
  private final MessageRepository messageRepository;
  private final UserRepository userRepository;
  private final ApplicationEventPublisher eventPublisher;
  private final NotificationService notifications;

  public MessageService(
      SwapRequestRepository swapRequestRepository,
      ConversationRepository conversationRepository,
      MessageRepository messageRepository,
      UserRepository userRepository,
      ApplicationEventPublisher eventPublisher,
      NotificationService notifications) {
    this.notifications = notifications;
    this.swapRequestRepository = swapRequestRepository;
    this.conversationRepository = conversationRepository;
    this.messageRepository = messageRepository;
    this.userRepository = userRepository;
    this.eventPublisher = eventPublisher;
  }

  @Transactional
  public ConversationResponse getConversation(Long swapRequestId) {
    Long userId = authenticatedUserId();
    SwapRequest swapRequest =
        requireParticipant(swapRequestRepository.findById(swapRequestId), userId);
    return toResponse(findOrCreateConversation(swapRequest), userId)
        .swapRequestId(swapRequestId)
        .readOnly(READ_ONLY_STATUSES.contains(swapRequest.getStatus()));
  }

  @Transactional
  public ConversationResponse openConversation(Long otherUserId) {
    Long userId = authenticatedUserId();
    if (userId.equals(otherUserId)) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot message yourself");
    }
    if (!userRepository.existsById(otherUserId)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
    }
    return toResponse(findOrCreateConversation(userId, otherUserId), userId);
  }

  @Transactional(readOnly = true)
  public List<ConversationResponse> listConversations() {
    Long userId = authenticatedUserId();
    List<Conversation> conversations = conversationRepository.findForParticipant(userId);
    Map<Long, Message> latestMessages = messageRepository.findLatestForParticipant(userId).stream()
        .collect(Collectors.toMap(message -> message.getConversation().getId(), Function.identity()));

    return conversations.stream()
        .map(conversation -> {
          Message latest = latestMessages.get(conversation.getId());
          return toResponse(conversation, userId).latestMessage(latest == null ? null : toResponse(latest));
        })
        .sorted(Comparator.comparing(MessageService::lastActivity).reversed()
            .thenComparing(ConversationResponse::getId, Comparator.reverseOrder()))
        .toList();
  }

  @Transactional(readOnly = true)
  public ConversationResponse getDirectConversation(Long conversationId) {
    Long userId = authenticatedUserId();
    return toResponse(requireConversation(conversationId, userId), userId);
  }

  @Transactional(readOnly = true)
  public List<MessageResponse> getDirectMessages(Long conversationId, Long afterId) {
    return getHistory(requireConversation(conversationId, authenticatedUserId()), afterId);
  }

  @Transactional
  public MessageResponse sendDirectMessage(Long conversationId, SendMessageRequest request) {
    Long userId = authenticatedUserId();
    Conversation conversation = requireConversation(conversationId, userId);
    return saveMessage(newMessage(request), conversation, userId);
  }

  @Transactional
  public List<MessageResponse> getMessages(Long swapRequestId, Long afterId) {
    SwapRequest swapRequest =
        requireParticipant(swapRequestRepository.findById(swapRequestId), authenticatedUserId());
    return getHistory(findOrCreateConversation(swapRequest), afterId);
  }

  private List<MessageResponse> getHistory(Conversation conversation, Long afterId) {
    List<Message> messages =
        afterId == null
            ? messageRepository.findByConversation_IdOrderByCreatedAtAscIdAsc(conversation.getId())
            : messageRepository.findByConversation_IdAndIdGreaterThanOrderByCreatedAtAscIdAsc(
                conversation.getId(), afterId);
    return messages.stream().map(this::toResponse).toList();
  }

  @Transactional
  public MessageResponse sendMessage(Long swapRequestId, SendMessageRequest request) {
    Long userId = authenticatedUserId();
    // Locked so the request cannot be closed between this status check and the commit.
    SwapRequest swapRequest =
        requireParticipant(swapRequestRepository.findByIdForUpdate(swapRequestId), userId);
    if (READ_ONLY_STATUSES.contains(swapRequest.getStatus())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "This conversation is read-only because the swap request is closed");
    }

    return saveMessage(newMessage(request), findOrCreateConversation(swapRequest), userId);
  }

  private Message newMessage(SendMessageRequest request) {
    Message message = new Message();
    try {
      message.setContent(request.getContent());
    } catch (IllegalArgumentException e) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
    }
    return message;
  }

  private MessageResponse saveMessage(Message message, Conversation conversation, Long userId) {
    message.setConversation(conversation);
    message.setSender(
        userRepository
            .findById(userId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found")));

    MessageResponse response = toResponse(messageRepository.save(message));
    notifications.create(conversation.otherParticipant(userId).getId(), NotificationType.MESSAGE_RECEIVED,
        String.valueOf(response.getId()), conversation.getId(), response.getSenderName());
    eventPublisher.publishEvent(new MessageSentEvent(response));
    return response;
  }

  @Transactional(readOnly = true)
  public boolean isParticipant(Long conversationId, Long userId) {
    return conversationRepository
        .findById(conversationId)
        .map(c -> c.hasParticipant(userId))
        .orElse(false);
  }

  private Conversation requireConversation(Long conversationId, Long userId) {
    return conversationRepository.findById(conversationId)
        .filter(conversation -> conversation.hasParticipant(userId))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
  }

  /** Returns 404 for non-participants too, so the request's existence is not revealed. */
  private SwapRequest requireParticipant(Optional<SwapRequest> swapRequest, Long userId) {
    return swapRequest
        .filter(r -> participantIds(r).contains(userId))
        .orElseThrow(
            () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Swap request not found"));
  }

  private static Set<Long> participantIds(SwapRequest swapRequest) {
    return Stream.of(swapRequest.getRequesterHome(), swapRequest.getTargetHome())
        .map(home -> home.getOwner().getId())
        .collect(Collectors.toSet());
  }

  private Conversation findOrCreateConversation(SwapRequest swapRequest) {
    return findOrCreateConversation(
        swapRequest.getRequesterHome().getOwner().getId(),
        swapRequest.getTargetHome().getOwner().getId());
  }

  private Conversation findOrCreateConversation(Long userId, Long otherUserId) {
    long firstUserId = Math.min(userId, otherUserId);
    long secondUserId = Math.max(userId, otherUserId);
    return conversationRepository
        .findByFirstUser_IdAndSecondUser_Id(firstUserId, secondUserId)
        .orElseGet(
            () -> {
              conversationRepository.insertIfMissing(firstUserId, secondUserId);
              return conversationRepository.findByFirstUser_IdAndSecondUser_Id(firstUserId, secondUserId)
                  .orElseThrow();
            });
  }

  private Long authenticatedUserId() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null
        || !(auth.getPrincipal() instanceof UserPrincipal principal)
        || principal.getId() == null) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
    }
    return principal.getId();
  }

  private ConversationResponse toResponse(Conversation conversation, Long userId) {
    User other = conversation.otherParticipant(userId);
    return new ConversationResponse()
        .id(conversation.getId())
        .otherUserId(other.getId())
        .otherUserName(displayName(other))
        .otherUserAvatarUrl(other.getAvatarUrl())
        .readOnly(false)
        .createdAt(conversation.getCreatedAt());
  }

  private static Instant lastActivity(ConversationResponse conversation) {
    MessageResponse message = conversation.getLatestMessage();
    return (message == null ? conversation.getCreatedAt() : message.getCreatedAt()).toInstant();
  }

  private MessageResponse toResponse(Message message) {
    User sender = message.getSender();
    return new MessageResponse()
        .id(message.getId())
        .conversationId(message.getConversation().getId())
        .senderId(sender.getId())
        .senderName(displayName(sender))
        .content(message.getContent())
        .createdAt(message.getCreatedAt());
  }

  private static String displayName(User user) {
    return Stream.of(user.getFirstName(), user.getLastName())
        .filter(part -> part != null && !part.isBlank())
        .collect(Collectors.joining(" "));
  }
}
