package ubb.inothershoes.entity;

import java.util.Set;

public enum SwapRequestStatus {
  PENDING,
  ACCEPTED,
  REJECTED,
  CANCELLED,
  COMPLETED;

  public static final Set<SwapRequestStatus> RESERVED_STATUSES = Set.of(ACCEPTED, COMPLETED);
}
