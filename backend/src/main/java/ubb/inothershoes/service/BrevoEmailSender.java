
package ubb.inothershoes.service;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.time.Duration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;

@Service
public class BrevoEmailSender {

    private final RestClient restClient;
    private final String apiKey;
    private final String senderEmail;

    public BrevoEmailSender(
            @Value("${brevo.api-key:}") String apiKey,
            @Value("${mail.from:}") String senderEmail) {

        this.apiKey = apiKey;
        this.senderEmail = senderEmail;
        SimpleClientHttpRequestFactory requestFactory =
                new SimpleClientHttpRequestFactory();

        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofSeconds(10));

        this.restClient = RestClient.builder()
                .baseUrl("https://api.brevo.com")
                .requestFactory(requestFactory)
                .build();
    }

    public void sendVerificationEmail(String recipient, String link) {
        if (apiKey.isBlank() || senderEmail.isBlank()) {
            throw new IllegalStateException("Brevo email configuration is missing");
        }

        Map<String, Object> body = Map.of(
                "sender", Map.of(
                        "name", "LifeSwap",
                        "email", senderEmail
                ),
                "to", List.of(Map.of("email", recipient)),
                "subject", "Verify your LifeSwap email",
                "textContent",
                "Welcome to LifeSwap!\n\n" +
                        "Verify your email address using this link:\n\n" +
                        link + "\n\n" +
                        "This verification link expires in 24 hours."
        );

        restClient.post()
                .uri("/v3/smtp/email")
                .header("api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
    }
}
