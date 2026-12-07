package ubb.inothershoes.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import ubb.inothershoes.entity.User;
import ubb.inothershoes.repository.UserRepository;
import ubb.inothershoes.security.UserPrincipal;

@Service
public class ProfilePhotoService {

  private static final Logger LOGGER = LoggerFactory.getLogger(ProfilePhotoService.class);

  private final UserRepository userRepository;
  private final Cloudinary cloudinary;

  @Autowired
  public ProfilePhotoService(UserRepository userRepository) {
    this(userRepository, new Cloudinary());
  }

  ProfilePhotoService(UserRepository userRepository, Cloudinary cloudinary) {
    this.userRepository = userRepository;
    this.cloudinary = cloudinary;
  }

  @Transactional
  public String upload(Long userId, MultipartFile file) {
    requireOwner(userId);
    HomePhotoService.validateUploadSize(file);
    HomePhotoService.detectImageContentType(file);

    String publicId = "lifeswap/profiles/" + userId + "/" + UUID.randomUUID();
    String url = uploadToCloudinary(file, publicId);
    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
      @Override
      public void afterCompletion(int status) {
        if (status == STATUS_ROLLED_BACK) {
          deleteQuietly(publicId);
        }
      }
    });

    User user = findUserForUpdate(userId);
    String previousId = user.getAvatarPublicId();
    user.setAvatarPublicId(publicId);
    user.setAvatarUrl(url);
    user.setUpdatedAt(OffsetDateTime.now());
    userRepository.saveAndFlush(user);
    deleteAfterCommit(previousId);
    return url;
  }

  @Transactional
  public void remove(Long userId) {
    requireOwner(userId);
    User user = findUserForUpdate(userId);
    String publicId = user.getAvatarPublicId();
    user.setAvatarPublicId(null);
    user.setAvatarUrl(null);
    user.setUpdatedAt(OffsetDateTime.now());
    userRepository.saveAndFlush(user);
    deleteAfterCommit(publicId);
  }

  private void requireOwner(Long userId) {
    var authentication = SecurityContextHolder.getContext().getAuthentication();
    if (authentication == null || !authentication.isAuthenticated()
        || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
    }
    if (!userId.equals(principal.getId())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only change your own profile photo");
    }
  }

  private User findUserForUpdate(Long userId) {
    return userRepository.findByIdForUpdate(userId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
  }

  private void deleteAfterCommit(String publicId) {
    if (publicId == null) return;
    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
      @Override
      public void afterCommit() {
        deleteQuietly(publicId);
      }
    });
  }

  private String uploadToCloudinary(MultipartFile file, String publicId) {
    try {
      Map<?, ?> uploaded = cloudinary.uploader().upload(file.getBytes(), ObjectUtils.asMap(
          "public_id", publicId, "overwrite", false, "resource_type", "image"));
      if (!publicId.equals(uploaded.get("public_id"))
          || !(uploaded.get("secure_url") instanceof String url)
          || !url.startsWith("https://") || url.length() > 500) {
        throw new IOException("Cloudinary returned invalid photo metadata");
      }
      return url;
    } catch (IOException | RuntimeException e) {
      deleteQuietly(publicId);
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not upload profile photo", e);
    }
  }

  private void deleteFromCloudinary(String publicId) {
    if (publicId == null) return;
    try {
      Map<?, ?> result = cloudinary.uploader().destroy(publicId, ObjectUtils.asMap("invalidate", true));
      if (!"ok".equals(result.get("result")) && !"not found".equals(result.get("result"))) {
        throw new IOException("Cloudinary could not delete the photo");
      }
    } catch (IOException | RuntimeException e) {
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not remove profile photo", e);
    }
  }

  private void deleteQuietly(String publicId) {
    try {
      deleteFromCloudinary(publicId);
    } catch (ResponseStatusException e) {
      LOGGER.warn("Could not clean up profile photo {}", publicId, e);
    }
  }
}
