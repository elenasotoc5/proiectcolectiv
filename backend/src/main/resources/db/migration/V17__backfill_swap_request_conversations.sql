-- Every swap request has a conversation from the moment it is created (#69).
-- Create the missing ones for requests that existed before messaging was added.
INSERT INTO conversations (swap_request_id, created_at)
SELECT sr.id, sr.created_at
FROM swap_requests sr
WHERE NOT EXISTS (SELECT 1 FROM conversations c WHERE c.swap_request_id = sr.id);
