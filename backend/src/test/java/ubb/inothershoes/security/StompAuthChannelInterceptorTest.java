package ubb.inothershoes.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.security.Principal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.service.MessageService;

@ExtendWith(MockitoExtension.class)
class StompAuthChannelInterceptorTest {

  @Mock private JwtService jwtService;
  @Mock private UserRepository userRepository;
  @Mock private MessageService messageService;
  @Mock private MessageChannel channel;

  @InjectMocks private StompAuthChannelInterceptor interceptor;

  @Test
  void connectWithValidTokenAuthenticatesUser() {
    User user = user();
    when(jwtService.validateToken("good")).thenReturn(true);
    when(jwtService.extractEmail("good")).thenReturn(user.getEmail());
    when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.of(user));

    Message<?> result = interceptor.preSend(connect("Bearer good"), channel);

    Principal principal = StompHeaderAccessor.wrap(result).getUser();
    UserPrincipal userPrincipal =
        (UserPrincipal) ((UsernamePasswordAuthenticationToken) principal).getPrincipal();
    assertEquals(1L, userPrincipal.getId());
  }

  @Test
  void connectWithoutTokenIsRejected() {
    assertThrows(AccessDeniedException.class, () -> interceptor.preSend(connect(null), channel));
  }

  @Test
  void connectWithInvalidTokenIsRejected() {
    when(jwtService.validateToken("bad")).thenReturn(false);

    assertThrows(
        AccessDeniedException.class, () -> interceptor.preSend(connect("Bearer bad"), channel));
  }

  @Test
  void connectForDeletedUserIsRejected() {
    when(jwtService.validateToken("good")).thenReturn(true);
    when(jwtService.extractEmail("good")).thenReturn("gone@example.com");
    when(userRepository.findByEmail("gone@example.com")).thenReturn(Optional.empty());

    assertThrows(
        AccessDeniedException.class, () -> interceptor.preSend(connect("Bearer good"), channel));
  }

  @Test
  void onlyTheRecipientCanSubscribeToTheirNotificationTopic() {
    Message<?> own = subscribe("/topic/notifications/1", authenticated());
    assertSame(own, interceptor.preSend(own, channel));
    assertThrows(AccessDeniedException.class,
        () -> interceptor.preSend(subscribe("/topic/notifications/1", null), channel));
    for (String target : new String[] {"2", "10", "*", "**", "1/other"}) {
      assertThrows(AccessDeniedException.class,
          () -> interceptor.preSend(subscribe("/topic/notifications/" + target, authenticated()), channel));
    }
    verifyNoInteractions(messageService);
  }

  @Test
  void participantCanSubscribeToConversation() {
    when(messageService.isParticipant(50L, 1L)).thenReturn(true);

    Message<?> message = subscribe("/topic/conversations/50", authenticated());

    assertSame(message, interceptor.preSend(message, channel));
  }

  @Test
  void nonParticipantCannotSubscribe() {
    when(messageService.isParticipant(50L, 1L)).thenReturn(false);

    assertThrows(
        AccessDeniedException.class,
        () -> interceptor.preSend(subscribe("/topic/conversations/50", authenticated()), channel));
  }

  @Test
  void unauthenticatedSubscriptionIsRejected() {
    assertThrows(
        AccessDeniedException.class,
        () -> interceptor.preSend(subscribe("/topic/conversations/50", null), channel));
    verifyNoInteractions(messageService);
  }

  @Test
  void subscriptionToOtherDestinationsIsRejected() {
    assertThrows(
        AccessDeniedException.class,
        () -> interceptor.preSend(subscribe("/topic/conversations", authenticated()), channel));
    assertThrows(
        AccessDeniedException.class,
        () -> interceptor.preSend(subscribe("/topic/other/50", authenticated()), channel));
    verifyNoInteractions(messageService);
  }

  @Test
  void sendFramesAreRejected() {
    StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
    accessor.setDestination("/topic/conversations/50");
    accessor.setUser(authenticated());

    assertThrows(AccessDeniedException.class, () -> interceptor.preSend(build(accessor), channel));
  }

  private static Message<?> connect(String authorization) {
    StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
    if (authorization != null) {
      accessor.addNativeHeader("Authorization", authorization);
    }
    return build(accessor);
  }

  private static Message<?> subscribe(String destination, Principal user) {
    StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
    accessor.setDestination(destination);
    accessor.setUser(user);
    return build(accessor);
  }

  private static Message<?> build(StompHeaderAccessor accessor) {
    accessor.setLeaveMutable(true);
    return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
  }

  private static UsernamePasswordAuthenticationToken authenticated() {
    UserPrincipal principal = UserPrincipal.create(user());
    return new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
  }

  private static User user() {
    User user = new User();
    user.setId(1L);
    user.setEmail("ana@example.com");
    return user;
  }
}
