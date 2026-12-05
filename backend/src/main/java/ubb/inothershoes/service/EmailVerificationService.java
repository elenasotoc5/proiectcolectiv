package ubb.inothershoes.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.EmailVerificationToken;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.EmailVerificationTokenRepository;
import ubb.inothershoes.repository.UserRepository;

@Service
public class EmailVerificationService {
  private static final Logger logger = LoggerFactory.getLogger(EmailVerificationService.class);
  private static final SecureRandom SECURE_RANDOM = new SecureRandom();
  private static final int TOKEN_BYTES = 32;
  private static final int MAX_TOKENS_PER_HOUR = 5;

  private final EmailVerificationTokenRepository tokenRepository;
  private final UserRepository userRepository;
  private final JavaMailSender mailSender;
  private final String mailHost;
  private final String mailUsername;
  private final String mailPassword;
  private final String mailFrom;
  private final String frontendUrl;
  private final boolean logVerificationLinks;

  public EmailVerificationService(
      EmailVerificationTokenRepository tokenRepository,
      UserRepository userRepository,
      JavaMailSender mailSender,
      @Value("${spring.mail.host:}") String mailHost,
      @Value("${spring.mail.username:}") String mailUsername,
      @Value("${spring.mail.password:}") String mailPassword,
      @Value("${mail.from:}") String mailFrom,
      @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl,
      @Value("${app.mail.log-verification-links:false}") boolean logVerificationLinks) {
    this.tokenRepository = tokenRepository;
    this.userRepository = userRepository;
    this.mailSender = mailSender;
    this.mailHost = mailHost;
    this.mailUsername = mailUsername;
    this.mailPassword = mailPassword;
    this.mailFrom = mailFrom;
    this.frontendUrl = frontendUrl;
    this.logVerificationLinks = logVerificationLinks;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void sendForNewUser(Long userId) {
    User user =
        userRepository
            .findById(userId)
            .orElseThrow(() -> new IllegalStateException("Registered user no longer exists"));
    createAndSendToken(user);
  }

  @Transactional
  public void verify(String rawToken) {
    if (rawToken == null || rawToken.isBlank()) {
      throw invalidToken();
    }

    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    EmailVerificationToken token =
        tokenRepository
            .findByTokenHashForUpdate(hashToken(rawToken))
            .orElseThrow(EmailVerificationService::invalidToken);

    if (token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
      throw invalidToken();
    }

    token.setUsedAt(now);
    User user = token.getUser();
    user.setEmailVerified(true);
    userRepository.save(user);
    tokenRepository.save(token);
  }

  @Transactional
  public void resend(String email) {
    String normalizedEmail = email.toLowerCase().trim();
    User user = userRepository.findByEmailForUpdate(normalizedEmail).orElse(null);
    if (user == null || user.isEmailVerified()) {
      return;
    }

    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    long tokensInLastHour =
        tokenRepository.countByUser_IdAndCreatedAtAfter(user.getId(), now.minusHours(1));
    long tokensInLastMinute =
        tokenRepository.countByUser_IdAndCreatedAtAfter(user.getId(), now.minusSeconds(60));

    if (tokensInLastMinute > 0 || tokensInLastHour >= MAX_TOKENS_PER_HOUR) {
      return;
    }

    createAndSendToken(user);
  }

  private void createAndSendToken(User user) {
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    for (EmailVerificationToken previous :
        tokenRepository.findAllByUser_IdAndUsedAtIsNull(user.getId())) {
      previous.setUsedAt(now);
    }

    byte[] tokenBytes = new byte[TOKEN_BYTES];
    SECURE_RANDOM.nextBytes(tokenBytes);
    String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);

    EmailVerificationToken token = new EmailVerificationToken();
    token.setUser(user);
    token.setTokenHash(hashToken(rawToken));
    token.setExpiresAt(now.plusHours(24));
    tokenRepository.save(token);

    String link = frontendUrl.replaceAll("/+$", "") + "/?token=" + rawToken;
    if (hasSmtpCredentials()) {
      SimpleMailMessage message = new SimpleMailMessage();
      message.setFrom(mailFrom);
      message.setTo(user.getEmail());
      message.setSubject("Verify your email address");
      message.setText("Verify your email address using this link:\n\n" + link);
      mailSender.send(message);
    } else if (logVerificationLinks) {
      logger.info(
          "SMTP is not configured. Email verification link for {}: {}", user.getEmail(), link);
    } else {
      logger.warn("SMTP is not configured; verification email was not sent");
    }
  }

  private boolean hasSmtpCredentials() {
    return !mailHost.isBlank()
        && !mailUsername.isBlank()
        && !mailPassword.isBlank()
        && !mailFrom.isBlank();
  }

  private static String hashToken(String rawToken) {
    try {
      byte[] hash =
          MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException("SHA-256 is unavailable", ex);
    }
  }

  private static ResponseStatusException invalidToken() {
    return new ResponseStatusException(
        HttpStatus.BAD_REQUEST, "Invalid or expired verification token");
  }
}
