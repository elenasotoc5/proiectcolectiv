package ubb.inothershoes.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.SwapRequest;
import ubb.inothershoes.entity.SwapRequestStatus;

public interface SwapRequestRepository extends JpaRepository<SwapRequest, Long> {

    List<SwapRequest> findByRequesterHome_Owner_IdOrderByCreatedAtDesc(Long ownerId);

    List<SwapRequest> findByTargetHome_Owner_IdOrderByCreatedAtDesc(Long ownerId);

    boolean existsByRequesterHome_IdAndTargetHome_IdAndStatus(
            Long requesterHomeId, Long targetHomeId, SwapRequestStatus status);

    @Query("""
      SELECT COUNT(r) FROM SwapRequest r
      WHERE r.requesterHome.owner.id = :ownerId AND r.status = :status
      AND r.requesterHome.archived = false AND r.targetHome.archived = false
      """)
    long countActiveByRequesterAndStatus(@Param("ownerId") Long ownerId, @Param("status") SwapRequestStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM SwapRequest r WHERE r.id = :requestId")
    Optional<SwapRequest> findByIdForUpdate(@Param("requestId") Long requestId);

    @Query("""
      SELECT r FROM SwapRequest r
      WHERE r.status IN :statuses
      AND (r.requesterHome.id = :homeId OR r.targetHome.id = :homeId)
      ORDER BY r.startDate ASC
      """)
    List<SwapRequest> findReservationsForHome(
            @Param("homeId") Long homeId,
            @Param("statuses") Collection<SwapRequestStatus> statuses);

    @Query("""
      SELECT COUNT(r) > 0 FROM SwapRequest r
      WHERE r.status IN :statuses
      AND (r.requesterHome.id IN :homeIds OR r.targetHome.id IN :homeIds)
      AND r.startDate <= :endDate
      AND r.endDate >= :startDate
      """)
    boolean existsConflictingReservation(
            @Param("homeIds") List<Long> homeIds,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("statuses") Collection<SwapRequestStatus> statuses);
}
