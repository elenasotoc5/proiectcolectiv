package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.Collections;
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
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.Activity;
import ubb.inothershoes.entity.Home;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.model.CreateHomeRequest;
import ubb.inothershoes.model.HomeResponse;
import ubb.inothershoes.repository.ActivityRepository;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@ExtendWith(MockitoExtension.class)
public class HomeServiceTest {

  @Mock private HomeRepository homeRepository;

  @Mock private UserRepository userRepository;

  @Mock private HomePhotoService homePhotoService;

  @Mock private CountyService countyService;

  @Mock private ActivityRepository activityRepository;

  @InjectMocks private HomeService homeService;

  private User owner;
  private UserPrincipal ownerPrincipal;

  @BeforeEach
  void setUp() {
    owner = new User();
    owner.setId(10L);
    owner.setEmail("owner@example.com");

    ownerPrincipal = UserPrincipal.create(owner);
    SecurityContextHolder.getContext()
        .setAuthentication(
            new UsernamePasswordAuthenticationToken(
                ownerPrincipal, null, ownerPrincipal.getAuthorities()));
  }

  @AfterEach
  void tearDown() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void createHome_shouldThrowException_whenUserAlreadyHasHome() {
    CreateHomeRequest request = new CreateHomeRequest();
    request.setTitle("Cozy Loft");
    request.setCity("Cluj");
    request.setCounty("CJ");
    request.setAddress("Strada Memorandumului 1");
    request.setDescription("Nice view");
    request.setHousingType("Apartment");
    request.setGuestCapacity(2);

    when(userRepository.findById(10L)).thenReturn(Optional.of(owner));
    when(homeRepository.findByOwnerId(10L)).thenReturn(List.of(new Home()));

    ResponseStatusException ex =
        assertThrows(ResponseStatusException.class, () -> homeService.createHome(request));

    assertTrue(ex.getMessage().contains("Users can only have one home"));
    verify(homeRepository, never()).save(anyNonNull(Home.class));
  }

  @Test
  void createHome_shouldThrowException_whenCountyIsInvalid() {
    CreateHomeRequest request = new CreateHomeRequest();
    request.setTitle("Cozy Loft");
    request.setCity("Cluj");
    request.setCounty("INVALID");
    request.setAddress("Strada Memorandumului 1");
    request.setDescription("Nice view");
    request.setHousingType("Apartment");
    request.setGuestCapacity(2);

    when(userRepository.findById(10L)).thenReturn(Optional.of(owner));
    when(homeRepository.findByOwnerId(10L)).thenReturn(Collections.emptyList());
    when(countyService.isValidCountyCode("INVALID")).thenReturn(false);

    ResponseStatusException ex =
        assertThrows(ResponseStatusException.class, () -> homeService.createHome(request));

    assertTrue(ex.getMessage().contains("Invalid county identifier"));
    verify(homeRepository, never()).save(anyNonNull(Home.class));
  }

  @Test
  void createHome_shouldSucceed_whenUserHasNoHomes() {
    CreateHomeRequest request = new CreateHomeRequest();
    request.setTitle("Cozy Loft");
    request.setCity("Cluj");
    request.setCounty("CJ");
    request.setAddress("Strada Memorandumului 1");
    request.setDescription("Nice view");
    request.setHousingType("Apartment");
    request.setGuestCapacity(2);
    request.setAmenities(List.of("Wi-Fi"));

    when(userRepository.findById(10L)).thenReturn(Optional.of(owner));
    when(homeRepository.findByOwnerId(10L)).thenReturn(Collections.emptyList());
    when(countyService.isValidCountyCode("CJ")).thenReturn(true);
    when(homeRepository.save(anyNonNull(Home.class)))
        .thenAnswer(invocation -> {
          Home h = invocation.getArgument(0);
          h.setId(100L);
          return h;
        });

    HomeResponse response = homeService.createHome(request);

    assertNotNull(response);
    assertEquals(100L, response.getId());
    assertEquals("Cozy Loft", response.getTitle());
    assertEquals("CJ", response.getCounty());
    assertEquals("Strada Memorandumului 1", response.getAddress());
    verify(homeRepository).save(anyNonNull(Home.class));
  }

  @NonNull
  @SuppressWarnings("null")
  private static <T> T anyNonNull(Class<T> type) {
    return any(type);
  }

  @Test
  void getHomeById_shouldIncludeAddress_forOwner() {
    Home home = new Home();
    home.setId(100L);
    home.setOwner(owner);
    home.setTitle("My Flat");
    home.setCity("Cluj");
    home.setAddress("Private Address 123");
    home.setDescription("Desc");
    home.setHousingType("Flat");
    home.setGuestCapacity(2);

    when(homeRepository.findById(100L)).thenReturn(Optional.of(home));

    HomeResponse response = homeService.getHomeById(100L);

    assertNotNull(response);
    assertEquals("Private Address 123", response.getAddress());
  }

  @Test
  void getHomeById_shouldMaskAddress_forNonOwner() {
    User otherOwner = new User();
    otherOwner.setId(99L);

    Home home = new Home();
    home.setId(100L);
    home.setOwner(otherOwner);
    home.setTitle("Other Flat");
    home.setCity("Cluj");
    home.setAddress("Private Address 123");
    home.setDescription("Desc");
    home.setHousingType("Flat");
    home.setGuestCapacity(2);

    when(homeRepository.findById(100L)).thenReturn(Optional.of(home));

    HomeResponse response = homeService.getHomeById(100L);

    assertNotNull(response);
    assertNull(response.getAddress(), "Address should be masked for non-owners");
    assertEquals("Cluj", response.getCity());
  }

  @Test
  void deleteHome_shouldArchiveHomeWithoutDeletingHistory() {
    Home home = new Home();
    home.setId(100L);
    home.setOwner(owner);

    when(homeRepository.findByIdForUpdate(100L)).thenReturn(Optional.of(home));

    homeService.deleteHome(100L);
    homeService.deleteHome(100L);

    assertTrue(home.isArchived());
    verify(homeRepository, never()).delete(home);
    verifyNoInteractions(homePhotoService);
  }

  @Test
  void archivedHome_shouldBeAvailableToSwapHistoryButHiddenFromPublicDetails() {
    Home home = new Home();
    home.setId(100L);
    home.setOwner(owner);
    home.setArchived(true);
    when(homeRepository.findById(100L)).thenReturn(Optional.of(home));

    ResponseStatusException ex =
        assertThrows(ResponseStatusException.class, () -> homeService.getListedHomeById(100L));

    assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    assertEquals(100L, homeService.getHomeById(100L).getId());
    verifyNoInteractions(homePhotoService);
  }

  @Test
  void getListedHomeById_shouldIncludeHostActivities() {
    User host = new User();
    host.setId(99L);

    Home home = new Home();
    home.setId(100L);
    home.setOwner(host);
    home.setTitle("Other Flat");

    Activity activity = new Activity(host, "Gym access", "Join me on Tuesdays", "Sports & Fitness");
    activity.setId(1L);

    when(homeRepository.findById(100L)).thenReturn(Optional.of(home));
    when(activityRepository.findByUserIdOrderByIdAsc(99L)).thenReturn(List.of(activity));

    HomeResponse response = homeService.getListedHomeById(100L);

    assertEquals(1, response.getHostActivities().size());
    assertEquals(1L, response.getHostActivities().get(0).getId());
    assertEquals("Gym access", response.getHostActivities().get(0).getTitle());
    assertEquals("Join me on Tuesdays", response.getHostActivities().get(0).getDescription());
    assertEquals("Sports & Fitness", response.getHostActivities().get(0).getCategory());
  }

  @Test
  void getAllHomes_shouldLoadHostActivitiesInOneQuery_andGroupThemByHost() {
    User firstHost = new User();
    firstHost.setId(20L);
    User secondHost = new User();
    secondHost.setId(30L);

    Home ownHome = new Home();
    ownHome.setId(1L);
    ownHome.setOwner(owner);
    Home firstHome = new Home();
    firstHome.setId(2L);
    firstHome.setOwner(firstHost);
    Home secondHome = new Home();
    secondHome.setId(3L);
    secondHome.setOwner(secondHost);

    Activity cafe = new Activity(firstHost, "Favourite cafe", null, "Food & Drinks");
    Activity hiking = new Activity(firstHost, "Weekend hiking", null, "Outdoors");

    when(homeRepository.findAllByArchivedFalse()).thenReturn(List.of(ownHome, firstHome, secondHome));
    when(activityRepository.findByUserIdIn(anyNonNull(java.util.Collection.class)))
        .thenReturn(List.of(cafe, hiking));

    List<HomeResponse> responses = homeService.getAllHomes(null);

    assertEquals(2, responses.size());
    assertEquals(
        List.of("Favourite cafe", "Weekend hiking"),
        responses.get(0).getHostActivities().stream().map(a -> a.getTitle()).toList());
    assertTrue(responses.get(1).getHostActivities().isEmpty());
    verify(activityRepository, times(1)).findByUserIdIn(java.util.Set.of(20L, 30L));
    verify(activityRepository, never()).findByUserIdOrderByIdAsc(any());
  }
}
