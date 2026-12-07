package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

import java.net.URI;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

class BrevoEmailSenderTest {
    private static final String ENDPOINT = "https://api.brevo.com/v3/smtp/email";
    private static final String LINK = "https://lifeswap.online/?token=test-only-token";

    @Test
    void sendsCorrectRequestAndHeaders() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.brevo.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailSender sender = new BrevoEmailSender(builder.build(), "test-api-key", "verified@example.com");

        server.expect(requestTo(URI.create(ENDPOINT)))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("api-key", "test-api-key"))
                .andExpect(jsonPath("$.sender.email").value("verified@example.com"))
                .andExpect(jsonPath("$.to[0].email").value("person@example.com"))
                .andExpect(jsonPath("$.textContent").value(org.hamcrest.Matchers.containsString(LINK)))
                .andRespond(withStatus(HttpStatus.CREATED));

        sender.sendVerificationEmail("person@example.com", LINK);
        server.verify();
    }

    @Test
    void propagatesUnauthorizedResponse() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.brevo.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailSender sender = new BrevoEmailSender(builder.build(), "invalid-key", "verified@example.com");

        server.expect(requestTo(ENDPOINT)).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        assertThrows(RestClientResponseException.class,
                () -> sender.sendVerificationEmail("person@example.com", LINK));
        server.verify();
    }

    @Test
    void propagatesConnectionFailure() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.brevo.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailSender sender = new BrevoEmailSender(builder.build(), "test-api-key", "verified@example.com");

        server.expect(requestTo(ENDPOINT)).andRespond(request -> {
            throw new ResourceAccessException("Simulated timeout");
        });
        assertThrows(ResourceAccessException.class,
                () -> sender.sendVerificationEmail("person@example.com", LINK));
        server.verify();
    }

    @Test
    void refusesSendingWithoutCredentials() {
        BrevoEmailSender sender = new BrevoEmailSender(RestClient.create(), "", "");
        assertThrows(IllegalStateException.class,
                () -> sender.sendVerificationEmail("person@example.com", LINK));
    }
}
