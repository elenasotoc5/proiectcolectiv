package ubb.inothershoes.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import ubb.inothershoes.event.UserRegisteredEvent;

@Component
public class EmailVerificationEventListener {
  private static final Logger logger =
      LoggerFactory.getLogger(EmailVerificationEventListener.class);

  private final EmailVerificationService emailVerificationService;

  public EmailVerificationEventListener(EmailVerificationService emailVerificationService) {
    this.emailVerificationService = emailVerificationService;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void sendVerificationEmail(UserRegisteredEvent event) {
    try {
      emailVerificationService.sendForNewUser(event.userId());
    } catch (RuntimeException exception) {
      logger.warn(
          "Failed to send verification email after registration for user id {}",
          event.userId());
    }
  }
}
