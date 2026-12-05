package ubb.inothershoes.repository;

import jakarta.persistence.LockModeType;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.EmailVerificationToken;

public interface EmailVerificationTokenRepository
    extends JpaRepository<EmailVerificationToken, Long> {

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT t FROM EmailVerificationToken t WHERE t.tokenHash = :tokenHash")
  Optional<EmailVerificationToken> findByTokenHashForUpdate(
      @Param("tokenHash") String tokenHash);

  List<EmailVerificationToken> findAllByUser_IdAndUsedAtIsNull(Long userId);

  long countByUser_IdAndCreatedAtAfter(Long userId, OffsetDateTime createdAt);
}
