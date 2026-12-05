CREATE TABLE reviews (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    swap_request_id BIGINT NOT NULL REFERENCES swap_requests(id),
    reviewer_id BIGINT NOT NULL REFERENCES users(id),
    reviewed_user_id BIGINT NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL,
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_reviews_rating CHECK (rating >= 1 AND rating <= 5),
    CONSTRAINT chk_reviews_different_users CHECK (reviewer_id <> reviewed_user_id),
    CONSTRAINT uq_reviews_swap_request_reviewer UNIQUE (swap_request_id, reviewer_id)
);

CREATE INDEX idx_reviews_swap_request_id ON reviews(swap_request_id);
CREATE INDEX idx_reviews_reviewer_id ON reviews(reviewer_id);
CREATE INDEX idx_reviews_reviewed_user_id ON reviews(reviewed_user_id);
