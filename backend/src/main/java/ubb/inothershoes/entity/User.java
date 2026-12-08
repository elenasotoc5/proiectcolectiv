package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "users")
public class User {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, unique = true)
  private String email;

  @Column(name = "password_hash", nullable = false)
  private String passwordHash;

  @Column(name = "email_verified", nullable = false)
  private boolean emailVerified;

  @Column(name = "first_name")
  private String firstName;

  @Column(name = "last_name")
  private String lastName;

  @Column(name = "gender")
  private String gender;

  @Column(columnDefinition = "TEXT")
  private String bio;

  private String occupation;

  private String location;

  @Column(name = "avatar_url")
  private String avatarUrl;

  @Column(name = "avatar_public_id")
  private String avatarPublicId;

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(name = "user_preferences", joinColumns = @JoinColumn(name = "user_id"))
  @Column(name = "preference")
  private Set<String> preferences = new LinkedHashSet<>();

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(name = "user_preferred_counties", joinColumns = @JoinColumn(name = "user_id"))
  @Column(name = "county")
  private Set<String> preferredCounties = new LinkedHashSet<>();

  @OneToMany(
      mappedBy = "user",
      cascade = CascadeType.ALL,
      orphanRemoval = true,
      fetch = FetchType.EAGER)
  private List<Activity> activities = new ArrayList<>();

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt = OffsetDateTime.now();

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt = OffsetDateTime.now();

  @Column(name = "terms_accepted_at")
  private OffsetDateTime termsAcceptedAt;

  @Column(name = "terms_version", length = 20)
  private String termsVersion;

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public String getEmail() {
    return email;
  }

  public void setEmail(String email) {
    this.email = email;
  }

  public String getPasswordHash() {
    return passwordHash;
  }

  public void setPasswordHash(String passwordHash) {
    this.passwordHash = passwordHash;
  }

  public boolean isEmailVerified() {
    return emailVerified;
  }

  public void setEmailVerified(boolean emailVerified) {
    this.emailVerified = emailVerified;
  }

  public String getFirstName() {
    return firstName;
  }

  public void setFirstName(String firstName) {
    this.firstName = firstName;
  }

  public String getLastName() {
    return lastName;
  }

  public void setLastName(String lastName) {
    this.lastName = lastName;
  }

  public String getGender() {
    return gender;
  }

  public void setGender(String gender) {
    this.gender = gender;
  }

  public String getBio() {
    return bio;
  }

  public void setBio(String bio) {
    this.bio = bio;
  }

  public String getOccupation() {
    return occupation;
  }

  public void setOccupation(String occupation) {
    this.occupation = occupation;
  }

  public String getLocation() {
    return location;
  }

  public void setLocation(String location) {
    this.location = location;
  }

  public String getAvatarUrl() {
    return avatarUrl;
  }

  public void setAvatarUrl(String avatarUrl) {
    this.avatarUrl = avatarUrl;
  }

  public String getAvatarPublicId() {
    return avatarPublicId;
  }

  public void setAvatarPublicId(String avatarPublicId) {
    this.avatarPublicId = avatarPublicId;
  }

  public Set<String> getPreferences() {
    return preferences;
  }

  public void setPreferences(Set<String> preferences) {
    this.preferences = preferences;
  }

  public Set<String> getPreferredCounties() {
    return preferredCounties;
  }

  public void setPreferredCounties(Set<String> preferredCounties) {
    this.preferredCounties = preferredCounties;
  }

  public List<Activity> getActivities() {
    return activities;
  }

  public void setActivities(List<Activity> activities) {
    this.activities = activities;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(OffsetDateTime createdAt) {
    this.createdAt = createdAt;
  }

  public OffsetDateTime getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(OffsetDateTime updatedAt) {
    this.updatedAt = updatedAt;
  }

  public OffsetDateTime getTermsAcceptedAt() {
    return termsAcceptedAt;
  }

  public void setTermsAcceptedAt(OffsetDateTime termsAcceptedAt) {
    this.termsAcceptedAt = termsAcceptedAt;
  }

  public String getTermsVersion() {
    return termsVersion;
  }

  public void setTermsVersion(String termsVersion) {
    this.termsVersion = termsVersion;
  }
}
