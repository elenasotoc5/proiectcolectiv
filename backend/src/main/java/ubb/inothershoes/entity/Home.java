package ubb.inothershoes.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "homes")
public class Home {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "owner_id", nullable = false)
  private User owner;

  @Column(nullable = false)
  private String title;

  @Column(nullable = false)
  private String city;

  @Column(nullable = false)
  private String county;

  @Column(nullable = false)
  private String address;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String description;

  @Column(name = "housing_type", nullable = false)
  private String housingType;

  @Column(name = "guest_capacity", nullable = false)
  private Integer guestCapacity;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "amenities", columnDefinition = "text[]", nullable = false)
  private List<String> amenities = new ArrayList<>();

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt = OffsetDateTime.now();

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt = OffsetDateTime.now();

  @Column(nullable = false)
  private boolean archived;

  @PreUpdate
  public void updateTimestamp() {
    updatedAt = OffsetDateTime.now();
  }

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public User getOwner() {
    return owner;
  }

  public void setOwner(User owner) {
    this.owner = owner;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getCity() {
    return city;
  }

  public void setCity(String city) {
    this.city = city;
  }

  public String getCounty() {
    return county;
  }

  public void setCounty(String county) {
    this.county = county;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public String getHousingType() {
    return housingType;
  }

  public void setHousingType(String housingType) {
    this.housingType = housingType;
  }

  public Integer getGuestCapacity() {
    return guestCapacity;
  }

  public void setGuestCapacity(Integer guestCapacity) {
    this.guestCapacity = guestCapacity;
  }

  public List<String> getAmenities() {
    return amenities;
  }

  public void setAmenities(List<String> amenities) {
    this.amenities = amenities;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }

  public OffsetDateTime getUpdatedAt() {
    return updatedAt;
  }

  public boolean isArchived() {
    return archived;
  }

  public void setArchived(boolean archived) {
    this.archived = archived;
  }
}
