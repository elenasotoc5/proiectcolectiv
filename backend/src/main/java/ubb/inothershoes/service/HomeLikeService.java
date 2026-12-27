package ubb.inothershoes.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Home;
import ubb.inothershoes.entity.HomeLike;
import ubb.inothershoes.entity.NotificationType;
import ubb.inothershoes.model.HomeLikeResult;
import ubb.inothershoes.model.HomeResponse;
import ubb.inothershoes.model.MutualHomeMatch;
import ubb.inothershoes.repository.HomeLikeRepository;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
public class HomeLikeService {
    private final HomeLikeRepository homeLikeRepository;
    private final HomeRepository homeRepository;
    private final UserRepository userRepository;
    private final HomeService homeService;
    private final NotificationService notifications;

    public HomeLikeService(HomeLikeRepository homeLikeRepository, HomeRepository homeRepository,
                           UserRepository userRepository, HomeService homeService, NotificationService notifications) {
        this.notifications = notifications;
        this.homeLikeRepository = homeLikeRepository;
        this.homeRepository = homeRepository;
        this.userRepository = userRepository;
        this.homeService = homeService;
    }

    private Long authenticatedUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal)
                || principal.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getId();
    }

    @Transactional
    public Optional<HomeLikeResult> likeHome(Long homeId) {
        Long userId = authenticatedUserId();
        Home target = homeRepository.findById(homeId).filter(home -> !home.isArchived()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Home not found"));
        Long ownerId = target.getOwner().getId();
        if (ownerId.equals(userId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot like your own home");
        }
        userRepository.lockLikeParticipants(userId, ownerId);
        Home home = homeRepository.findActiveByIdForUpdate(homeId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Home not found"));
        if (homeLikeRepository.findByUser_IdAndHome_Id(userId, homeId).isPresent()) {
            return Optional.empty();
        }
        HomeLike like = new HomeLike();
        like.setUser(userRepository.getReferenceById(userId));
        like.setHome(home);
        homeLikeRepository.saveAndFlush(like);
        notifications.create(ownerId, NotificationType.HOME_LIKED, like.getId().toString(), homeId, home.getTitle());

        HomeLikeResult result = new HomeLikeResult();
        for (HomeLike reciprocal : homeLikeRepository.findByUser_IdAndHome_Owner_IdAndHome_ArchivedFalseOrderById(ownerId, userId)) {
            if (homeLikeRepository.insertMutualMatch(like.getId(), reciprocal.getId()) != 1) {
                continue;
            }
            String pair = Math.min(like.getId(), reciprocal.getId()) + ":" + Math.max(like.getId(), reciprocal.getId());
            Home otherHome = reciprocal.getHome();
            notifications.create(userId, NotificationType.MUTUAL_MATCH, pair, homeId, home.getTitle());
            notifications.create(ownerId, NotificationType.MUTUAL_MATCH, pair, otherHome.getId(), otherHome.getTitle());
            if (result.getMatch() == null) {
                result.setMatch(new MutualHomeMatch()
                        .yourHome(homeService.getHomeById(reciprocal.getHome().getId()))
                        .matchedHome(homeService.getHomeById(homeId)));
            }
        }
        return Optional.of(result);
    }

    @Transactional
    public void unlikeHome(Long homeId) {
        Long userId = authenticatedUserId();
        homeRepository.findById(homeId).ifPresent(home -> {
            userRepository.lockLikeParticipants(userId, home.getOwner().getId());
            homeLikeRepository.findByUser_IdAndHome_Id(userId, homeId)
                    .ifPresent(homeLikeRepository::delete);
        });
    }

    @Transactional(readOnly = true)
    public List<HomeResponse> getMutualMatches() {
        return homeLikeRepository.findMutualMatchHomeIds(authenticatedUserId()).stream()
                .map(homeService::getHomeById)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HomeResponse> getMyLikedHomes() {
        Long userId = authenticatedUserId();
        List<HomeResponse> homes = new ArrayList<>();
        for (HomeLike like : homeLikeRepository.findByUser_IdOrderByIdDesc(userId)) {
            if (!like.getHome().isArchived()) {
                homes.add(homeService.getHomeById(like.getHome().getId()));
            }
        }
        return homes;
    }
}
