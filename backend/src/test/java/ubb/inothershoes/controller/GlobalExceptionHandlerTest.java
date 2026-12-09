package ubb.inothershoes.controller;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.exception.ApiException;
import ubb.inothershoes.model.ErrorResponse;

public class GlobalExceptionHandlerTest {

  private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

  @Test
  void handleMaxUploadSize_shouldReturnBadRequest() {
    MaxUploadSizeExceededException ex = new MaxUploadSizeExceededException(5000000L);
    ResponseEntity<ErrorResponse> response = handler.handleMaxUploadSize(ex);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    ErrorResponse body = response.getBody();
    assertNotNull(body);
    assertEquals(400, body.getErrorCode());
    assertTrue(body.getMessage().contains("maximum allowed limit of 5 MB"));
  }

  @Test
  void handleApi_shouldReturnStatusMessageAndCode() {
    ApiException ex =
        new ApiException(
            HttpStatus.FORBIDDEN,
            ErrorResponse.CodeEnum.EMAIL_VERIFICATION_REQUIRED,
            "You must verify your email before creating swap requests");
    ResponseEntity<ErrorResponse> response = handler.handleApi(ex);

    assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
    ErrorResponse body = response.getBody();
    assertNotNull(body);
    assertEquals(403, body.getErrorCode());
    assertEquals(ErrorResponse.CodeEnum.EMAIL_VERIFICATION_REQUIRED, body.getCode());
    assertEquals("You must verify your email before creating swap requests", body.getMessage());
  }

  @Test
  void handleStatus_shouldNotSetCode() {
    ResponseEntity<ErrorResponse> response =
        handler.handleStatus(new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden"));

    assertNotNull(response.getBody());
    assertNull(response.getBody().getCode());
  }
}
