package ubb.inothershoes.service;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import ubb.inothershoes.config.WebSocketConfig;

/**
 * Pushes saved messages to the conversation's WebSocket topic. Runs only after the transaction
 * commits, so clients are never told about a message that was rolled back.
 */
@Component
public class MessageBroadcaster {

  private final SimpMessagingTemplate messagingTemplate;

  public MessageBroadcaster(SimpMessagingTemplate messagingTemplate) {
    this.messagingTemplate = messagingTemplate;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onMessageSent(MessageSentEvent event) {
    messagingTemplate.convertAndSend(
        WebSocketConfig.CONVERSATION_TOPIC_PREFIX + event.message().getConversationId(),
        event.message());
  }
}
