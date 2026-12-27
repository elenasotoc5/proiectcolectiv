package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Conversation;
import ubb.inothershoes.entity.Home;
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

@ExtendWith(MockitoExtension.class)
class MessageServiceTest {

  private static final long REQUEST_ID = 10L;
  private static final long CONVERSATION_ID = 50L;

  @Mock private SwapRequestRepository swapRequestRepository;
  @Mock private ConversationRepository conversationRepository;
  @Mock private MessageRepository messageRepository;
  @Mock private UserRepository userRepository;
  @Mock private ApplicationEventPublisher eventPublisher;
  @Mock private NotificationService notifications;

  @InjectMocks private MessageService service;

  private User me;
  private User other;
  private SwapRequest swapRequest;
  private Conversation conversation;

  @BeforeEach
  void setUp() {
    me = user(1L, "Ana", "Pop");
    other = user(2L, "Mihai", "Ionescu");
    swapRequest = swapRequest(home(100L, other), home(200L, me), SwapRequestStatus.PENDING);
    conversation = new Conversation();
    conversation.setId(CONVERSATION_ID);
    conversation.setFirstUser(me);
    conversation.setSecondUser(other);
    authenticateAs(me);
  }

  @AfterEach
  void tearDown() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void participantGetsConversation() {
    stubSwapRequest();
    stubConversation();

    ConversationResponse response = service.getConversation(REQUEST_ID);

    assertEquals(CONVERSATION_ID, response.getId());
    assertEquals(REQUEST_ID, response.getSwapRequestId());
    assertFalse(response.getReadOnly());
  }

  @ParameterizedTest
  @EnumSource(
      value = SwapRequestStatus.class,
      names = {"REJECTED", "CANCELLED"})
  void closedRequestsHaveReadOnlyConversation(SwapRequestStatus status) {
    swapRequest.setStatus(status);
    stubSwapRequest();
    stubConversation();

    assertTrue(service.getConversation(REQUEST_ID).getReadOnly());
  }

  @Test
  void acceptedRequestConversationStaysWritable() {
    swapRequest.setStatus(SwapRequestStatus.ACCEPTED);
    stubSwapRequest();
    stubConversation();

    assertFalse(service.getConversation(REQUEST_ID).getReadOnly());
  }

  @Test
  void createsMissingConversationWithoutDuplicateInsert() {
    stubSwapRequest();
    when(conversationRepository.findByFirstUser_IdAndSecondUser_Id(1L, 2L))
        .thenReturn(Optional.empty())
        .thenReturn(Optional.of(conversation));

    assertEquals(CONVERSATION_ID, service.getConversation(REQUEST_ID).getId());

    verify(conversationRepository).insertIfMissing(1L, 2L);
    verify(conversationRepository, never()).save(any());
  }

  @Test
  void requesterIsAlsoAParticipant() {
    authenticateAs(other);
    stubSwapRequest();
    stubConversation();

    assertEquals(CONVERSATION_ID, service.getConversation(REQUEST_ID).getId());
  }

  @Test
  void returnsHistoryInRepositoryOrderWithSenders() {
    stubSwapRequest();
    stubConversation();
    when(messageRepository.findByConversation_IdOrderByCreatedAtAscIdAsc(CONVERSATION_ID))
        .thenReturn(List.of(message(1L, other, "Hello"), message(2L, me, "Hi!")));

    List<MessageResponse> history = service.getMessages(REQUEST_ID, null);

    assertEquals(List.of(1L, 2L), history.stream().map(MessageResponse::getId).toList());
    assertEquals("Hello", history.get(0).getContent());
    assertEquals(2L, history.get(0).getSenderId());
    assertEquals("Mihai Ionescu", history.get(0).getSenderName());
    assertEquals(CONVERSATION_ID, history.get(1).getConversationId());
    assertNotNull(history.get(1).getCreatedAt());
  }

  @Test
  void readOnlyConversationHistoryCanStillBeRead() {
    swapRequest.setStatus(SwapRequestStatus.REJECTED);
    stubSwapRequest();
    stubConversation();
    when(messageRepository.findByConversation_IdOrderByCreatedAtAscIdAsc(CONVERSATION_ID))
        .thenReturn(List.of(message(1L, other, "Hello")));

    assertEquals(1, service.getMessages(REQUEST_ID, null).size());
  }

  @Test
  void participantSendsTrimmedMessage() {
    stubLockedSwapRequest();
    stubConversation();
    when(userRepository.findById(1L)).thenReturn(Optional.of(me));
    when(messageRepository.save(any(Message.class))).thenAnswer(i -> {
      Message message = i.getArgument(0);
      message.setId(42L);
      return message;
    });

    MessageResponse response =
        service.sendMessage(REQUEST_ID, new SendMessageRequest().content("  Is parking free?  "));

    assertEquals("Is parking free?", response.getContent());
    assertEquals(1L, response.getSenderId());
    assertEquals("Ana Pop", response.getSenderName());
    assertEquals(CONVERSATION_ID, response.getConversationId());
    verify(messageRepository).save(any(Message.class));
    verify(swapRequestRepository, never()).findById(any());
    verify(eventPublisher).publishEvent(new MessageSentEvent(response));
    verify(notifications).create(2L, ubb.inothershoes.entity.NotificationType.MESSAGE_RECEIVED,
        "42", CONVERSATION_ID, "Ana Pop");
  }

  @Test
  void returnsOnlyMessagesAfterTheGivenId() {
    stubSwapRequest();
    stubConversation();
    when(messageRepository.findByConversation_IdAndIdGreaterThanOrderByCreatedAtAscIdAsc(
            CONVERSATION_ID, 1L))
        .thenReturn(List.of(message(2L, me, "Hi!")));

    List<MessageResponse> missed = service.getMessages(REQUEST_ID, 1L);

    assertEquals(List.of(2L), missed.stream().map(MessageResponse::getId).toList());
    verify(messageRepository, never()).findByConversation_IdOrderByCreatedAtAscIdAsc(any());
  }

  @Test
  void participantsOfConversationAreRecognised() {
    when(conversationRepository.findById(CONVERSATION_ID)).thenReturn(Optional.of(conversation));

    assertTrue(service.isParticipant(CONVERSATION_ID, 1L));
    assertTrue(service.isParticipant(CONVERSATION_ID, 2L));
    assertFalse(service.isParticipant(CONVERSATION_ID, 3L));
  }

  @Test
  void unknownConversationHasNoParticipants() {
    when(conversationRepository.findById(CONVERSATION_ID)).thenReturn(Optional.empty());

    assertFalse(service.isParticipant(CONVERSATION_ID, 1L));
  }

  @Test
  void bothDirectionsOpenTheSameConversationWithoutASwap() {
    when(userRepository.existsById(2L)).thenReturn(true);
    when(userRepository.existsById(1L)).thenReturn(true);
    stubConversation();

    ConversationResponse fromMe = service.openConversation(2L);
    authenticateAs(other);
    ConversationResponse fromOther = service.openConversation(1L);

    assertEquals(fromMe.getId(), fromOther.getId());
    assertEquals(2L, fromMe.getOtherUserId());
    assertEquals(1L, fromOther.getOtherUserId());
    assertNull(fromMe.getSwapRequestId());
    assertFalse(fromMe.getReadOnly());
    verifyNoInteractions(swapRequestRepository);
    verify(conversationRepository, never()).insertIfMissing(anyLong(), anyLong());
  }

  @Test
  void cannotStartAConversationWithYourselfOrAnUnknownUser() {
    assertStatus(HttpStatus.BAD_REQUEST, () -> service.openConversation(1L));
    assertStatus(HttpStatus.NOT_FOUND, () -> service.openConversation(99L));
    verifyNoInteractions(conversationRepository);
  }

  @Test
  void directConversationRejectsAnOutsider() {
    authenticateAs(user(3L, "Ion", "Rusu"));
    when(conversationRepository.findById(CONVERSATION_ID)).thenReturn(Optional.of(conversation));
    assertStatus(HttpStatus.NOT_FOUND, () -> service.getDirectConversation(CONVERSATION_ID));
    assertStatus(HttpStatus.NOT_FOUND, () -> service.getDirectMessages(CONVERSATION_ID, null));
    assertStatus(
        HttpStatus.NOT_FOUND,
        () -> service.sendDirectMessage(CONVERSATION_ID, new SendMessageRequest().content("Hello")));
    verifyNoInteractions(messageRepository, eventPublisher);
  }

  @Test
  void acceptedRequestAllowsMessages() {
    swapRequest.setStatus(SwapRequestStatus.ACCEPTED);
    stubLockedSwapRequest();
    stubConversation();
    when(userRepository.findById(1L)).thenReturn(Optional.of(me));
    when(messageRepository.save(any(Message.class))).thenAnswer(i -> i.getArgument(0));

    assertEquals(
        "See you!",
        service.sendMessage(REQUEST_ID, new SendMessageRequest().content("See you!")).getContent());
  }

  @ParameterizedTest
  @EnumSource(
      value = SwapRequestStatus.class,
      names = {"REJECTED", "CANCELLED"})
  void closedRequestsRejectNewMessages(SwapRequestStatus status) {
    swapRequest.setStatus(status);
    stubLockedSwapRequest();

    assertStatus(
        HttpStatus.CONFLICT,
        () -> service.sendMessage(REQUEST_ID, new SendMessageRequest().content("Hello")));
    verify(messageRepository, never()).save(any());
    verifyNoInteractions(eventPublisher);
  }

  @Test
  void blankMessageIsRejected() {
    stubLockedSwapRequest();

    assertStatus(
        HttpStatus.BAD_REQUEST,
        () -> service.sendMessage(REQUEST_ID, new SendMessageRequest().content("   ")));
    verify(messageRepository, never()).save(any());
  }

  @Test
  void tooLongMessageIsRejected() {
    stubLockedSwapRequest();
    String content = "a".repeat(Message.MAX_CONTENT_LENGTH + 1);

    assertStatus(
        HttpStatus.BAD_REQUEST,
        () -> service.sendMessage(REQUEST_ID, new SendMessageRequest().content(content)));
    verify(messageRepository, never()).save(any());
  }

  @Test
  void nonParticipantGetsNotFound() {
    authenticateAs(user(3L, "Ion", "Rusu"));
    stubSwapRequest();
    stubLockedSwapRequest();

    assertStatus(HttpStatus.NOT_FOUND, () -> service.getConversation(REQUEST_ID));
    assertStatus(HttpStatus.NOT_FOUND, () -> service.getMessages(REQUEST_ID, null));
    assertStatus(
        HttpStatus.NOT_FOUND,
        () -> service.sendMessage(REQUEST_ID, new SendMessageRequest().content("Hello")));
    verify(messageRepository, never()).save(any());
  }

  @Test
  void unknownRequestGetsNotFound() {
    when(swapRequestRepository.findById(REQUEST_ID)).thenReturn(Optional.empty());

    assertStatus(HttpStatus.NOT_FOUND, () -> service.getMessages(REQUEST_ID, null));
  }

  @Test
  void unauthenticatedUserIsRejected() {
    SecurityContextHolder.clearContext();

    assertStatus(HttpStatus.UNAUTHORIZED, () -> service.getMessages(REQUEST_ID, null));
  }

  private void stubSwapRequest() {
    when(swapRequestRepository.findById(REQUEST_ID)).thenReturn(Optional.of(swapRequest));
  }

  private void stubLockedSwapRequest() {
    when(swapRequestRepository.findByIdForUpdate(REQUEST_ID)).thenReturn(Optional.of(swapRequest));
  }

  private void stubConversation() {
    when(conversationRepository.findByFirstUser_IdAndSecondUser_Id(1L, 2L))
        .thenReturn(Optional.of(conversation));
  }

  private static void assertStatus(HttpStatus expected, Executable call) {
    ResponseStatusException ex = assertThrows(ResponseStatusException.class, call);
    assertEquals(expected.value(), ex.getStatusCode().value());
  }

  private static void authenticateAs(User user) {
    UserPrincipal principal = UserPrincipal.create(user);
    SecurityContextHolder.getContext()
        .setAuthentication(
            new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
  }

  private Message message(Long id, User sender, String content) {
    Message message = new Message();
    message.setId(id);
    message.setConversation(conversation);
    message.setSender(sender);
    message.setContent(content);
    return message;
  }

  private static SwapRequest swapRequest(Home from, Home to, SwapRequestStatus status) {
    SwapRequest r = new SwapRequest();
    r.setId(REQUEST_ID);
    r.setRequesterHome(from);
    r.setTargetHome(to);
    r.setStartDate(LocalDate.now().plusDays(10));
    r.setEndDate(LocalDate.now().plusDays(16));
    r.setStatus(status);
    return r;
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
