package ubb.inothershoes.service;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Home;
import ubb.inothershoes.entity.HomeAvailability;
import ubb.inothershoes.entity.SwapRequest;
import ubb.inothershoes.entity.NotificationType;
import ubb.inothershoes.entity.SwapRequestStatus;
import ubb.inothershoes.exception.ApiException;
import ubb.inothershoes.model.CreateSwapRequestRequest;
import ubb.inothershoes.model.ErrorResponse;
import ubb.inothershoes.model.SwapRequestResponse;
import ubb.inothershoes.repository.ConversationRepository;
import ubb.inothershoes.repository.HomeAvailabilityRepository;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.SwapRequestRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
public class SwapRequestService {

    static final int MAX_PENDING_REQUESTS = 10;

    private final SwapRequestRepository swapRequestRepository;
    private final HomeRepository homeRepository;
    private final HomeAvailabilityRepository availabilityRepository;
    private final HomeService homeService;
    private final ConversationRepository conversationRepository;
    private final NotificationService notifications;

    public SwapRequestService(
            SwapRequestRepository swapRequestRepository,
            HomeRepository homeRepository,
            HomeAvailabilityRepository availabilityRepository,
            HomeService homeService,
            ConversationRepository conversationRepository,
            NotificationService notifications) {
        this.notifications = notifications;
        this.swapRequestRepository = swapRequestRepository;
        this.homeRepository = homeRepository;
        this.availabilityRepository = availabilityRepository;
        this.homeService = homeService;
        this.conversationRepository = conversationRepository;
    }

    @Transactional(readOnly = true)
    public List<SwapRequestResponse> getSentSwapRequests() {
        Long userId = authenticatedUserId();
        return swapRequestRepository.findByRequesterHome_Owner_IdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SwapRequestResponse> getReceivedSwapRequests() {
        Long userId = authenticatedUserId();
        return swapRequestRepository.findByTargetHome_Owner_IdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SwapRequestResponse getSwapRequestById(Long swapRequestId) {
        Long userId = authenticatedUserId();
        return swapRequestRepository
                .findById(swapRequestId)
                .filter(
                        r ->
                                r.getRequesterHome().getOwner().getId().equals(userId)
                                        || r.getTargetHome().getOwner().getId().equals(userId))
                .map(this::toResponse)
                .orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Swap request not found"));
    }

    @Transactional
    public SwapRequestResponse createSwapRequest(CreateSwapRequestRequest request) {
        Long userId = authenticatedUserId();
        requireVerifiedEmail();
        LocalDate startDate = request.getStartDate();
        LocalDate endDate = startDate.plusDays(SwapRequest.SWAP_DAYS - 1L);

        if (startDate.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Start date cannot be in the past");
        }

        Long requesterHomeId = request.getRequesterHomeId();
        Long targetHomeId = request.getTargetHomeId();
        boolean requesterFirst = requesterHomeId <= targetHomeId;
        Home firstHome = findActiveHomeForUpdate(requesterFirst ? requesterHomeId : targetHomeId);
        Home secondHome = findActiveHomeForUpdate(requesterFirst ? targetHomeId : requesterHomeId);
        Home requesterHome = requesterFirst ? firstHome : secondHome;
        Home targetHome = requesterFirst ? secondHome : firstHome;

        if (!requesterHome.getOwner().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You can only offer a home that you own");
        }
        if (targetHome.getOwner().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "You cannot request a swap with your own home");
        }
        if (!isAvailable(requesterHome.getId(), startDate, endDate)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Your home is not available for the selected period");
        }
        if (!isAvailable(targetHome.getId(), startDate, endDate)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The requested home is not available for the selected period");
        }
        if (swapRequestRepository.existsConflictingReservation(
                List.of(requesterHome.getId(), targetHome.getId()),
                startDate,
                endDate,
                SwapRequestStatus.RESERVED_STATUSES)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "One of the homes is already reserved for these dates");
        }

        if (swapRequestRepository.existsByRequesterHome_IdAndTargetHome_IdAndStatus(
                requesterHome.getId(), targetHome.getId(), SwapRequestStatus.PENDING)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "You already have a pending request for this home");
        }
        if (swapRequestRepository.countActiveByRequesterAndStatus(
                userId, SwapRequestStatus.PENDING)
                >= MAX_PENDING_REQUESTS) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You can have at most " + MAX_PENDING_REQUESTS + " pending swap requests at a time");
        }

        SwapRequest swapRequest = new SwapRequest();
        swapRequest.setRequesterHome(requesterHome);
        swapRequest.setTargetHome(targetHome);
        swapRequest.setStartDate(startDate);
        swapRequest.setEndDate(endDate);
        swapRequest.setStatus(SwapRequestStatus.PENDING);

        SwapRequest saved = swapRequestRepository.save(swapRequest);

        conversationRepository.insertIfMissing(userId, targetHome.getOwner().getId());
        notifications.create(targetHome.getOwner().getId(), NotificationType.SWAP_RECEIVED,
                String.valueOf(saved.getId()), saved.getId(), targetHome.getTitle());

        return toResponse(saved);
    }

    @Transactional
    public SwapRequestResponse acceptSwapRequest(Long requestId) {
        return respondToSwapRequest(requestId, true);
    }

    @Transactional
    public SwapRequestResponse rejectSwapRequest(Long requestId) {
        return respondToSwapRequest(requestId, false);
    }

    @Transactional
    public SwapRequestResponse confirmSwapCompletion(Long requestId) {
        Long userId = authenticatedUserId();
        SwapRequest request = findSwapForUpdate(requestId);
        boolean requester = isRequester(request, userId);

        if (request.getStatus() == SwapRequestStatus.COMPLETED) {
            return toResponse(request);
        }
        if (!isCompletionEligible(request)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Only accepted swaps past their end date can be confirmed");
        }
        if (requester ? request.isRequesterConfirmedCompletion() : request.isTargetConfirmedCompletion()) {
            return toResponse(request);
        }

        if (requester) {
            request.setRequesterConfirmedCompletion(true);
        } else {
            request.setTargetConfirmedCompletion(true);
        }
        if (request.isRequesterConfirmedCompletion() && request.isTargetConfirmedCompletion()) {
            request.setStatus(SwapRequestStatus.COMPLETED);
        }
        return toResponse(swapRequestRepository.saveAndFlush(request));
    }

    private SwapRequest findSwapForUpdate(Long requestId) {
        return swapRequestRepository.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Swap request not found"));
    }

    private boolean isRequester(SwapRequest request, Long userId) {
        if (request.getRequesterHome().getOwner().getId().equals(userId)) {
            return true;
        }
        if (request.getTargetHome().getOwner().getId().equals(userId)) {
            return false;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only swap participants can perform this action");
    }

    private boolean isCompletionEligible(SwapRequest request) {
        return request.getStatus() == SwapRequestStatus.ACCEPTED
                && request.getEndDate().isBefore(LocalDate.now());
    }

    @Transactional
    public SwapRequestResponse cancelSwapRequest(Long requestId) {
        Long userId = authenticatedUserId();
        SwapRequest request = findSwapForUpdate(requestId);

        if (!request.getRequesterHome().getOwner().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the requester can cancel a swap request");
        }

        if (request.getStatus() != SwapRequestStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending swap requests can be cancelled");
        }

        request.setStatus(SwapRequestStatus.CANCELLED);
        return toResponse(swapRequestRepository.saveAndFlush(request));
    }

    private SwapRequestResponse respondToSwapRequest(Long requestId, boolean accept) {
        Long userId = authenticatedUserId();
        SwapRequest request = findSwapForUpdate(requestId);

        if (!request.getTargetHome().getOwner().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the recipient can respond to a swap request");
        }

        if (request.getStatus() != SwapRequestStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending swap requests can be processed");
        }

        if (accept) {
            List<Long> homeIds = Stream.of(
                            request.getRequesterHome().getId(),
                            request.getTargetHome().getId())
                    .sorted()
                    .toList();

            for (Long homeId : homeIds) {
                homeRepository.findActiveByIdForUpdate(homeId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.CONFLICT, "One of the homes is no longer listed"));
            }

            if (request.getStartDate().isBefore(LocalDate.now())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The exchange start date is in the past");
            }

            for (Long homeId : homeIds) {
                if (!isAvailable(homeId, request.getStartDate(), request.getEndDate())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "A home is no longer available for these dates");
                }
            }

            if (swapRequestRepository.existsConflictingReservation(
                    homeIds,
                    request.getStartDate(),
                    request.getEndDate(),
                    SwapRequestStatus.RESERVED_STATUSES)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "One of the homes is already reserved for these dates");
            }

            reserveHomeAvailability(request.getRequesterHome(), request.getStartDate(), request.getEndDate());
            reserveHomeAvailability(request.getTargetHome(), request.getStartDate(), request.getEndDate());
            request.setStatus(SwapRequestStatus.ACCEPTED);
        } else {
            request.setStatus(SwapRequestStatus.REJECTED);
        }

        SwapRequest saved = swapRequestRepository.saveAndFlush(request);
        notifications.create(request.getRequesterHome().getOwner().getId(),
                accept ? NotificationType.SWAP_ACCEPTED : NotificationType.SWAP_REJECTED,
                requestId.toString(), requestId, request.getTargetHome().getTitle());
        return toResponse(saved);
    }

    private void reserveHomeAvailability(Home home, LocalDate startDate, LocalDate endDate) {
        List<HomeAvailability> periods = availabilityRepository.findOverlappingPeriods(
                home.getId(), startDate, endDate);

        for (HomeAvailability period : periods) {
            LocalDate originalStart = period.getStartDate();
            LocalDate originalEnd = period.getEndDate();

            if (!originalStart.isBefore(startDate) && !originalEnd.isAfter(endDate)) {
                availabilityRepository.delete(period);
            } else if (originalStart.isBefore(startDate) && originalEnd.isAfter(endDate)) {
                period.setEndDate(startDate.minusDays(1));
                availabilityRepository.save(period);

                HomeAvailability remainder = new HomeAvailability();
                remainder.setHome(home);
                remainder.setStartDate(endDate.plusDays(1));
                remainder.setEndDate(originalEnd);
                availabilityRepository.save(remainder);
            } else if (originalStart.isBefore(startDate)) {
                period.setEndDate(startDate.minusDays(1));
                availabilityRepository.save(period);
            } else {
                period.setStartDate(endDate.plusDays(1));
                availabilityRepository.save(period);
            }
        }
    }

    private boolean isAvailable(Long homeId, LocalDate startDate, LocalDate endDate) {
        List<HomeAvailability> periods = availabilityRepository.findByHome_IdOrderByStartDateAsc(homeId);
        return periods.stream()
                .anyMatch(p -> !p.getStartDate().isAfter(startDate) && !p.getEndDate().isBefore(endDate));
    }

    private Home findActiveHomeForUpdate(Long homeId) {
        return homeRepository
                .findActiveByIdForUpdate(homeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Home not found"));
    }

    private Long authenticatedUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !(auth.getPrincipal() instanceof UserPrincipal principal)
                || principal.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getId();
    }
    private void requireVerifiedEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !(auth.getPrincipal() instanceof UserPrincipal principal)
                || principal.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        if (!principal.isEmailVerified()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    ErrorResponse.CodeEnum.EMAIL_VERIFICATION_REQUIRED,
                    "You must verify your email before creating swap requests");
        }
    }

    private SwapRequestResponse toResponse(SwapRequest swapRequest) {
        return new SwapRequestResponse()
                .id(swapRequest.getId())
                .requesterHomeId(swapRequest.getRequesterHome().getId())
                .targetHomeId(swapRequest.getTargetHome().getId())
                .requesterHome(homeService.getHomeById(swapRequest.getRequesterHome().getId()))
                .targetHome(homeService.getHomeById(swapRequest.getTargetHome().getId()))
                .startDate(swapRequest.getStartDate())
                .endDate(swapRequest.getEndDate())
                .status(SwapRequestResponse.StatusEnum.fromValue(swapRequest.getStatus().name()))
                .completionEligible(isCompletionEligible(swapRequest))
                .requesterConfirmedCompletion(swapRequest.isRequesterConfirmedCompletion())
                .targetConfirmedCompletion(swapRequest.isTargetConfirmedCompletion())
                .createdAt(swapRequest.getCreatedAt());
    }
}
