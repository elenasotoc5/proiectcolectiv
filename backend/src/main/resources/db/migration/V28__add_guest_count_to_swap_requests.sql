ALTER TABLE swap_requests
    ADD COLUMN guest_count INTEGER NOT NULL DEFAULT 1,
    ADD CONSTRAINT chk_swap_requests_guest_count CHECK (guest_count >= 1);
