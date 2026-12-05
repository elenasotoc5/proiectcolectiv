package ubb.inothershoes.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import ubb.inothershoes.api.AuthApi;
import ubb.inothershoes.model.LoginRequest;
import ubb.inothershoes.model.EmailVerificationRequest;
import ubb.inothershoes.model.EmailVerificationResponse;
import ubb.inothershoes.model.RegisterRequest;
import ubb.inothershoes.model.ResendVerificationRequest;
import ubb.inothershoes.model.UserResponse;
import ubb.inothershoes.service.AuthService;
import ubb.inothershoes.service.EmailVerificationService;

@RestController
public class AuthController implements AuthApi {

  private final AuthService authService;
  private final EmailVerificationService emailVerificationService;

  public AuthController(AuthService authService, EmailVerificationService emailVerificationService) {
    this.authService = authService;
    this.emailVerificationService = emailVerificationService;
  }

  @Override
  public ResponseEntity<UserResponse> registerUser(@Valid RegisterRequest registerRequest) {
    UserResponse response = authService.register(registerRequest);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @Override
  public ResponseEntity<UserResponse> loginUser(@Valid LoginRequest loginRequest) {
    UserResponse response = authService.login(loginRequest);
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<EmailVerificationResponse> verifyEmail(
      @Valid EmailVerificationRequest emailVerificationRequest) {
    emailVerificationService.verify(emailVerificationRequest.getToken());
    EmailVerificationResponse response = new EmailVerificationResponse();
    response.setMessage("Email verified successfully");
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<EmailVerificationResponse> resendVerification(
      @Valid ResendVerificationRequest resendVerificationRequest) {
    emailVerificationService.resend(resendVerificationRequest.getEmail());
    EmailVerificationResponse response = new EmailVerificationResponse();
    response.setMessage("If the email is eligible, a verification link will be sent");
    return ResponseEntity.ok(response);
  }
}
