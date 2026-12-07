package ubb.inothershoes.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.event.UserRegisteredEvent;
import ubb.inothershoes.model.RegisterRequest;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.JwtService;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

  @Mock private UserRepository userRepository;

  @Mock private PasswordEncoder passwordEncoder;

  @Mock private JwtService jwtService;

  @Mock private ApplicationEventPublisher eventPublisher;

  @InjectMocks private AuthService authService;

  @Test
  void register_whenTermsAreNotAccepted_rejectsBeforeSaving() {
    RegisterRequest request = validRequest();
    request.setTermsAccepted(false);

    assertTermsAcceptanceIsRejected(request);

    request.setTermsAccepted(null);
    assertTermsAcceptanceIsRejected(request);

    verify(userRepository, never()).saveAndFlush(any(User.class));
    verify(eventPublisher, never()).publishEvent(any(Object.class));
  }

  @Test
  void register_whenTermsAreAccepted_persistsAcceptanceAndPublishesRegistrationEvent() {
    RegisterRequest request = validRequest();
    request.setTermsAccepted(true);
    when(userRepository.existsByEmail("jane@example.com")).thenReturn(false);
    when(passwordEncoder.encode("password123")).thenReturn("encoded-password");
    when(userRepository.saveAndFlush(any(User.class)))
        .thenAnswer(
            invocation -> {
              User saved = invocation.getArgument(0);
              saved.setId(42L);
              return saved;
            });

    OffsetDateTime beforeRegistration = OffsetDateTime.now();
    authService.register(request);
    OffsetDateTime afterRegistration = OffsetDateTime.now();

    ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
    verify(userRepository).saveAndFlush(userCaptor.capture());
    User savedUser = userCaptor.getValue();
    assertThat(savedUser.getTermsAcceptedAt())
        .isBetween(beforeRegistration, afterRegistration);
    assertThat(savedUser.getTermsVersion()).isEqualTo(AuthService.TERMS_VERSION);
    verify(eventPublisher).publishEvent(new UserRegisteredEvent(42L));
  }

  private static RegisterRequest validRequest() {
    RegisterRequest request = new RegisterRequest();
    request.setFirstName("Jane");
    request.setLastName("Doe");
    request.setEmail("jane@example.com");
    request.setPassword("password123");
    return request;
  }

  private void assertTermsAcceptanceIsRejected(RegisterRequest request) {
    assertThatThrownBy(() -> authService.register(request))
        .isInstanceOf(ResponseStatusException.class)
        .satisfies(
            exception ->
                assertThat(((ResponseStatusException) exception).getStatusCode())
                    .isEqualTo(HttpStatus.BAD_REQUEST))
        .hasMessageContaining("accept the Terms and Conditions");
  }
}
