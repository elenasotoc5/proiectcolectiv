package ubb.inothershoes.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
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

  @Test
  void publishesRegistrationEventInsteadOfSendingEmailInTransaction() {
    AuthService service =
        new AuthService(userRepository, passwordEncoder, jwtService, eventPublisher);
    RegisterRequest request = new RegisterRequest();
    request.setEmail(" Person@example.com ");
    request.setPassword("password");
    request.setFirstName("First");
    request.setLastName("Last");
    when(userRepository.existsByEmail("person@example.com")).thenReturn(false);
    when(userRepository.saveAndFlush(any(User.class)))
        .thenAnswer(
            invocation -> {
              User saved = invocation.getArgument(0);
              saved.setId(42L);
              return saved;
            });

    service.register(request);

    verify(eventPublisher).publishEvent(new UserRegisteredEvent(42L));
  }
}
