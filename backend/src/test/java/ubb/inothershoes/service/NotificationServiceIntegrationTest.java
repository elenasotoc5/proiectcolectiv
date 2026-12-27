package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import ubb.inothershoes.entity.NotificationType;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.security.JwtService;

@EnabledIfEnvironmentVariable(named = "SWAP_TEST_DB_URL", matches = "jdbc:postgresql:.+")
@AutoConfigureMockMvc
@SpringBootTest(properties = {
        "spring.datasource.url=${SWAP_TEST_DB_URL}",
        "spring.datasource.username=${SWAP_TEST_DB_USER}",
        "spring.datasource.password=${SWAP_TEST_DB_PASS}",
        "spring.jpa.show-sql=false"
})
@Transactional
class NotificationServiceIntegrationTest {
    private static final String PATH = "/api/v1/notifications";

    @Autowired private JdbcTemplate jdbc;
    @Autowired private NotificationService service;
    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwt;
    @SpyBean private NotificationBroadcaster broadcaster;

    @Test
    void broadcastsOnceAfterCommitEvenWhenTheEventIsRepeated() {
        User owner = createUser();
        try {
            service.create(owner.getId(), NotificationType.HOME_LIKED, "11", 22L, "Home");
            service.create(owner.getId(), NotificationType.HOME_LIKED, "11", 22L, "Home");
            verifyNoInteractions(broadcaster);
            TestTransaction.flagForCommit();
            TestTransaction.end();
            verify(broadcaster).onNotificationChanged(new NotificationChangedEvent(owner.getId()));
        } finally {
            jdbc.update("DELETE FROM users WHERE id = ?", owner.getId());
        }
    }

    @Test
    void rolledBackEventsAreNotBroadcast() {
        User owner = createUser();
        service.create(owner.getId(), NotificationType.HOME_LIKED, "11", 22L, "Home");
        TestTransaction.flagForRollback();
        TestTransaction.end();
        verifyNoInteractions(broadcaster);
    }

    @Test
    void deduplicatesEventsAndIsolatesInboxes() throws Exception {
        User owner = createUser();
        User other = createUser();
        String token = "Bearer " + jwt.generateToken(owner);
        String otherToken = "Bearer " + jwt.generateToken(other);
        for (int i = 0; i < 2; i++) {
            service.create(owner.getId(), NotificationType.HOME_LIKED, "11", 22L, "Home");
        }
        Long id = jdbc.queryForObject("SELECT id FROM notifications WHERE recipient_id = ?", Long.class, owner.getId());
        assertNotNull(id);
        mvc.perform(get(PATH).header("Authorization", otherToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(patch(PATH + "/{id}/read", id).header("Authorization", otherToken))
                .andExpect(status().isNotFound());
        mvc.perform(patch(PATH + "/read-all").header("Authorization", otherToken))
                .andExpect(status().isNoContent());
        mvc.perform(get(PATH + "/unread-count").header("Authorization", token))
                .andExpect(content().string("1"));
        mvc.perform(patch(PATH + "/{id}/read", id).header("Authorization", token))
                .andExpect(status().isNoContent());
        mvc.perform(get(PATH).header("Authorization", token))
                .andExpect(jsonPath("$.unreadCount").value(0))
                .andExpect(jsonPath("$.items[0].read").value(true));
    }

    @Test
    void countsUnreadAcrossPagesAndMarksAllRead() throws Exception {
        User owner = createUser();
        String token = "Bearer " + jwt.generateToken(owner);
        for (int i = 1; i <= 21; i++) {
            service.create(owner.getId(), NotificationType.MESSAGE_RECEIVED, String.valueOf(i), 8L, "Ana");
        }
        Long cursor = jdbc.queryForObject(
                "SELECT id FROM notifications WHERE recipient_id = ? ORDER BY id DESC OFFSET 19 LIMIT 1",
                Long.class, owner.getId());
        mvc.perform(get(PATH).header("Authorization", token))
                .andExpect(jsonPath("$.items.length()").value(20))
                .andExpect(jsonPath("$.hasMore").value(true))
                .andExpect(jsonPath("$.unreadCount").value(21));
        mvc.perform(patch(PATH + "/read-all").header("Authorization", token))
                .andExpect(status().isNoContent());
        mvc.perform(get(PATH).param("beforeId", String.valueOf(cursor)).header("Authorization", token))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.hasMore").value(false))
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    private User createUser() {
        User user = new User();
        user.setEmail(UUID.randomUUID() + "@example.test");
        user.setId(jdbc.queryForObject(
                "INSERT INTO users (email, password_hash) VALUES (?, 'unused') RETURNING id",
                Long.class, user.getEmail()));
        return user;
    }
}
