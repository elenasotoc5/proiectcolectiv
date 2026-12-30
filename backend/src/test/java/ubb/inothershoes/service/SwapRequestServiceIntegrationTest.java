package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.model.SwapRequestResponse;
import ubb.inothershoes.security.JwtService;
import ubb.inothershoes.security.UserPrincipal;

@EnabledIfEnvironmentVariable(named = "SWAP_TEST_DB_URL", matches = "jdbc:postgresql:.+")
@AutoConfigureMockMvc
@SpringBootTest(properties = {
        "spring.datasource.url=${SWAP_TEST_DB_URL}",
        "spring.datasource.username=${SWAP_TEST_DB_USER}",
        "spring.datasource.password=${SWAP_TEST_DB_PASS}",
        "spring.jpa.show-sql=false"
})
class SwapRequestServiceIntegrationTest {

    @Autowired private SwapRequestService service;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @SpyBean private HomeService homeService;
    @SpyBean private HomePhotoService homePhotoService;

    private final List<TestHome> homes = new ArrayList<>();
    private final LocalDate start = LocalDate.now().plusDays(14);
    private final LocalDate end = start.plusDays(6);
    private final Period initial = new Period(start.minusDays(4), end.plusDays(6));

    @AfterEach
    void cleanUp() {
        for (TestHome home : homes) {
            jdbc.update("DELETE FROM reviews WHERE reviewer_id = ? OR reviewed_user_id = ?",
                    home.ownerId(), home.ownerId());
            jdbc.update("DELETE FROM homes WHERE id = ?", home.id());
        }
        for (TestHome home : homes) {
            jdbc.update("DELETE FROM users WHERE id = ?", home.ownerId());
        }
    }

    @Test
    void directMessagesPersistAndBothSwapDirectionsShareTheConversation() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();
        TestHome outsider = createHome();
        jdbc.update("UPDATE users SET first_name = 'Maria', last_name = 'Pop', avatar_url = ? WHERE id = ?",
                "https://example.test/maria.jpg", target.ownerId());

        assertEquals(0, jdbc.queryForObject("""
                SELECT count(*) FROM swap_requests WHERE requester_home_id IN (?, ?)
                """, Integer.class, requester.id(), target.id()));

        long conversationId;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var ready = new CountDownLatch(2);
            var startOpening = new CountDownLatch(1);
            var first = executor.submit(() -> {
                ready.countDown();
                await(startOpening);
                return openConversation(requester, target);
            });
            var second = executor.submit(() -> {
                ready.countDown();
                await(startOpening);
                return openConversation(target, requester);
            });
            try {
                await(ready);
            } finally {
                startOpening.countDown();
            }
            conversationId = first.get(10, TimeUnit.SECONDS);
            assertEquals(conversationId, second.get(10, TimeUnit.SECONDS));
        }

        String conversation = "/api/v1/conversations/" + conversationId;
        String body = "{\"content\":\"Is parking available?\"}";
        mvc.perform(post(conversation + "/messages").header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.conversationId").value(conversationId))
                .andExpect(jsonPath("$.senderId").value(requester.ownerId()));

        mvc.perform(get("/api/v1/conversations").header("Authorization", authorization(requester)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].otherUserId").value(target.ownerId()))
                .andExpect(jsonPath("$[0].otherUserName").value("Maria Pop"))
                .andExpect(jsonPath("$[0].otherUserAvatarUrl").value("https://example.test/maria.jpg"))
                .andExpect(jsonPath("$[0].latestMessage.content").value("Is parking available?"));
        mvc.perform(get(conversation + "/messages"))
                .andExpect(status().isUnauthorized());

        String password = "conversation-test-password";
        jdbc.update("UPDATE users SET password_hash = ?, email_verified = true WHERE id = ?",
                passwordEncoder.encode(password), target.ownerId());
        String login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.createObjectNode().put("email", target.email())
                                .put("password", password).toString()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String newToken = objectMapper.readTree(login).get("accessToken").asText();
        mvc.perform(get(conversation + "/messages").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].content").value("Is parking available?"));

        String outsiderToken = authorization(outsider);
        mvc.perform(get("/api/v1/conversations").header("Authorization", outsiderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(conversation).header("Authorization", outsiderToken))
                .andExpect(status().isNotFound());
        mvc.perform(get(conversation + "/messages").header("Authorization", outsiderToken))
                .andExpect(status().isNotFound());
        mvc.perform(post(conversation + "/messages").header("Authorization", outsiderToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());

        for (TestHome sender : List.of(requester, target)) {
            TestHome receiver = sender == requester ? target : requester;
            String token = authorization(sender);
            String swap = mvc.perform(post("/api/v1/swap-requests").header("Authorization", token)
                            .contentType(MediaType.APPLICATION_JSON).content(swapRequestBody(sender, receiver)))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsString();
            long swapId = objectMapper.readTree(swap).get("id").asLong();
            mvc.perform(get("/api/v1/swap-requests/{id}/conversation", swapId).header("Authorization", token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(conversationId));
        }
    }

    @Test
    void onlyOneConcurrentRequestCanReserveOverlappingDatesForTheSameHome() throws Exception {
        TestHome shared = createHome();
        TestHome firstTarget = createHome();
        TestHome secondTarget = createHome();
        long first = createRequest(shared, firstTarget, start);
        long second = createRequest(secondTarget, shared, start.plusDays(2));
        var firstFlushed = new CountDownLatch(1);
        var allowFirstCommit = new CountDownLatch(1);
        int[] firstPid = new int[1];
        doAnswer(invocation -> {
            firstPid[0] = jdbc.queryForObject("SELECT pg_backend_pid()", Integer.class);
            firstFlushed.countDown();
            await(allowFirstCommit);
            return invocation.callRealMethod();
        }).when(homeService).getHomeById(shared.id());

        try (var executor = Executors.newFixedThreadPool(2)) {
            var firstAcceptance = executor.submit(() -> acceptAs(first, firstTarget));
            try {
                await(firstFlushed);
                var secondAcceptance = executor.submit(() -> acceptAs(second, shared));
                awaitBlockedTransaction(firstPid[0]);
                allowFirstCommit.countDown();

                assertEquals(SwapRequestResponse.StatusEnum.ACCEPTED,
                        firstAcceptance.get(10, TimeUnit.SECONDS).getStatus());
                var failure = assertThrows(ExecutionException.class,
                        () -> secondAcceptance.get(10, TimeUnit.SECONDS));
                var conflict = assertInstanceOf(ResponseStatusException.class, failure.getCause());
                assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
            } finally {
                allowFirstCommit.countDown();
            }
        }

        assertEquals("ACCEPTED", persistedStatus(first));
        assertEquals("PENDING", persistedStatus(second));
        assertEquals(availabilityAfterReservation(), availability(shared));
        assertEquals(availabilityAfterReservation(), availability(firstTarget));
        assertEquals(List.of(initial), availability(secondTarget));
    }

    @Test
    void rollsBackBothHomesAndRequestStatusIfAcceptanceFailsAfterFlush() {
        TestHome requester = createHome();
        TestHome target = createHome();
        long request = createRequest(requester, target, start);
        var failure = new IllegalStateException("Response mapping failed");
        doAnswer(invocation -> {
            assertEquals("ACCEPTED", persistedStatus(request));
            assertEquals(availabilityAfterReservation(), availability(requester));
            assertEquals(availabilityAfterReservation(), availability(target));
            throw failure;
        }).when(homeService).getHomeById(target.id());

        assertSame(failure, assertThrows(IllegalStateException.class, () -> acceptAs(request, target)));

        assertEquals("PENDING", persistedStatus(request));
        assertEquals(List.of(initial), availability(requester));
        assertEquals(List.of(initial), availability(target));
    }

    private SwapRequestResponse acceptAs(long requestId, TestHome recipient) {
        return asParticipant(recipient, () -> service.acceptSwapRequest(requestId));
    }

    @Test
    void concurrentConfirmationsPersistBothParticipantsAndCompleteTheSwap() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();
        long requestId = createPastAcceptedRequest(requester, target);
        var firstFlushed = new CountDownLatch(1);
        var allowFirstCommit = new CountDownLatch(1);
        int[] firstPid = new int[1];
        doAnswer(invocation -> {
            if (firstFlushed.getCount() > 0) {
                firstPid[0] = jdbc.queryForObject("SELECT pg_backend_pid()", Integer.class);
                firstFlushed.countDown();
                await(allowFirstCommit);
            }
            return invocation.callRealMethod();
        }).when(homeService).getHomeById(requester.id());

        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> asParticipant(requester, () -> service.confirmSwapCompletion(requestId)));
            try {
                await(firstFlushed);
                var second = executor.submit(() -> asParticipant(target, () -> service.confirmSwapCompletion(requestId)));
                awaitBlockedTransaction(firstPid[0]);
                allowFirstCommit.countDown();

                SwapRequestResponse firstResponse = first.get(10, TimeUnit.SECONDS);
                assertEquals(SwapRequestResponse.StatusEnum.ACCEPTED, firstResponse.getStatus());
                assertTrue(firstResponse.getRequesterConfirmedCompletion());
                assertFalse(firstResponse.getTargetConfirmedCompletion());
                assertEquals(SwapRequestResponse.StatusEnum.COMPLETED, second.get(10, TimeUnit.SECONDS).getStatus());
            } finally {
                allowFirstCommit.countDown();
            }
        }

        SwapRequestResponse reloaded = asParticipant(requester, () -> service.getSwapRequestById(requestId));
        assertEquals(SwapRequestResponse.StatusEnum.COMPLETED, reloaded.getStatus());
        assertTrue(reloaded.getRequesterConfirmedCompletion());
        assertTrue(reloaded.getTargetConfirmedCompletion());
    }

    @Test
    void completionEndpointExposesParticipantProgressAndPreservesReservationHistory() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();
        TestHome outsider = createHome();
        long requestId = createPastAcceptedRequest(requester, target);
        String path = "/api/v1/swap-requests/" + requestId;
        String requesterAuth = authorization(requester);
        String targetAuth = authorization(target);
        String outsiderAuth = authorization(outsider);

        mvc.perform(post(path + "/complete").header("Authorization", outsiderAuth))
                .andExpect(status().isForbidden());
        mvc.perform(post(path + "/complete").header("Authorization", targetAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.targetConfirmedCompletion").value(true))
                .andExpect(jsonPath("$.requesterConfirmedCompletion").value(false));
        mvc.perform(post(path + "/complete").header("Authorization", requesterAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));
        mvc.perform(get("/api/v1/homes/{homeId}/reserved-dates", target.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].endDate").value(LocalDate.now().minusDays(1).toString()));
        mvc.perform(get(path).header("Authorization", targetAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.requesterConfirmedCompletion").value(true))
                .andExpect(jsonPath("$.targetConfirmedCompletion").value(true));
    }

    @Test
    void withdrawingHomePreservesReviewedSwapAndAllowsCompletion() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();
        long requestId = createPastAcceptedRequest(requester, target);
        String swapPath = "/api/v1/swap-requests/" + requestId;
        String requesterAuth = authorization(requester);
        String targetAuth = authorization(target);
        String reviewBody = "{\"rating\":5}";

        mvc.perform(post(swapPath + "/reviews").header("Authorization", requesterAuth)
                        .contentType(MediaType.APPLICATION_JSON).content(reviewBody))
                .andExpect(status().isConflict());
        jdbc.update("""
                INSERT INTO reviews (swap_request_id, reviewer_id, reviewed_user_id, rating)
                VALUES (?, ?, ?, 4)
                """, requestId, requester.ownerId(), target.ownerId());

        mvc.perform(delete("/api/v1/homes/{homeId}", target.id()).header("Authorization", targetAuth))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/homes/{homeId}", target.id()).header("Authorization", requesterAuth))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/homes/mine").header("Authorization", targetAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/v1/users/{userId}/reviews", target.ownerId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewCount").value(1))
                .andExpect(jsonPath("$.averageRating").value(4.0))
                .andExpect(jsonPath("$.reviews[0].swapRequestId").value(requestId));
        mvc.perform(get(swapPath).header("Authorization", requesterAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetHome.id").value(target.id()));

        mvc.perform(post(swapPath + "/complete").header("Authorization", requesterAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
        mvc.perform(post(swapPath + "/complete").header("Authorization", targetAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));
        mvc.perform(post(swapPath + "/reviews").header("Authorization", targetAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":5.9}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(swapPath + "/reviews").header("Authorization", targetAuth)
                        .contentType(MediaType.APPLICATION_JSON).content(reviewBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5));
    }

    @Test
    void pendingRequestsForWithdrawnHomesDoNotCountAgainstTheLimit() throws Exception {
        TestHome requester = createHome();
        TestHome oldRequester = createHome(requester.ownerId(), requester.email());
        TestHome activeTarget = createHome();
        TestHome oldTarget = createHome();
        TestHome newTarget = createHome();
        TestHome anotherTarget = createHome();
        long oldRequesterSwap = createRequest(oldRequester, activeTarget, start);
        long oldTargetSwap = createRequest(requester, oldTarget, start);
        for (int i = 0; i < SwapRequestService.MAX_PENDING_REQUESTS - 1; i++) {
            createRequest(requester, activeTarget, start);
        }

        mvc.perform(delete("/api/v1/homes/{homeId}", oldRequester.id())
                        .header("Authorization", authorization(requester)))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/v1/homes/{homeId}", oldTarget.id())
                        .header("Authorization", authorization(oldTarget)))
                .andExpect(status().isNoContent());

        mvc.perform(post("/api/v1/swap-requests").header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON).content(swapRequestBody(requester, newTarget)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/swap-requests").header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON).content(swapRequestBody(requester, anotherTarget)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("You can have at most 10 pending swap requests at a time"));
        assertEquals("PENDING", persistedStatus(oldRequesterSwap));
        assertEquals("PENDING", persistedStatus(oldTargetSwap));
    }

    @Test
    void listingKeepsOtherHomesWhenOneIsWithdrawnDuringPhotoLookup() throws Exception {
        TestHome withdrawing = createHome();
        TestHome active = createHome();
        jdbc.update("""
                INSERT INTO home_photos (home_id, file_name, content_type)
                VALUES (?, 'withdrawn.jpg', 'image/jpeg')
                """, withdrawing.id());

        try (var executor = Executors.newSingleThreadExecutor()) {
            doAnswer(invocation -> {
                executor.submit(() -> jdbc.update("UPDATE homes SET archived = true WHERE id = ?", withdrawing.id()))
                        .get(10, TimeUnit.SECONDS);
                return invocation.callRealMethod();
            }).when(homePhotoService).findPrimaryListedHomePhoto(withdrawing.id());

            mvc.perform(get("/api/v1/homes"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == %s)]".formatted(active.id())).isNotEmpty())
                    .andExpect(jsonPath("$[?(@.id == %s && @.primaryPhotoUrl != null)]"
                            .formatted(withdrawing.id())).isEmpty());
        }
    }

    private String swapRequestBody(TestHome requester, TestHome target) {
        return swapRequestBody(requester, target, 1);
    }

    private String swapRequestBody(TestHome requester, TestHome target, int guestCount) {
        return """
                {"requesterHomeId":%d,"targetHomeId":%d,"startDate":"%s","guestCount":%d}
                """.formatted(requester.id(), target.id(), start, guestCount);
    }

    private long createPastAcceptedRequest(TestHome requester, TestHome target) {
        long requestId = createRequest(requester, target, LocalDate.now().minusDays(7));
        jdbc.update("UPDATE swap_requests SET status = 'ACCEPTED' WHERE id = ?", requestId);
        return requestId;
    }

    private long openConversation(TestHome sender, TestHome recipient) throws Exception {
        String response = mvc.perform(post("/api/v1/conversations/with/{id}", recipient.ownerId())
                        .header("Authorization", authorization(sender)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).get("id").asLong();
    }

    private String authorization(TestHome home) {
        User user = new User();
        user.setId(home.ownerId());
        user.setEmail(home.email());
        return "Bearer " + jwtService.generateToken(user);
    }

    private SwapRequestResponse asParticipant(TestHome home, Supplier<SwapRequestResponse> action) {
        var principal = new UserPrincipal(home.ownerId(),home.email(),"", true,List.of()); 
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
        try {
            return action.get();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private TestHome createHome() {
        String email = "swap-test-" + UUID.randomUUID() + "@example.test";
        long ownerId = jdbc.queryForObject("""
        INSERT INTO users (email, password_hash, email_verified)
        VALUES (?, 'unused', true)
        RETURNING id
        """, Long.class, email);
        return createHome(ownerId, email);
    }

    private TestHome createHome(long ownerId, String email) {
        long homeId = jdbc.queryForObject("""
                INSERT INTO homes (owner_id, title, city, county, address, description, housing_type, guest_capacity)
                VALUES (?, 'Test home', 'Cluj-Napoca', 'CJ', 'Test address', 'Test description', 'Apartment', 2)
                RETURNING id
                """, Long.class, ownerId);
        var home = new TestHome(homeId, ownerId, email);
        homes.add(home);
        jdbc.update("INSERT INTO home_availabilities (home_id, start_date, end_date) VALUES (?, ?, ?)",
                homeId, initial.start(), initial.end());
        return home;
    }

    private long createRequest(TestHome requester, TestHome target, LocalDate firstDay) {
        return jdbc.queryForObject("""
                INSERT INTO swap_requests (requester_home_id, target_home_id, start_date, end_date)
                VALUES (?, ?, ?, ?) RETURNING id
                """, Long.class, requester.id(), target.id(), firstDay, firstDay.plusDays(6));
    }

    private String persistedStatus(long requestId) {
        return jdbc.queryForObject("SELECT status FROM swap_requests WHERE id = ?", String.class, requestId);
    }

    private List<Period> availability(TestHome home) {
        return jdbc.query("""
                SELECT start_date, end_date FROM home_availabilities WHERE home_id = ? ORDER BY start_date
                """, (row, index) -> new Period(
                row.getObject("start_date", LocalDate.class), row.getObject("end_date", LocalDate.class)), home.id());
    }

    private List<Period> availabilityAfterReservation() {
        return List.of(
                new Period(initial.start(), start.minusDays(1)),
                new Period(end.plusDays(1), initial.end()));
    }

    private void awaitBlockedTransaction(int blockingPid) throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        while (System.nanoTime() < deadline) {
            if (Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE ? = ANY(pg_blocking_pids(pid)))
                    """, Boolean.class, blockingPid))) {
                return;
            }
            Thread.sleep(25);
        }
        fail("The second transaction did not wait for the first transaction");
    }

    private static void await(CountDownLatch latch) throws InterruptedException {
        if (!latch.await(10, TimeUnit.SECONDS)) {
            fail("Timed out waiting for the concurrent request");
        }
    }

    private record TestHome(long id, long ownerId, String email) {}

    private record Period(LocalDate start, LocalDate end) {}

    @Test
    void unverifiedUserCannotCreateSwapRequest() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();

        jdbc.update(
            "UPDATE users SET email_verified = false WHERE id = ?",
            requester.ownerId());

        mvc.perform(post("/api/v1/swap-requests")
                    .header("Authorization", authorization(requester))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(swapRequestBody(requester, target)))
            .andExpect(status().isForbidden());
    }

    @Test
    void persistsAndValidatesGuestCountAndKeepsLegacyRecordsCompatible() throws Exception {
        TestHome requester = createHome();
        TestHome target = createHome();

        mvc.perform(post("/api/v1/swap-requests")
                        .header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"requesterHomeId":%d,"targetHomeId":%d,"startDate":"%s"}
                                """.formatted(requester.id(), target.id(), start)))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/swap-requests")
                        .header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(swapRequestBody(requester, target, 0)))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/swap-requests")
                        .header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(swapRequestBody(requester, target, 3)))
                .andExpect(status().isBadRequest());

        String created = mvc.perform(post("/api/v1/swap-requests")
                        .header("Authorization", authorization(requester))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(swapRequestBody(requester, target, 2)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.guestCount").value(2))
                .andReturn()
                .getResponse()
                .getContentAsString();
        long createdId = objectMapper.readTree(created).get("id").asLong();

        assertEquals(
                2,
                jdbc.queryForObject(
                        "SELECT guest_count FROM swap_requests WHERE id = ?", Integer.class, createdId));

        mvc.perform(get("/api/v1/swap-requests/received").header("Authorization", authorization(target)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(createdId))
                .andExpect(jsonPath("$[0].guestCount").value(2));

        mvc.perform(get("/api/v1/swap-requests/{id}", createdId).header("Authorization", authorization(requester)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guestCount").value(2));

        TestHome legacyTarget = createHome();
        long legacyId = createRequest(requester, legacyTarget, start);
        mvc.perform(get("/api/v1/swap-requests/{id}", legacyId).header("Authorization", authorization(legacyTarget)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guestCount").value(1));
    }
}
