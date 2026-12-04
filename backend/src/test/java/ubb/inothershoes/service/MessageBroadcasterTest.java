package ubb.inothershoes.service;

import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import ubb.inothershoes.model.MessageResponse;

class MessageBroadcasterTest {

  @Test
  void sendsSavedMessageToItsConversationTopic() {
    SimpMessagingTemplate template = mock(SimpMessagingTemplate.class);
    MessageResponse message = new MessageResponse().id(7L).conversationId(50L).content("Hi");

    new MessageBroadcaster(template).onMessageSent(new MessageSentEvent(message));

    verify(template).convertAndSend("/topic/conversations/50", message);
  }
}
