package ubb.inothershoes.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.model.ErrorResponse;

/**
 * A {@link ResponseStatusException} that also carries a machine-readable error code, returned in
 * the {@code code} field of the error response so clients can react to it without parsing the
 * message.
 */
public class ApiException extends ResponseStatusException {

  private final ErrorResponse.CodeEnum code;

  public ApiException(HttpStatus status, ErrorResponse.CodeEnum code, String reason) {
    super(status, reason);
    this.code = code;
  }

  public ErrorResponse.CodeEnum getCode() {
    return code;
  }
}
