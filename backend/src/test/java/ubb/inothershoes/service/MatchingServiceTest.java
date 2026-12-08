package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import ubb.inothershoes.entity.Home;
import ubb.inothershoes.entity.HomeAvailability;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.model.MatchResponse;
import ubb.inothershoes.repository.HomeAvailabilityRepository;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@ExtendWith(MockitoExtension.class)
class MatchingServiceTest {
  @Mock private HomeRepository homeRepository;

  @Mock private HomeAvailabilityRepository availabilityRepository;

  @Mock private UserRepository userRepository;

  @InjectMocks private MatchingService matchingService;

  @AfterEach
  void clearSecurityContext() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void findMatches_includesOwnerNameInMatchResponse() {
    User currentUser = new User();
    currentUser.setId(1L);
    currentUser.setPreferredCounties(Set.of("BV"));
    UserPrincipal principal = UserPrincipal.create(currentUser);
    SecurityContextHolder.getContext()
        .setAuthentication(
            new UsernamePasswordAuthenticationToken(
                principal, null, principal.getAuthorities()));

    Home currentHome = home(10L, currentUser, "CJ");
    User candidateOwner = new User();
    candidateOwner.setId(2L);
    candidateOwner.setFirstName("Ada");
    candidateOwner.setLastName("Lovelace");
    candidateOwner.setPreferredCounties(Set.of("CJ"));
    Home candidateHome = home(20L, candidateOwner, "BV");

    LocalDate startDate = LocalDate.now().plusDays(10);
    when(userRepository.findById(1L)).thenReturn(Optional.of(currentUser));
    when(homeRepository.findByOwnerId(1L)).thenReturn(List.of(currentHome));
    when(homeRepository.findAllByArchivedFalse()).thenReturn(List.of(currentHome, candidateHome));
    when(availabilityRepository.findByHome_IdOrderByStartDateAsc(10L))
        .thenReturn(List.of(availability(currentHome, startDate)));
    when(availabilityRepository.findByHome_IdOrderByStartDateAsc(20L))
        .thenReturn(List.of(availability(candidateHome, startDate)));

    List<MatchResponse> matches = matchingService.findMatches();

    assertEquals(1, matches.size());
    assertEquals("Ada Lovelace", matches.get(0).getOwnerName());
    assertNotNull(matches.get(0).getPossibleSwapPeriods());
  }

  private static Home home(Long id, User owner, String county) {
    Home home = new Home();
    home.setId(id);
    home.setOwner(owner);
    home.setTitle("Home " + id);
    home.setCity("Cluj-Napoca");
    home.setCounty(county);
    home.setHousingType("Apartment");
    home.setGuestCapacity(2);
    return home;
  }

  private static HomeAvailability availability(Home home, LocalDate startDate) {
    HomeAvailability availability = new HomeAvailability();
    availability.setHome(home);
    availability.setStartDate(startDate);
    availability.setEndDate(startDate.plusDays(6));
    return availability;
  }
}
