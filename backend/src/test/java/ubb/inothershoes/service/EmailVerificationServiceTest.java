package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.EmailVerificationToken;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.EmailVerificationTokenRepository;
import ubb.inothershoes.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class EmailVerificationServiceTest {
  private static final String RAW_TOKEN = "valid-token";

  @Mock private EmailVerificationTokenRepository tokenRepository;
  @Mock private UserRepository userRepository;
  @Mock private JavaMailSender mailSender;

  private EmailVerificationService service;

  @BeforeEach
  void setUp() {
    service =
        new EmailVerificationService(
            tokenRepository, userRepository, mailSender, "", "", "", "", "http://localhost:5173");
  }

  @Test
  void verifyMarksTokenUsedAndUserVerified() throws NoSuchAlgorithmException {
    User user = new User();
    user.setId(5L);
    EmailVerificationToken token = new EmailVerificationToken();
    token.setUser(user);
    token.setTokenHash(hashToken(RAW_TOKEN));
    token.setExpiresAt(OffsetDateTime.now().plusHours(1));
    when(tokenRepository.findByTokenHashForUpdate(hashToken(RAW_TOKEN)))
        .thenReturn(Optional.of(token));

    service.verify(RAW_TOKEN);

    assertTrue(user.isEmailVerified());
    assertNotNull(token.getUsedAt());
    verify(userRepository).save(user);
    verify(tokenRepository).save(token);

    ResponseStatusException repeatedUse =
        assertThrows(ResponseStatusException.class, () -> service.verify(RAW_TOKEN));
    assertEquals(HttpStatus.BAD_REQUEST, repeatedUse.getStatusCode());
  }

  @Test
  void verifyRejectsUnknownTokenAsBadRequest() throws NoSuchAlgorithmException {
    when(tokenRepository.findByTokenHashForUpdate(hashToken(RAW_TOKEN)))
        .thenReturn(Optional.empty());

    ResponseStatusException exception =
        assertThrows(ResponseStatusException.class, () -> service.verify(RAW_TOKEN));

    assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    verifyNoInteractions(userRepository);
  }

  @Test
  void resendDoesNotIssueAnotherTokenWithinOneMinute() {
    User user = new User();
    user.setId(9L);
    user.setEmail("person@example.com");
    when(userRepository.findByEmailForUpdate("person@example.com")).thenReturn(Optional.of(user));
    when(tokenRepository.countByUser_IdAndCreatedAtAfter(eq(user.getId()), any()))
        .thenReturn(1L);

    service.resend("Person@example.com");

    verify(tokenRepository, never()).save(any());
    verifyNoInteractions(mailSender);
  }

  private static String hashToken(String token) throws NoSuchAlgorithmException {
    return HexFormat.of()
        .formatHex(
            MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
  }
}
