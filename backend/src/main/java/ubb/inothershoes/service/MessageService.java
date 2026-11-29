package ubb.inothershoes.service;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;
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

/** Messages between the two participants of a swap request. */
@Service
public class MessageService {

  /** Statuses whose conversation can still be read but no longer receives new messages. */
  static final Set<SwapRequestStatus> READ_ONLY_STATUSES =
      EnumSet.of(SwapRequestStatus.REJECTED, SwapRequestStatus.CANCELLED);

  private final SwapRequestRepository swapRequestRepository;
  private final ConversationRepository conversationRepository;
  private final MessageRepository messageRepository;
  private final UserRepository userRepository;
  private final ApplicationEventPublisher eventPublisher;

  public MessageService(
      SwapRequestRepository swapRequestRepository,
      ConversationRepository conversationRepository,
      MessageRepository messageRepository,
      UserRepository userRepository,
      ApplicationEventPublisher eventPublisher) {
    this.swapRequestRepository = swapRequestRepository;
    this.conversationRepository = conversationRepository;
    this.messageRepository = messageRepository;
    this.userRepository = userRepository;
    this.eventPublisher = eventPublisher;
  }

  @Transactional
  public ConversationResponse getConversation(Long swapRequestId) {
    SwapRequest swapRequest = findParticipantSwapRequest(swapRequestId, authenticatedUserId());
    return toResponse(findOrCreateConversation(swapRequest), swapRequest);
  }

  @Transactional
  public List<MessageResponse> getMessages(Long swapRequestId, Long afterId) {
    SwapRequest swapRequest = findParticipantSwapRequest(swapRequestId, authenticatedUserId());
    Conversation conversation = findOrCreateConversation(swapRequest);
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
    SwapRequest swapRequest = findParticipantSwapRequest(swapRequestId, userId);
    if (READ_ONLY_STATUSES.contains(swapRequest.getStatus())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "This conversation is read-only because the swap request is closed");
    }

    Message message = new Message();
    try {
      message.setContent(request.getContent());
    } catch (IllegalArgumentException e) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
    }
    message.setConversation(findOrCreateConversation(swapRequest));
    message.setSender(
        userRepository
            .findById(userId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found")));

    MessageResponse response = toResponse(messageRepository.save(message));
    eventPublisher.publishEvent(new MessageSentEvent(response));
    return response;
  }

  /** Whether the user takes part in the conversation; used to authorize WebSocket subscriptions. */
  @Transactional(readOnly = true)
  public boolean isParticipant(Long conversationId, Long userId) {
    return conversationRepository
        .findById(conversationId)
        .map(c -> participantIds(c.getSwapRequest()).contains(userId))
        .orElse(false);
  }

  /** Returns 404 for non-participants too, so the request's existence is not revealed. */
  private SwapRequest findParticipantSwapRequest(Long swapRequestId, Long userId) {
    return swapRequestRepository
        .findById(swapRequestId)
        .filter(r -> participantIds(r).contains(userId))
        .orElseThrow(
            () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Swap request not found"));
  }

  private static Set<Long> participantIds(SwapRequest swapRequest) {
    return Stream.of(swapRequest.getRequesterHome(), swapRequest.getTargetHome())
        .map(home -> home.getOwner().getId())
        .collect(Collectors.toSet());
  }

  /**
   * Conversations are created with their swap request and backfilled by V17, so the fallback only
   * guards against data written outside the service.
   */
  private Conversation findOrCreateConversation(SwapRequest swapRequest) {
    return conversationRepository
        .findBySwapRequest_Id(swapRequest.getId())
        .orElseGet(() -> {
          Conversation conversation = new Conversation();
          conversation.setSwapRequest(swapRequest);
          return conversationRepository.save(conversation);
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

  private ConversationResponse toResponse(Conversation conversation, SwapRequest swapRequest) {
    return new ConversationResponse()
        .id(conversation.getId())
        .swapRequestId(swapRequest.getId())
        .readOnly(READ_ONLY_STATUSES.contains(swapRequest.getStatus()))
        .createdAt(conversation.getCreatedAt());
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
