package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import ubb.inothershoes.event.UserRegisteredEvent;

class EmailVerificationEventListenerTest {
  @Test
  void sendsAfterCommitAndDoesNotPropagateDeliveryFailure() throws Exception {
    EmailVerificationService emailVerificationService =
        org.mockito.Mockito.mock(EmailVerificationService.class);
    EmailVerificationEventListener listener =
        new EmailVerificationEventListener(emailVerificationService);
    UserRegisteredEvent event = new UserRegisteredEvent(42L);
    doThrow(new IllegalStateException("sensitive delivery detail"))
        .when(emailVerificationService)
        .sendForNewUser(42L);

    Logger logger = (Logger) LoggerFactory.getLogger(EmailVerificationEventListener.class);
    ListAppender<ILoggingEvent> appender = new ListAppender<>();
    appender.start();
    boolean additive = logger.isAdditive();
    logger.setAdditive(false);
    logger.addAppender(appender);
    try {
      assertDoesNotThrow(() -> listener.sendVerificationEmail(event));
      assertTrue(
          appender.list.stream()
              .anyMatch(
                  logEvent ->
                      logEvent.getFormattedMessage().contains("user id 42")
                          && !logEvent
                              .getFormattedMessage()
                              .contains("sensitive delivery detail")));
    } finally {
      logger.detachAppender(appender);
      logger.setAdditive(additive);
    }

    verify(emailVerificationService).sendForNewUser(42L);

    TransactionalEventListener annotation =
        EmailVerificationEventListener.class
            .getMethod("sendVerificationEmail", UserRegisteredEvent.class)
            .getAnnotation(TransactionalEventListener.class);
    assertEquals(TransactionPhase.AFTER_COMMIT, annotation.phase());
  }
}
