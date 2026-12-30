package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Home;
import ubb.inothershoes.entity.HomeAvailability;
import ubb.inothershoes.entity.SwapRequest;
import ubb.inothershoes.entity.SwapRequestStatus;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.exception.ApiException;
import ubb.inothershoes.model.CreateSwapRequestRequest;
import ubb.inothershoes.model.ErrorResponse;
import ubb.inothershoes.model.HomeResponse;
import ubb.inothershoes.model.SwapRequestResponse;
import ubb.inothershoes.repository.ConversationRepository;
import ubb.inothershoes.repository.HomeAvailabilityRepository;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.SwapRequestRepository;
import ubb.inothershoes.security.UserPrincipal;

@ExtendWith(MockitoExtension.class)
class SwapRequestServiceTest {

    @Mock private SwapRequestRepository swapRequestRepository;
    @Mock private HomeRepository homeRepository;
    @Mock private HomeAvailabilityRepository availabilityRepository;
    @Mock private HomeService homeService;
    @Mock private ConversationRepository conversationRepository;

    @InjectMocks private SwapRequestService service;

    private final LocalDate start = LocalDate.now().plusDays(10);
    private Home myHome;
    private Home otherHome;

    @BeforeEach
    void setUp() {
        User me = user(1L);
        myHome = home(100L, me);
        otherHome = home(200L, user(2L));

        UserPrincipal principal = UserPrincipal.create(me);
        SecurityContextHolder.getContext()
                .setAuthentication(
                        new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createsPendingSevenDayRequest() {
        stubHomeLocks();
        stubAvailability(myHome, start.minusDays(1), start.plusDays(10));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.save(any(SwapRequest.class))).thenAnswer(i -> i.getArgument(0));

        SwapRequestResponse response = service.createSwapRequest(request(myHome, otherHome, start, 3));

        assertEquals(SwapRequestResponse.StatusEnum.PENDING, response.getStatus());
        assertEquals(start, response.getStartDate());
        assertEquals(start.plusDays(6), response.getEndDate());
        assertEquals(3, response.getGuestCount());
        assertEquals(100L, response.getRequesterHomeId());
        assertEquals(200L, response.getTargetHomeId());
    }

    @Test
    void allowsGuestCountEqualToTargetHomeCapacity() {
        otherHome.setGuestCapacity(4);
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.save(any(SwapRequest.class))).thenAnswer(i -> i.getArgument(0));

        SwapRequestResponse response = service.createSwapRequest(request(myHome, otherHome, start, 4));

        assertEquals(4, response.getGuestCount());
    }

    @Test
    void rejectsInvalidGuestCounts() {
        otherHome.setGuestCapacity(3);

        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start, null));
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start, 0));
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start, -1));

        stubHomeLocks();
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start, 4));
    }

    @Test
    void createsConversationWithTheRequest() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.save(any(SwapRequest.class))).thenAnswer(i -> i.getArgument(0));

        service.createSwapRequest(request(myHome, otherHome, start));

        verify(conversationRepository).insertIfMissing(myHome.getOwner().getId(), otherHome.getOwner().getId());
    }

    @Test
    void rejectsOfferingSomeoneElsesHome() {
        stubHomeLocks();
        assertStatus(HttpStatus.FORBIDDEN, request(otherHome, myHome, start));
    }

    @Test
    void rejectsSwapWithOwnHome() {
        Home mySecondHome = home(101L, myHome.getOwner());
        when(homeRepository.findActiveByIdForUpdate(100L)).thenReturn(Optional.of(myHome));
        when(homeRepository.findActiveByIdForUpdate(101L)).thenReturn(Optional.of(mySecondHome));
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, mySecondHome, start));
    }

    @Test
    void rejectsMissingHome() {
        when(homeRepository.findActiveByIdForUpdate(anyLong())).thenReturn(Optional.empty());
        assertStatus(HttpStatus.NOT_FOUND, request(myHome, otherHome, start));
    }

    @Test
    void rejectsPastStartDate() {
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, LocalDate.now().minusDays(1)));
    }

    @Test
    void rejectsWhenTargetHomeIsNotAvailableForAllSevenDays() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(5));
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start));
    }

    @Test
    void rejectsWhenOwnHomeIsNotAvailable() {
        stubHomeLocks();
        when(availabilityRepository.findByHome_IdOrderByStartDateAsc(100L)).thenReturn(List.of());
        assertStatus(HttpStatus.BAD_REQUEST, request(myHome, otherHome, start));
    }

    @Test
    void rejectsSecondPendingRequestForSameHomePair() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.existsByRequesterHome_IdAndTargetHome_IdAndStatus(
                100L, 200L, SwapRequestStatus.PENDING))
                .thenReturn(true);

        assertStatus(HttpStatus.CONFLICT, request(myHome, otherHome, start));
        verify(swapRequestRepository, never()).save(any());
    }

    @Test
    void rejectsWhenPendingLimitReached() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.countActiveByRequesterAndStatus(1L, SwapRequestStatus.PENDING))
                .thenReturn((long) SwapRequestService.MAX_PENDING_REQUESTS);

        assertStatus(HttpStatus.CONFLICT, request(myHome, otherHome, start));
        verify(swapRequestRepository, never()).save(any());
    }

    @Test
    void allowsRequestJustBelowPendingLimit() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.countActiveByRequesterAndStatus(1L, SwapRequestStatus.PENDING))
                .thenReturn((long) SwapRequestService.MAX_PENDING_REQUESTS - 1);
        when(swapRequestRepository.save(any(SwapRequest.class))).thenAnswer(i -> i.getArgument(0));

        assertNotNull(service.createSwapRequest(request(myHome, otherHome, start)));
    }

    @Test
    void doesNotRequireAMatch() {
        myHome.setCounty("Cluj");
        otherHome.setCounty("Constanta");
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.save(any(SwapRequest.class))).thenAnswer(i -> i.getArgument(0));

        assertNotNull(service.createSwapRequest(request(myHome, otherHome, start)));
    }

    @Test
    void listsSentRequestsWithHomes() {
        SwapRequest sent = swapRequest(1L, myHome, otherHome);
        when(swapRequestRepository.findByRequesterHome_Owner_IdOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(sent));
        when(homeService.getHomeById(100L)).thenReturn(new HomeResponse().id(100L));
        when(homeService.getHomeById(200L)).thenReturn(new HomeResponse().id(200L));

        List<SwapRequestResponse> result = service.getSentSwapRequests();

        assertEquals(1, result.size());
        assertEquals(100L, result.get(0).getRequesterHome().getId());
        assertEquals(200L, result.get(0).getTargetHome().getId());
        assertEquals(start.plusDays(6), result.get(0).getEndDate());
    }

    @Test
    void listsReceivedRequests() {
        when(swapRequestRepository.findByTargetHome_Owner_IdOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(swapRequest(2L, otherHome, myHome)));

        List<SwapRequestResponse> result = service.getReceivedSwapRequests();

        assertEquals(1, result.size());
        assertEquals(2L, result.get(0).getId());
        assertEquals(SwapRequestResponse.StatusEnum.PENDING, result.get(0).getStatus());
    }

    @Test
    void participantCanReadRequest() {
        when(swapRequestRepository.findById(3L))
                .thenReturn(Optional.of(swapRequest(3L, otherHome, myHome)));

        assertEquals(3L, service.getSwapRequestById(3L).getId());
    }

    @Test
    void nonParticipantGetsNotFound() {
        Home strangerHome = home(300L, user(3L));
        when(swapRequestRepository.findById(4L))
                .thenReturn(Optional.of(swapRequest(4L, otherHome, strangerHome)));

        ResponseStatusException ex =
                assertThrows(ResponseStatusException.class, () -> service.getSwapRequestById(4L));
        assertEquals(HttpStatus.NOT_FOUND.value(), ex.getStatusCode().value());
    }

    @Test
    void unknownRequestGetsNotFound() {
        when(swapRequestRepository.findById(5L)).thenReturn(Optional.empty());

        ResponseStatusException ex =
                assertThrows(ResponseStatusException.class, () -> service.getSwapRequestById(5L));
        assertEquals(HttpStatus.NOT_FOUND.value(), ex.getStatusCode().value());
    }


    @Test
    void requesterCannotAcceptSwapRequest() {
        stubRequestForResponse();
        assertResponseStatus(HttpStatus.FORBIDDEN, () -> service.acceptSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void unrelatedUserCannotRejectSwapRequest() {
        authenticateAs(3L);
        stubRequestForResponse();
        assertResponseStatus(HttpStatus.FORBIDDEN, () -> service.rejectSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotProcessNonPendingSwapRequest() {
        authenticateAs(2L);
        SwapRequest request = stubRequestForResponse();
        request.setStatus(SwapRequestStatus.ACCEPTED);
        assertResponseStatus(HttpStatus.CONFLICT, () -> service.acceptSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotAcceptIfHomeIsNoLongerAvailable() {
        authenticateAs(2L);
        stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        assertResponseStatus(HttpStatus.CONFLICT, () -> service.acceptSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotAcceptOverlappingReservation() {
        authenticateAs(2L);
        stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.existsConflictingReservation(
                eq(List.of(100L, 200L)), eq(start), eq(start.plusDays(6)), eq(SwapRequestStatus.RESERVED_STATUSES)))
                .thenReturn(true);
        assertResponseStatus(HttpStatus.CONFLICT, () -> service.acceptSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void recipientCanAcceptPendingSwapRequest() {
        authenticateAs(2L);
        SwapRequest request = stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        SwapRequestResponse result = service.acceptSwapRequest(10L);

        assertEquals(SwapRequestStatus.ACCEPTED, request.getStatus());
        assertEquals(SwapRequestResponse.StatusEnum.ACCEPTED, result.getStatus());
        verify(swapRequestRepository).saveAndFlush(request);
    }

    @Test
    void cannotAcceptPendingRequestForWithdrawnHome() {
        authenticateAs(2L);
        stubRequestForResponse();
        when(homeRepository.findActiveByIdForUpdate(100L)).thenReturn(Optional.of(myHome));
        when(homeRepository.findActiveByIdForUpdate(200L)).thenReturn(Optional.empty());

        assertResponseStatus(HttpStatus.CONFLICT, () -> service.acceptSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void recipientCanRejectPendingSwapRequest() {
        authenticateAs(2L);
        SwapRequest request = stubRequestForResponse();
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        SwapRequestResponse result = service.rejectSwapRequest(10L);

        assertEquals(SwapRequestStatus.REJECTED, request.getStatus());
        assertEquals(SwapRequestResponse.StatusEnum.REJECTED, result.getStatus());
        verify(swapRequestRepository).saveAndFlush(request);
    }

    @Test
    void requesterCanCancelPendingSwapRequest() {
        SwapRequest request = stubRequestForResponse();
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        SwapRequestResponse result = service.cancelSwapRequest(10L);

        assertEquals(SwapRequestStatus.CANCELLED, request.getStatus());
        assertEquals(SwapRequestResponse.StatusEnum.CANCELLED, result.getStatus());
        verify(swapRequestRepository).saveAndFlush(request);
    }

    @Test
    void nonRequesterCannotCancelSwapRequest() {
        authenticateAs(2L);
        stubRequestForResponse();

        assertResponseStatus(HttpStatus.FORBIDDEN, () -> service.cancelSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotCancelAcceptedSwapRequest() {
        SwapRequest request = stubRequestForResponse();
        request.setStatus(SwapRequestStatus.ACCEPTED);

        assertResponseStatus(HttpStatus.CONFLICT, () -> service.cancelSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotCancelRejectedSwapRequest() {
        SwapRequest request = stubRequestForResponse();
        request.setStatus(SwapRequestStatus.REJECTED);

        assertResponseStatus(HttpStatus.CONFLICT, () -> service.cancelSwapRequest(10L));
        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotCreateSwapRequestForReservedDates() {
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.existsConflictingReservation(
                eq(List.of(100L, 200L)), eq(start), eq(start.plusDays(6)), eq(SwapRequestStatus.RESERVED_STATUSES)))
                .thenReturn(true);

        assertStatus(HttpStatus.CONFLICT, request(myHome, otherHome, start));
        verify(swapRequestRepository, never()).save(any());
    }

    @Test
    void onlySwapParticipantsCanConfirmCompletion() {
        stubAcceptedSwapEndingOn(LocalDate.now().minusDays(1));
        authenticateAs(3L);

        assertResponseStatus(HttpStatus.FORBIDDEN, () -> service.confirmSwapCompletion(10L));

        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotConfirmOnOrBeforeTheAgreedEndDate() {
        LocalDate today = LocalDate.now();
        SwapRequest request = stubAcceptedSwapEndingOn(today);

        assertResponseStatus(HttpStatus.CONFLICT, () -> service.confirmSwapCompletion(10L));
        request.setEndDate(today.plusDays(1));
        assertResponseStatus(HttpStatus.CONFLICT, () -> service.confirmSwapCompletion(10L));

        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotConfirmPendingRejectedOrCancelledSwap() {
        SwapRequest request = stubAcceptedSwapEndingOn(LocalDate.now().minusDays(1));

        for (SwapRequestStatus status : List.of(
                SwapRequestStatus.PENDING, SwapRequestStatus.REJECTED, SwapRequestStatus.CANCELLED)) {
            request.setStatus(status);
            assertResponseStatus(HttpStatus.CONFLICT, () -> service.confirmSwapCompletion(10L));
        }

        verify(swapRequestRepository, never()).saveAndFlush(any());
    }

    @Test
    void repeatedConfirmationOnlySavesOnceAndTheOtherParticipantCompletesTheSwap() {
        SwapRequest request = stubAcceptedSwapEndingOn(LocalDate.now().minusDays(1));
        when(swapRequestRepository.saveAndFlush(request)).thenReturn(request);

        SwapRequestResponse first = service.confirmSwapCompletion(10L);
        assertEquals(SwapRequestResponse.StatusEnum.ACCEPTED, first.getStatus());
        assertTrue(first.getCompletionEligible());
        assertTrue(first.getRequesterConfirmedCompletion());
        assertFalse(first.getTargetConfirmedCompletion());

        assertEquals(first, service.confirmSwapCompletion(10L));
        verify(swapRequestRepository).saveAndFlush(request);

        authenticateAs(2L);
        SwapRequestResponse completed = service.confirmSwapCompletion(10L);
        assertEquals(SwapRequestResponse.StatusEnum.COMPLETED, completed.getStatus());
        assertFalse(completed.getCompletionEligible());
        assertTrue(completed.getRequesterConfirmedCompletion());
        assertTrue(completed.getTargetConfirmedCompletion());
        assertEquals(completed, service.confirmSwapCompletion(10L));
        verify(swapRequestRepository, times(2)).saveAndFlush(request);
    }

    private SwapRequest stubAcceptedSwapEndingOn(LocalDate endDate) {
        SwapRequest request = stubRequestForResponse();
        request.setStartDate(endDate.minusDays(6));
        request.setEndDate(endDate);
        request.setStatus(SwapRequestStatus.ACCEPTED);
        return request;
    }

    private void authenticateAs(Long userId) {
        User currentUser = user(userId);
        UserPrincipal principal = UserPrincipal.create(currentUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    private SwapRequest stubRequestForResponse() {
        SwapRequest request = swapRequest(10L, myHome, otherHome);
        when(swapRequestRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(request));
        return request;
    }

    private void stubHomeLocks() {
        when(homeRepository.findActiveByIdForUpdate(100L)).thenReturn(Optional.of(myHome));
        when(homeRepository.findActiveByIdForUpdate(200L)).thenReturn(Optional.of(otherHome));
    }

    private void assertResponseStatus(HttpStatus expected, Runnable action) {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class, action::run);
        assertEquals(expected.value(), exception.getStatusCode().value());
    }

    private SwapRequest swapRequest(Long id, Home from, Home to) {
        SwapRequest r = new SwapRequest();
        r.setId(id);
        r.setRequesterHome(from);
        r.setTargetHome(to);
        r.setStartDate(start);
        r.setEndDate(start.plusDays(6));
        r.setStatus(SwapRequestStatus.PENDING);
        return r;
    }

    private void assertStatus(HttpStatus expected, CreateSwapRequestRequest request) {
        ResponseStatusException ex =
                assertThrows(ResponseStatusException.class, () -> service.createSwapRequest(request));
        assertEquals(expected.value(), ex.getStatusCode().value());
    }

    private void stubAvailability(Home home, LocalDate from, LocalDate to) {
        HomeAvailability availability = new HomeAvailability();
        availability.setHome(home);
        availability.setStartDate(from);
        availability.setEndDate(to);
        when(availabilityRepository.findByHome_IdOrderByStartDateAsc(home.getId()))
                .thenReturn(List.of(availability));
    }

    private static CreateSwapRequestRequest request(Home from, Home to, LocalDate startDate) {
        return request(from, to, startDate, 1);
    }

    private static CreateSwapRequestRequest request(
            Home from, Home to, LocalDate startDate, Integer guestCount) {
        return new CreateSwapRequestRequest()
                .requesterHomeId(from.getId())
                .targetHomeId(to.getId())
                .startDate(startDate)
                .guestCount(guestCount);
    }

    private static User user(Long id) {
        User user = new User();
        user.setId(id);
        user.setEmail("user" + id + "@example.com");
        user.setEmailVerified(true);
        return user;
    }

    private static Home home(Long id, User owner) {
        Home home = new Home();
        home.setId(id);
        home.setOwner(owner);
        home.setGuestCapacity(4);
        return home;
    }

    @Test
    void acceptingSwapSplitsAvailabilityForBothHomes() {
        authenticateAs(2L);
        SwapRequest request = stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start.minusDays(4), start.plusDays(10));
        stubAvailability(otherHome, start.minusDays(4), start.plusDays(10));
        stubOverlappingPeriod(myHome, start.minusDays(4), start.plusDays(10));
        stubOverlappingPeriod(otherHome, start.minusDays(4), start.plusDays(10));
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        SwapRequestResponse result = service.acceptSwapRequest(10L);

        assertEquals(SwapRequestStatus.ACCEPTED, request.getStatus());
        assertEquals(SwapRequestResponse.StatusEnum.ACCEPTED, result.getStatus());
        var savedPeriods = org.mockito.ArgumentCaptor.forClass(HomeAvailability.class);
        verify(availabilityRepository, times(4)).save(savedPeriods.capture());
        assertEquals(4, savedPeriods.getAllValues().size());
        for (Long homeId : List.of(100L, 200L)) {
            assertTrue(savedPeriods.getAllValues().stream().anyMatch(p ->
                    p.getHome().getId().equals(homeId)
                            && p.getStartDate().equals(start.minusDays(4))
                            && p.getEndDate().equals(start.minusDays(1))));
            assertTrue(savedPeriods.getAllValues().stream().anyMatch(p ->
                    p.getHome().getId().equals(homeId)
                            && p.getStartDate().equals(start.plusDays(7))
                            && p.getEndDate().equals(start.plusDays(10))));
        }
        verify(swapRequestRepository).saveAndFlush(request);
    }

    @Test
    void acceptingSwapDeletesAvailabilityExactlyMatchingReservation() {
        authenticateAs(2L);
        stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(6));
        stubAvailability(otherHome, start, start.plusDays(6));
        stubOverlappingPeriod(myHome, start, start.plusDays(6));
        stubOverlappingPeriod(otherHome, start, start.plusDays(6));
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.acceptSwapRequest(10L);

        verify(availabilityRepository, times(2)).delete(any(HomeAvailability.class));
        verify(availabilityRepository, never()).save(any(HomeAvailability.class));
    }

    @Test
    void acceptingSwapTrimsAvailabilityAtBeginningAndEnd() {
        authenticateAs(2L);
        stubRequestForResponse();
        stubHomeLocks();
        stubAvailability(myHome, start, start.plusDays(10));
        stubAvailability(otherHome, start.minusDays(4), start.plusDays(6));
        stubOverlappingPeriod(myHome, start, start.plusDays(10));
        stubOverlappingPeriod(otherHome, start.minusDays(4), start.plusDays(6));
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.acceptSwapRequest(10L);

        var captor = org.mockito.ArgumentCaptor.forClass(HomeAvailability.class);
        verify(availabilityRepository, times(2)).save(captor.capture());
        assertTrue(captor.getAllValues().stream().anyMatch(p ->
                p.getHome().getId().equals(100L)
                        && p.getStartDate().equals(start.plusDays(7))
                        && p.getEndDate().equals(start.plusDays(10))));
        assertTrue(captor.getAllValues().stream().anyMatch(p ->
                p.getHome().getId().equals(200L)
                        && p.getStartDate().equals(start.minusDays(4))
                        && p.getEndDate().equals(start.minusDays(1))));
    }

    @Test
    void rejectingSwapDoesNotModifyAvailability() {
        authenticateAs(2L);
        stubRequestForResponse();
        when(swapRequestRepository.saveAndFlush(any(SwapRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.rejectSwapRequest(10L);

        verifyNoInteractions(availabilityRepository);
    }

    private void stubOverlappingPeriod(Home home, LocalDate from, LocalDate to) {
        HomeAvailability availability = new HomeAvailability();
        availability.setHome(home);
        availability.setStartDate(from);
        availability.setEndDate(to);
        when(availabilityRepository.findOverlappingPeriods(home.getId(), start, start.plusDays(6)))
                .thenReturn(List.of(availability));
    }

    @Test
    void rejectsSwapRequestWhenEmailIsNotVerified() {
        User unverifiedUser = user(1L);
        unverifiedUser.setEmailVerified(false);

        UserPrincipal principal = UserPrincipal.create(unverifiedUser);

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(
                    principal, null, principal.getAuthorities()));

        ApiException ex =
                assertThrows(ApiException.class, () -> service.createSwapRequest(request(myHome, otherHome, start)));
        assertEquals(HttpStatus.FORBIDDEN.value(), ex.getStatusCode().value());
        assertEquals(ErrorResponse.CodeEnum.EMAIL_VERIFICATION_REQUIRED, ex.getCode());

        verifyNoInteractions(
            homeRepository,
            availabilityRepository,
            swapRequestRepository,
            conversationRepository);
}

}
