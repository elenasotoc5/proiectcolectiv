ALTER TABLE reviews
ADD CONSTRAINT chk_reviews_comment_length
CHECK (comment IS NULL OR char_length(comment) <= 1000);