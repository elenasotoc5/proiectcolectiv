package ubb.inothershoes.controller;

import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.SwapRequestStatus;
import ubb.inothershoes.repository.HomeRepository;
import ubb.inothershoes.repository.SwapRequestRepository;

@RestController
@RequestMapping("/api/v1/homes/{homeId}/reserved-dates")
public class HomeReservationsController {

    private final HomeRepository homeRepository;
    private final SwapRequestRepository swapRequestRepository;

    public HomeReservationsController(
            HomeRepository homeRepository, SwapRequestRepository swapRequestRepository) {
        this.homeRepository = homeRepository;
        this.swapRequestRepository = swapRequestRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ReservedPeriod> getReservedDates(@PathVariable Long homeId) {
        if (!homeRepository.existsByIdAndArchivedFalse(homeId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Home not found");
        }
        return swapRequestRepository.findReservationsForHome(homeId, SwapRequestStatus.RESERVED_STATUSES)
                .stream()
                .map(request -> new ReservedPeriod(request.getStartDate(), request.getEndDate()))
                .toList();
    }

    public record ReservedPeriod(LocalDate startDate, LocalDate endDate) {}
}
