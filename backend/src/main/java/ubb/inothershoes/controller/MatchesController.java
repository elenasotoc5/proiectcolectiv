package ubb.inothershoes.controller;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import ubb.inothershoes.api.MatchesApi;
import ubb.inothershoes.model.HomeResponse;
import ubb.inothershoes.model.MatchResponse;
import ubb.inothershoes.service.HomeLikeService;
import ubb.inothershoes.service.MatchingService;

@RestController
public class MatchesController implements MatchesApi {
  private final MatchingService matchingService;
  private final HomeLikeService homeLikeService;

  public MatchesController(MatchingService matchingService, HomeLikeService homeLikeService) {
    this.matchingService = matchingService;
    this.homeLikeService = homeLikeService;
  }

  @Override
  public ResponseEntity<List<MatchResponse>> getMatches() {
    return ResponseEntity.ok(matchingService.findMatches());
  }

  @Override
  public ResponseEntity<List<HomeResponse>> getMutualMatches() {
    return ResponseEntity.ok(homeLikeService.getMutualMatches());
  }
}
