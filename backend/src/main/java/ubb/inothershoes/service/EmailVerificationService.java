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
  private final BrevoEmailSender brevoEmailSender;
  private final String frontendUrl;
  private final boolean logVerificationLinks;

  public EmailVerificationService(
          EmailVerificationTokenRepository tokenRepository,
          UserRepository userRepository,
          BrevoEmailSender brevoEmailSender,
          @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl,
          @Value("${app.mail.log-verification-links:false}") boolean logVerificationLinks) {

    this.tokenRepository = tokenRepository;
    this.userRepository = userRepository;
    this.brevoEmailSender = brevoEmailSender;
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
    if (logVerificationLinks) {
      logger.info("Email verification link for {}: {}", user.getEmail(), link);
    }

    brevoEmailSender.sendVerificationEmail(user.getEmail(), link);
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
