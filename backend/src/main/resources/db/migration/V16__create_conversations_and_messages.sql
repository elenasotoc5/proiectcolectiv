CREATE TABLE conversations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    swap_request_id BIGINT NOT NULL REFERENCES swap_requests(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_conversations_swap_request UNIQUE (swap_request_id)
);

CREATE TABLE messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content VARCHAR(2000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_messages_content_not_blank CHECK (char_length(btrim(content)) > 0)
);

CREATE INDEX idx_messages_conversation_id_created_at ON messages(conversation_id, created_at, id);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
