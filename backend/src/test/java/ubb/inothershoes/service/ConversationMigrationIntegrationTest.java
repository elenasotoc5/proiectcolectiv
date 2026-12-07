package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Properties;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@EnabledIfEnvironmentVariable(named = "SWAP_TEST_DB_URL", matches = "jdbc:postgresql:.+")
class ConversationMigrationIntegrationTest {

  @Test
  void mergesReversedPairsAndPreservesAllMessageFieldsAndChronologicalOrder() {
    String schema = "conversation_test_" + UUID.randomUUID().toString().replace("-", "");
    DriverManagerDataSource dataSource = new DriverManagerDataSource(
        System.getenv("SWAP_TEST_DB_URL"),
        System.getenv("SWAP_TEST_DB_USER"),
        System.getenv("SWAP_TEST_DB_PASS"));
    try {
      Flyway.configure().dataSource(dataSource).schemas(schema).target("23").load().migrate();
      Properties connectionProperties = new Properties();
      connectionProperties.setProperty("currentSchema", schema);
      dataSource.setConnectionProperties(connectionProperties);
      JdbcTemplate jdbc = new JdbcTemplate(dataSource);
      long ana = insertUser(jdbc, "ana@example.test");
      long mihai = insertUser(jdbc, "mihai@example.test");
      long ion = insertUser(jdbc, "ion@example.test");
      long anaHome = insertHome(jdbc, ana);
      long secondAnaHome = insertHome(jdbc, ana);
      long mihaiHome = insertHome(jdbc, mihai);
      long ionHome = insertHome(jdbc, ion);
      long firstSwap = insertSwap(jdbc, anaHome, mihaiHome);
      long secondSwap = insertSwap(jdbc, mihaiHome, secondAnaHome);
      long unrelatedSwap = insertSwap(jdbc, anaHome, ionHome);
      long first = insertConversation(jdbc, firstSwap);
      long duplicate = insertConversation(jdbc, secondSwap);
      long unrelated = insertConversation(jdbc, unrelatedSwap);
      insertMessage(jdbc, first, ana, "Second", "2026-01-02T10:00:00Z");
      insertMessage(jdbc, duplicate, mihai, "First", "2026-01-02T09:00:00Z");
      insertMessage(jdbc, duplicate, mihai, "Third", "2026-01-02T10:00:00Z");
      insertMessage(jdbc, unrelated, ion, "Other conversation", "2026-01-02T11:00:00Z");
      List<StoredMessage> history = messages(jdbc, first, duplicate);
      List<StoredMessage> unrelatedHistory = messages(jdbc, unrelated, unrelated);

      Flyway.configure().dataSource(dataSource).schemas(schema).load().migrate();

      assertEquals(List.of(first), jdbc.queryForList(
          "SELECT id FROM conversations WHERE first_user_id = ? AND second_user_id = ?",
          Long.class, ana, mihai));
      assertEquals(history, messages(jdbc, first, first));
      assertEquals(List.of("First", "Second", "Third"), history.stream().map(StoredMessage::content).toList());
      assertEquals(unrelatedHistory, messages(jdbc, unrelated, unrelated));
      assertEquals(4, jdbc.queryForObject("SELECT count(*) FROM messages", Integer.class));
      assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
          "INSERT INTO conversations (first_user_id, second_user_id) VALUES (?, ?)", ana, mihai));
      assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
          "INSERT INTO conversations (first_user_id, second_user_id) VALUES (?, ?)", mihai, ana));

      jdbc.update("DELETE FROM swap_requests WHERE id IN (?, ?)", firstSwap, secondSwap);
      assertEquals(history, messages(jdbc, first, first));
    } finally {
      new JdbcTemplate(dataSource).execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    }
  }

  private static List<StoredMessage> messages(JdbcTemplate jdbc, long first, long second) {
    return jdbc.query("""
        SELECT id, sender_id, content, created_at FROM messages
        WHERE conversation_id IN (?, ?)
        ORDER BY created_at, id
        """, (row, index) -> new StoredMessage(
        row.getLong("id"), row.getLong("sender_id"), row.getString("content"),
        row.getObject("created_at", OffsetDateTime.class)), first, second);
  }

  private static long insertUser(JdbcTemplate jdbc, String email) {
    return jdbc.queryForObject(
        "INSERT INTO users (email, password_hash) VALUES (?, 'unused') RETURNING id", Long.class, email);
  }

  private static long insertHome(JdbcTemplate jdbc, long userId) {
    return jdbc.queryForObject("""
        INSERT INTO homes (owner_id, title, city, county, address, description, housing_type, guest_capacity)
        VALUES (?, 'Test home', 'Cluj-Napoca', 'CJ', 'Test address', 'Test description', 'Apartment', 2)
        RETURNING id
        """, Long.class, userId);
  }

  private static long insertSwap(JdbcTemplate jdbc, long requester, long target) {
    return jdbc.queryForObject("""
        INSERT INTO swap_requests (requester_home_id, target_home_id, start_date, end_date)
        VALUES (?, ?, CURRENT_DATE, CURRENT_DATE + 6) RETURNING id
        """, Long.class, requester, target);
  }

  private static long insertConversation(JdbcTemplate jdbc, long swapId) {
    return jdbc.queryForObject(
        "INSERT INTO conversations (swap_request_id) VALUES (?) RETURNING id", Long.class, swapId);
  }

  private static void insertMessage(JdbcTemplate jdbc, long conversationId, long senderId, String content, String date) {
    jdbc.update("INSERT INTO messages (conversation_id, sender_id, content, created_at) VALUES (?, ?, ?, ?)",
        conversationId, senderId, content, OffsetDateTime.parse(date));
  }

  private record StoredMessage(long id, long senderId, String content, OffsetDateTime createdAt) {}
}
