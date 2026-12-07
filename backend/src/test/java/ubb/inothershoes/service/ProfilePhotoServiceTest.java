package ubb.inothershoes.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cloudinary.Cloudinary;
import com.cloudinary.Uploader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@ExtendWith(MockitoExtension.class)
class ProfilePhotoServiceTest {

  private static final String OLD_ID = "lifeswap/profiles/1/old";
  private static final String PHOTO_URL = "https://res.cloudinary.com/demo/image/upload/profile.jpg";

  @Mock private UserRepository users;
  @Mock private Cloudinary cloudinary;
  @Mock private Uploader uploader;

  private ProfilePhotoService service;
  private User user;

  @BeforeEach
  void setUp() {
    service = new ProfilePhotoService(users, cloudinary);
    user = new User();
    user.setId(1L);
    user.setEmail("owner@example.com");
    UserPrincipal principal = UserPrincipal.create(user);
    SecurityContextHolder.getContext().setAuthentication(
        new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
  }

  @AfterEach
  void tearDown() {
    SecurityContextHolder.clearContext();
    if (TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.clearSynchronization();
    }
  }

  @Test
  void rejectsUnauthenticatedUsersAndOtherProfileOwners() {
    assertStatus(HttpStatus.FORBIDDEN, () -> service.upload(2L, image(jpeg())));
    assertStatus(HttpStatus.FORBIDDEN, () -> service.remove(2L));
    SecurityContextHolder.clearContext();
    assertStatus(HttpStatus.UNAUTHORIZED, () -> service.upload(1L, image(jpeg())));
    assertStatus(HttpStatus.UNAUTHORIZED, () -> service.remove(1L));
    verifyNoInteractions(users, cloudinary);
  }

  @Test
  void rejectsUnsupportedContentAndOversizedFiles() {
    assertStatus(HttpStatus.BAD_REQUEST, () -> service.upload(1L, image(new byte[] {1, 2, 3})));
    assertStatus(HttpStatus.BAD_REQUEST, () -> service.upload(1L, image(new byte[5 * 1024 * 1024 + 1])));
    verifyNoInteractions(users, cloudinary);
  }

  @ParameterizedTest
  @MethodSource("supportedHeaders")
  void savesUrlAndCloudinaryIdentifier(byte[] header) throws IOException {
    prepareUpload();

    assertEquals(PHOTO_URL, service.upload(1L, image(header)));

    assertEquals(PHOTO_URL, user.getAvatarUrl());
    org.junit.jupiter.api.Assertions.assertTrue(user.getAvatarPublicId().startsWith("lifeswap/profiles/1/"));
    var order = inOrder(uploader, users);
    order.verify(uploader).upload(any(byte[].class), any());
    order.verify(users).findByIdForUpdate(1L);
    order.verify(users).saveAndFlush(user);
  }

  @Test
  void replacesPreviousPhotoAfterCommitAndCleansUpNewPhotoOnRollback() throws IOException {
    prepareUpload();
    user.setAvatarPublicId(OLD_ID);
    when(uploader.destroy(anyString(), any())).thenReturn(Map.of("result", "ok"));

    service.upload(1L, image(jpeg()));
    verify(uploader, never()).destroy(eq(OLD_ID), any());
    TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
    verify(uploader).destroy(eq(OLD_ID), any());

    TransactionSynchronizationManager.clearSynchronization();
    TransactionSynchronizationManager.initSynchronization();
    service.upload(1L, image(jpeg()));
    String newId = user.getAvatarPublicId();
    TransactionSynchronizationManager.getSynchronizations().forEach(
        synchronization -> synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
    verify(uploader).destroy(eq(newId), any());
  }

  @Test
  void cleansUpNewPhotoWhenUserCannotBeLocked() throws IOException {
    prepareUpload();
    when(users.findByIdForUpdate(1L)).thenReturn(Optional.empty());
    when(uploader.destroy(anyString(), any())).thenReturn(Map.of("result", "ok"));

    assertStatus(HttpStatus.NOT_FOUND, () -> service.upload(1L, image(jpeg())));
    verify(users, never()).saveAndFlush(any());
    verify(uploader, never()).destroy(anyString(), any());
    TransactionSynchronizationManager.getSynchronizations().forEach(
        synchronization -> synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
    verify(uploader).destroy(anyString(), any());
  }

  @Test
  void removalClearsProfilePhotoAndDeletesStoredAssetAfterCommit() throws IOException {
    when(users.findByIdForUpdate(1L)).thenReturn(Optional.of(user));
    when(cloudinary.uploader()).thenReturn(uploader);
    when(uploader.destroy(eq(OLD_ID), any())).thenReturn(Map.of("result", "ok"));
    user.setAvatarPublicId(OLD_ID);
    user.setAvatarUrl(PHOTO_URL);
    TransactionSynchronizationManager.initSynchronization();

    service.remove(1L);

    assertNull(user.getAvatarUrl());
    assertNull(user.getAvatarPublicId());
    verify(users).saveAndFlush(user);
    verifyNoInteractions(cloudinary);
    TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
    verify(uploader).destroy(eq(OLD_ID), any());
  }

  @Test
  void removalKeepsStoredAssetOnRollback() {
    when(users.findByIdForUpdate(1L)).thenReturn(Optional.of(user));
    user.setAvatarPublicId(OLD_ID);
    TransactionSynchronizationManager.initSynchronization();

    service.remove(1L);
    TransactionSynchronizationManager.getSynchronizations().forEach(
        synchronization -> synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));

    verifyNoInteractions(cloudinary);
  }

  @Test
  void cloudinaryDeletionFailureDoesNotFailCommittedRemoval() throws IOException {
    when(users.findByIdForUpdate(1L)).thenReturn(Optional.of(user));
    when(cloudinary.uploader()).thenReturn(uploader);
    when(uploader.destroy(eq(OLD_ID), any())).thenReturn(Map.of("result", "error"));
    user.setAvatarPublicId(OLD_ID);
    TransactionSynchronizationManager.initSynchronization();

    service.remove(1L);
    TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);

    verify(uploader).destroy(eq(OLD_ID), any());
  }

  @Test
  void reportsUploadErrors() throws IOException {
    when(cloudinary.uploader()).thenReturn(uploader);
    when(uploader.upload(any(byte[].class), any())).thenThrow(new IOException());
    when(uploader.destroy(anyString(), any())).thenReturn(Map.of("result", "error"));
    user.setAvatarPublicId(OLD_ID);
    user.setAvatarUrl(PHOTO_URL);

    assertStatus(HttpStatus.BAD_GATEWAY, () -> service.upload(1L, image(jpeg())));
    assertEquals(PHOTO_URL, user.getAvatarUrl());
    verify(users, never()).saveAndFlush(any());
  }

  private void prepareUpload() throws IOException {
    when(users.findByIdForUpdate(1L)).thenReturn(Optional.of(user));
    when(cloudinary.uploader()).thenReturn(uploader);
    when(uploader.upload(any(byte[].class), any())).thenAnswer(invocation -> {
      Map<?, ?> options = invocation.getArgument(1);
      return Map.of("public_id", options.get("public_id"), "secure_url", PHOTO_URL);
    });
    TransactionSynchronizationManager.initSynchronization();
  }

  private static void assertStatus(HttpStatus status, Runnable call) {
    assertEquals(status, assertThrows(ResponseStatusException.class, call::run).getStatusCode());
  }

  private static MockMultipartFile image(byte[] bytes) {
    return new MockMultipartFile("file", "photo", "application/octet-stream", bytes);
  }

  private static byte[] jpeg() {
    return new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
  }

  private static byte[][] supportedHeaders() {
    return new byte[][] {
        jpeg(),
        new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10},
        "RIFF0000WEBP".getBytes(StandardCharsets.US_ASCII),
    };
  }
}
