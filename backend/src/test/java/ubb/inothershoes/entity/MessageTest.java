package ubb.inothershoes.entity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class MessageTest {

  @Test
  void storesTrimmedContent() {
    Message message = new Message();
    message.setContent("  Hello there  ");
    assertEquals("Hello there", message.getContent());
  }

  @Test
  void setsCreationTimestamp() {
    assertNotNull(new Message().getCreatedAt());
  }

  @Test
  void rejectsNullContent() {
    assertThrows(IllegalArgumentException.class, () -> new Message().setContent(null));
  }

  @Test
  void rejectsBlankContent() {
    assertThrows(IllegalArgumentException.class, () -> new Message().setContent(" \n\t "));
  }

  @Test
  void acceptsContentAtMaximumLength() {
    Message message = new Message();
    message.setContent("a".repeat(Message.MAX_CONTENT_LENGTH));
    assertEquals(Message.MAX_CONTENT_LENGTH, message.getContent().length());
  }

  @Test
  void rejectsContentOverMaximumLength() {
    assertThrows(
        IllegalArgumentException.class,
        () -> new Message().setContent("a".repeat(Message.MAX_CONTENT_LENGTH + 1)));
  }
}
