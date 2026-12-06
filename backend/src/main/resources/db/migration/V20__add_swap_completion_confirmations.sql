ALTER TABLE swap_requests
    ADD COLUMN requester_confirmed_completion BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN target_confirmed_completion BOOLEAN NOT NULL DEFAULT FALSE,
    DROP CONSTRAINT chk_swap_requests_status,
    ADD CONSTRAINT chk_swap_requests_status
        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
    ADD CONSTRAINT chk_swap_requests_completion
        CHECK (
            (status = 'COMPLETED') = (requester_confirmed_completion AND target_confirmed_completion)
            AND (status IN ('ACCEPTED', 'COMPLETED')
                 OR NOT (requester_confirmed_completion OR target_confirmed_completion))
        );
