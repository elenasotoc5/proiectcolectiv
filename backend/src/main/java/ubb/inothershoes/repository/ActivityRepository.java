package ubb.inothershoes.repository;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ubb.inothershoes.entity.Activity;

public interface ActivityRepository extends JpaRepository<Activity, Long> {

  List<Activity> findByUserIdOrderByIdAsc(Long userId);

  @Query("SELECT a FROM Activity a WHERE a.user.id IN :userIds ORDER BY a.id ASC")
  List<Activity> findByUserIdIn(@Param("userIds") Collection<Long> userIds);
}
