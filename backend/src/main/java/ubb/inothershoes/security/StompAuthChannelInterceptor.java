package ubb.inothershoes.security;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.service.MessageService;

/**
 * Authenticates STOMP connections with the same JWT as the REST API (the {@code Authorization:
 * Bearer} header of the CONNECT frame) and lets users subscribe only to conversations they take
 * part in. Throwing here makes Spring answer with an ERROR frame and close the connection.
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

  private static final Pattern CONVERSATION_TOPIC =
      Pattern.compile("^/topic/conversations/(\\d+)$");

  private final JwtService jwtService;
  private final UserRepository userRepository;
  private final MessageService messageService;

  public StompAuthChannelInterceptor(
      JwtService jwtService, UserRepository userRepository, MessageService messageService) {
    this.jwtService = jwtService;
    this.userRepository = userRepository;
    this.messageService = messageService;
  }

  @Override
  public Message<?> preSend(Message<?> message, MessageChannel channel) {
    StompHeaderAccessor accessor =
        MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
    if (accessor == null || accessor.getCommand() == null) {
      return message;
    }

    switch (accessor.getCommand()) {
      case CONNECT -> accessor.setUser(authenticate(accessor));
      case SUBSCRIBE -> authorizeSubscription(accessor);
      case SEND ->
          throw new AccessDeniedException("Send messages through the REST API, not the WebSocket");
      default -> {}
    }
    return message;
  }

  private UsernamePasswordAuthenticationToken authenticate(StompHeaderAccessor accessor) {
    String header = accessor.getFirstNativeHeader("Authorization");
    if (!StringUtils.hasText(header) || !header.startsWith("Bearer ")) {
      throw new AccessDeniedException("Authentication required");
    }
    String token = header.substring(7);
    if (!jwtService.validateToken(token)) {
      throw new AccessDeniedException("Invalid or expired token");
    }
    UserPrincipal principal =
        userRepository
            .findByEmail(jwtService.extractEmail(token))
            .map(UserPrincipal::create)
            .orElseThrow(() -> new AccessDeniedException("User not found"));
    return new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
  }

  private void authorizeSubscription(StompHeaderAccessor accessor) {
    if (!(accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth)
        || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
      throw new AccessDeniedException("Authentication required");
    }
    String destination = accessor.getDestination();
    Matcher matcher = CONVERSATION_TOPIC.matcher(destination == null ? "" : destination);
    if (!matcher.matches()) {
      throw new AccessDeniedException("Unknown destination");
    }
    Long conversationId = Long.valueOf(matcher.group(1));
    if (!messageService.isParticipant(conversationId, principal.getId())) {
      throw new AccessDeniedException("Not a participant of this conversation");
    }
  }
}
