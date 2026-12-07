package ubb.inothershoes.controller;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import ubb.inothershoes.api.MessagesApi;
import ubb.inothershoes.model.ConversationResponse;
import ubb.inothershoes.model.MessageResponse;
import ubb.inothershoes.model.SendMessageRequest;
import ubb.inothershoes.service.MessageService;

@RestController
public class MessageController implements MessagesApi {

  private final MessageService messageService;

  public MessageController(MessageService messageService) {
    this.messageService = messageService;
  }

  @Override
  public ResponseEntity<List<ConversationResponse>> listConversations() {
    return ResponseEntity.ok(messageService.listConversations());
  }

  @Override
  public ResponseEntity<ConversationResponse> openConversation(Long otherUserId) {
    return ResponseEntity.ok(messageService.openConversation(otherUserId));
  }

  @Override
  public ResponseEntity<ConversationResponse> getDirectConversation(Long conversationId) {
    return ResponseEntity.ok(messageService.getDirectConversation(conversationId));
  }

  @Override
  public ResponseEntity<List<MessageResponse>> getDirectMessages(Long conversationId, Long afterId) {
    return ResponseEntity.ok(messageService.getDirectMessages(conversationId, afterId));
  }

  @Override
  public ResponseEntity<MessageResponse> sendDirectMessage(
      Long conversationId, @Valid SendMessageRequest sendMessageRequest) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(messageService.sendDirectMessage(conversationId, sendMessageRequest));
  }

  @Override
  public ResponseEntity<ConversationResponse> getConversation(Long swapRequestId) {
    return ResponseEntity.ok(messageService.getConversation(swapRequestId));
  }

  @Override
  public ResponseEntity<List<MessageResponse>> getMessages(Long swapRequestId, Long afterId) {
    return ResponseEntity.ok(messageService.getMessages(swapRequestId, afterId));
  }

  @Override
  public ResponseEntity<MessageResponse> sendMessage(
      Long swapRequestId, @Valid SendMessageRequest sendMessageRequest) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(messageService.sendMessage(swapRequestId, sendMessageRequest));
  }
}
