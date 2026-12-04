package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.fail;
import static org.mockito.Mockito.doAnswer;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.model.SwapRequestResponse;
import ubb.inothershoes.security.UserPrincipal;

@EnabledIfEnvironmentVariable(named = "SWAP_TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(properties = {
        "spring.datasource.url=${SWAP_TEST_DB_URL}",
        "spring.datasource.username=${SWAP_TEST_DB_USER}",
        "spring.datasource.password=${SWAP_TEST_DB_PASS}",
        "spring.jpa.show-sql=false"
})
class SwapRequestServiceIntegrationTest {

    @Autowired private SwapRequestService service;
    @Autowired private JdbcTemplate jdbc;
    @SpyBean private HomeService homeService;

    private final List<TestHome> homes = new ArrayList<>();
    private final LocalDate start = LocalDate.now().plusDays(14);
    private final LocalDate end = start.plusDays(6);
    private final Period initial = new Period(start.minusDays(4), end.plusDays(6));

    @AfterEach
    void cleanUp() {
        for (TestHome home : homes) {
            jdbc.update("DELETE FROM homes WHERE id = ?", home.id());
            jdbc.update("DELETE FROM users WHERE id = ?", home.ownerId());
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

        assertEquals("ACCEPTED", status(first));
        assertEquals("PENDING", status(second));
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
            assertEquals("ACCEPTED", status(request));
            assertEquals(availabilityAfterReservation(), availability(requester));
            assertEquals(availabilityAfterReservation(), availability(target));
            throw failure;
        }).when(homeService).getHomeById(target.id());

        assertSame(failure, assertThrows(IllegalStateException.class, () -> acceptAs(request, target)));

        assertEquals("PENDING", status(request));
        assertEquals(List.of(initial), availability(requester));
        assertEquals(List.of(initial), availability(target));
    }

    private SwapRequestResponse acceptAs(long requestId, TestHome recipient) {
        var principal = new UserPrincipal(recipient.ownerId(), recipient.email(), "",true, List.of());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
        try {
            return service.acceptSwapRequest(requestId);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private TestHome createHome() {
        String email = "swap-test-" + UUID.randomUUID() + "@example.test";
        long ownerId = jdbc.queryForObject("""
                INSERT INTO users (email, password_hash) VALUES (?, 'unused') RETURNING id
                """, Long.class, email);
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

    private String status(long requestId) {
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
        fail("The second acceptance did not wait for the first transaction");
    }

    private static void await(CountDownLatch latch) throws InterruptedException {
        if (!latch.await(10, TimeUnit.SECONDS)) {
            fail("Timed out waiting for the concurrent acceptance");
        }
    }

    private record TestHome(long id, long ownerId, String email) {}

    private record Period(LocalDate start, LocalDate end) {}
}
