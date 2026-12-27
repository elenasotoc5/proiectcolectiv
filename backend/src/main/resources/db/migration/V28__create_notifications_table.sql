CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(32) NOT NULL,
    event_key VARCHAR(64) NOT NULL,
    target_id BIGINT NOT NULL,
    subject TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (recipient_id, type, event_key)
);

CREATE INDEX idx_notifications_inbox ON notifications (recipient_id, id DESC);
CREATE INDEX idx_notifications_unread ON notifications (recipient_id) WHERE NOT is_read;
