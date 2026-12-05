package ubb.inothershoes.service;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Service
public class BrevoEmailSender {
    private static final Logger logger = LoggerFactory.getLogger(BrevoEmailSender.class);
    private final RestClient restClient;
    private final String apiKey;
    private final String senderEmail;

    @Autowired
    public BrevoEmailSender(
            @Value("${brevo.api-key:}") String apiKey,
            @Value("${mail.from:}") String senderEmail) {
        this(createClient(), apiKey, senderEmail);
    }

    BrevoEmailSender(RestClient restClient, String apiKey, String senderEmail) {
        this.restClient = restClient;
        this.apiKey = apiKey;
        this.senderEmail = senderEmail;
    }

    private static RestClient createClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        return RestClient.builder()
                .baseUrl("https://api.brevo.com")
                .requestFactory(factory)
                .build();
    }

    public boolean isConfigured() {
        return !apiKey.isBlank() && !senderEmail.isBlank();
    }

    public void sendVerificationEmail(String recipient, String link) {
        if (!isConfigured()) {
            throw new IllegalStateException("Brevo email configuration is missing");
        }

        Map<String, Object> body = Map.of(
                "sender", Map.of("name", "LifeSwap", "email", senderEmail),
                "to", List.of(Map.of("email", recipient)),
                "subject", "Verify your LifeSwap email",
                "textContent", "Welcome to LifeSwap!\n\n"
                        + "Verify your email address using this link:\n\n" + link + "\n\n"
                        + "This verification link expires in 24 hours.");

        try {
            restClient.post()
                    .uri("/v3/smtp/email")
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            // Do not log response body, API key, recipient or verification link.
            logger.warn("Brevo email request failed with HTTP status {}", ex.getStatusCode().value());
            throw ex;
        } catch (RestClientException ex) {
            logger.warn("Brevo email request failed due to a connection or response error");
            throw ex;
        }
    }
}
