ALTER TABLE conversations
    ADD COLUMN first_user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN second_user_id BIGINT REFERENCES users(id) ON DELETE CASCADE;

UPDATE conversations c
SET first_user_id = LEAST(requester.owner_id, target.owner_id),
    second_user_id = GREATEST(requester.owner_id, target.owner_id)
FROM swap_requests sr
JOIN homes requester ON requester.id = sr.requester_home_id
JOIN homes target ON target.id = sr.target_home_id
WHERE sr.id = c.swap_request_id;

CREATE TEMP TABLE conversation_merge_map ON COMMIT DROP AS
SELECT id,
       MIN(id) OVER (PARTITION BY first_user_id, second_user_id) AS kept_id,
       MIN(created_at) OVER (PARTITION BY first_user_id, second_user_id) AS first_created_at
FROM conversations;

UPDATE messages m
SET conversation_id = mapping.kept_id
FROM conversation_merge_map mapping
WHERE m.conversation_id = mapping.id AND mapping.id <> mapping.kept_id;

UPDATE conversations c
SET created_at = mapping.first_created_at
FROM conversation_merge_map mapping
WHERE c.id = mapping.id AND mapping.id = mapping.kept_id;

DELETE FROM conversations c
USING conversation_merge_map mapping
WHERE c.id = mapping.id AND mapping.id <> mapping.kept_id;

ALTER TABLE conversations
    ALTER COLUMN first_user_id SET NOT NULL,
    ALTER COLUMN second_user_id SET NOT NULL,
    ADD CONSTRAINT chk_conversations_user_order CHECK (first_user_id <= second_user_id),
    ADD CONSTRAINT uq_conversations_user_pair UNIQUE (first_user_id, second_user_id),
    DROP COLUMN swap_request_id;

CREATE INDEX idx_conversations_second_user_id ON conversations(second_user_id);
