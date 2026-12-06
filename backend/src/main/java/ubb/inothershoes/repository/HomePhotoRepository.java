package ubb.inothershoes.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import ubb.inothershoes.entity.HomePhoto;

public interface HomePhotoRepository extends JpaRepository<HomePhoto, Long> {

  List<HomePhoto> findByHomeIdOrderByDisplayOrderAscIdAsc(Long homeId);

  Optional<HomePhoto> findFirstByHome_IdAndHome_ArchivedFalseOrderByDisplayOrderAscIdAsc(Long homeId);

  long countByHomeId(Long homeId);
}
