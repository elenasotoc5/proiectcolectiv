
package ubb.inothershoes.service;

import ubb.inothershoes.entity.EmailVerificationToken;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.EmailVerificationTokenRepository;
import ubb.inothershoes.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class EmailVerificationService {

    private final EmailVerificationTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final JavaMailSender mailSender;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    public EmailVerificationService(
            EmailVerificationTokenRepository tokenRepository,
            UserRepository userRepository,
            JavaMailSender mailSender) {

        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.mailSender = mailSender;
    }

    public void sendVerificationEmail(User user) {
        if (user.isEmailVerified()) {
            return;
        }

        tokenRepository.deleteByUser_Id(user.getId());

        String token = UUID.randomUUID().toString();

        EmailVerificationToken verificationToken =
                new EmailVerificationToken(
                        token,
                        user,
                        OffsetDateTime.now().plusHours(24)
                );

        tokenRepository.save(verificationToken);

        String verificationLink =
                frontendUrl + "/verify-email?token=" + token;

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(user.getEmail());
        message.setSubject("Verify your LifeSwap email");
        message.setText(
                "Hello!\n\n" +
                "Please verify your email by opening this link:\n" +
                verificationLink + "\n\n" +
                "This link expires in 24 hours."
        );

        mailSender.send(message);
    }

    public void verifyEmail(String token) {
        EmailVerificationToken verificationToken =
                tokenRepository.findByToken(token)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Invalid verification token"
                        ));

        if (verificationToken.getExpiresAt().isBefore(
                OffsetDateTime.now())) {

            tokenRepository.delete(verificationToken);

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Verification token has expired"
            );
        }

        User user = verificationToken.getUser();
        user.setEmailVerified(true);

        userRepository.save(user);
        tokenRepository.delete(verificationToken);
    }
}
