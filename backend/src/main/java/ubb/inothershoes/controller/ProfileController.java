package ubb.inothershoes.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import ubb.inothershoes.api.ProfileApi;
import ubb.inothershoes.model.ProfilePhotoResponse;
import ubb.inothershoes.model.PublicUserProfileResponse;
import ubb.inothershoes.model.UserProfileRequest;
import ubb.inothershoes.model.UserProfileResponse;
import ubb.inothershoes.service.ProfileService;
import ubb.inothershoes.service.ProfilePhotoService;

@RestController
public class ProfileController implements ProfileApi {

  private final ProfileService profileService;
  private final ProfilePhotoService profilePhotoService;

  public ProfileController(ProfileService profileService, ProfilePhotoService profilePhotoService) {
    this.profileService = profileService;
    this.profilePhotoService = profilePhotoService;
  }

  @Override
  public ResponseEntity<PublicUserProfileResponse> getPublicUserProfile(Long userId) {
    PublicUserProfileResponse response = profileService.getPublicProfile(userId);
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<UserProfileResponse> getUserProfile(Long userId) {
    UserProfileResponse response = profileService.getProfile(userId);
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<UserProfileResponse> updateUserProfile(
      Long userId, @Valid UserProfileRequest userProfileRequest) {
    UserProfileResponse response = profileService.updateProfile(userId, userProfileRequest);
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<ProfilePhotoResponse> uploadProfilePhoto(Long userId, MultipartFile file) {
    return ResponseEntity.ok(new ProfilePhotoResponse().avatarUrl(profilePhotoService.upload(userId, file)));
  }

  @Override
  public ResponseEntity<Void> deleteProfilePhoto(Long userId) {
    profilePhotoService.remove(userId);
    return ResponseEntity.noContent().build();
  }
}
