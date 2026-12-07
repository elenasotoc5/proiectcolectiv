CREATE TABLE mutual_home_matches (
    first_like_id BIGINT NOT NULL REFERENCES home_likes(id) ON DELETE CASCADE,
    second_like_id BIGINT NOT NULL REFERENCES home_likes(id) ON DELETE CASCADE,
    PRIMARY KEY (first_like_id, second_like_id),
    CHECK (first_like_id < second_like_id)
);

CREATE INDEX idx_mutual_home_matches_second_like ON mutual_home_matches(second_like_id);

INSERT INTO mutual_home_matches (first_like_id, second_like_id)
SELECT first_like.id, second_like.id
FROM home_likes first_like
JOIN homes first_home ON first_home.id = first_like.home_id
JOIN home_likes second_like ON second_like.user_id = first_home.owner_id
JOIN homes second_home ON second_home.id = second_like.home_id
WHERE second_home.owner_id = first_like.user_id
  AND first_like.id < second_like.id
  AND first_like.user_id <> second_like.user_id
  AND NOT first_home.archived
  AND NOT second_home.archived;
