package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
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
class HomeLikeServiceIntegrationTest {

    @Autowired private JdbcTemplate jdbc;
    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwtService;

    private final List<TestHome> homes = new ArrayList<>();

    @AfterEach
    void cleanUp() {
        for (TestHome home : homes) {
            jdbc.update("DELETE FROM homes WHERE id = ?", home.id());
            jdbc.update("DELETE FROM users WHERE id = ?", home.owner().getId());
        }
    }

    @Test
    void matchesOnlyReciprocalLikesAndRemovesTheMatchForBothUsersOnUnlike() throws Exception {
        TestHome first = createHome();
        TestHome second = createHome();
        TestHome outsider = createHome();

        like(first, first).andExpect(status().isBadRequest());
        like(first, second).andExpect(status().isCreated()).andExpect(jsonPath("$.match").doesNotExist());
        matches(first).andExpect(jsonPath("$").isEmpty());
        like(second, first).andExpect(status().isCreated())
                .andExpect(jsonPath("$.match.yourHome.id").value(second.id()))
                .andExpect(jsonPath("$.match.matchedHome.id").value(first.id()))
                .andExpect(jsonPath("$.match.matchedHome.address").doesNotExist());
        like(second, first).andExpect(status().isNoContent());
        for (TestHome recipient : List.of(first, second)) {
            mvc.perform(get("/api/v1/notifications").header("Authorization", authorization(recipient)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.unreadCount").value(2))
                    .andExpect(jsonPath("$.items[0].type").value("MUTUAL_MATCH"))
                    .andExpect(jsonPath("$.items[1].type").value("HOME_LIKED"))
                    .andExpect(jsonPath("$.items[1].targetId").value(recipient.id()));
        }
        matches(first).andExpect(jsonPath("$[0].id").value(second.id())).andExpect(jsonPath("$.length()").value(1));
        matches(second).andExpect(jsonPath("$[0].id").value(first.id())).andExpect(jsonPath("$.length()").value(1));
        matches(outsider).andExpect(jsonPath("$").isEmpty());

        mvc.perform(delete("/api/v1/homes/{id}/like", second.id()).header("Authorization", authorization(first)))
                .andExpect(status().isNoContent());
        matches(first).andExpect(jsonPath("$").isEmpty());
        matches(second).andExpect(jsonPath("$").isEmpty());
        like(first, second).andExpect(status().isCreated()).andExpect(jsonPath("$.match").exists());
    }

    @Test
    void likedHomesReflectARevisedDecisionWithoutDuplicates() throws Exception {
        TestHome actor = createHome();
        TestHome target = createHome();

        likedHomes(actor).andExpect(jsonPath("$").isEmpty());
        like(actor, target).andExpect(status().isCreated());
        like(actor, target).andExpect(status().isNoContent());
        likedHomes(actor).andExpect(jsonPath("$[0].id").value(target.id()))
                .andExpect(jsonPath("$.length()").value(1));

        mvc.perform(delete("/api/v1/homes/{id}/like", target.id()).header("Authorization", authorization(actor)))
                .andExpect(status().isNoContent());
        likedHomes(actor).andExpect(jsonPath("$").isEmpty());

        like(actor, target).andExpect(status().isCreated());
        likedHomes(actor).andExpect(jsonPath("$[0].id").value(target.id()))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void simultaneousReciprocalLikesConfirmExactlyOneNewMatch() throws Exception {
        TestHome first = createHome();
        TestHome second = createHome();
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);

        try (var executor = Executors.newFixedThreadPool(2)) {
            var firstRequest = executor.submit(() -> likeTogether(first, second, ready, start));
            var secondRequest = executor.submit(() -> likeTogether(second, first, ready, start));
            try {
                assertTrue(ready.await(5, TimeUnit.SECONDS));
            } finally {
                start.countDown();
            }
            assertEquals(1, firstRequest.get(10, TimeUnit.SECONDS) + secondRequest.get(10, TimeUnit.SECONDS));
        }
        matches(first).andExpect(jsonPath("$.length()").value(1));
        matches(second).andExpect(jsonPath("$.length()").value(1));
    }

    private int likeTogether(TestHome actor, TestHome target, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        assertTrue(start.await(5, TimeUnit.SECONDS));
        String response = like(actor, target).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return response.contains("\"matchedHome\"") ? 1 : 0;
    }

    private ResultActions like(TestHome actor, TestHome target) throws Exception {
        return mvc.perform(post("/api/v1/homes/{id}/like", target.id()).header("Authorization", authorization(actor)));
    }

    private ResultActions matches(TestHome actor) throws Exception {
        return mvc.perform(get("/api/v1/matches/mutual").header("Authorization", authorization(actor)))
                .andExpect(status().isOk());
    }

    private ResultActions likedHomes(TestHome actor) throws Exception {
        return mvc.perform(get("/api/v1/homes/liked").header("Authorization", authorization(actor)))
                .andExpect(status().isOk());
    }

    private String authorization(TestHome home) {
        return "Bearer " + jwtService.generateToken(home.owner());
    }

    private TestHome createHome() {
        String email = "like-test-" + UUID.randomUUID() + "@example.test";
        long ownerId = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash) VALUES (?, 'unused') RETURNING id
                """, Long.class, email);
        long homeId = jdbc.queryForObject("""
                INSERT INTO homes (owner_id, title, city, county, address, description, housing_type, guest_capacity)
                VALUES (?, 'Test home', 'Cluj-Napoca', 'CJ', 'Test address', 'Test description', 'Apartment', 2)
                RETURNING id
                """, Long.class, ownerId);
        var owner = new User();
        owner.setId(ownerId);
        owner.setEmail(email);
        var home = new TestHome(homeId, owner);
        homes.add(home);
        return home;
    }

    private record TestHome(long id, User owner) {}
}
