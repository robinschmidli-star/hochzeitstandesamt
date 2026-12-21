-- Private audit history; no raw verification token is stored here.
CREATE TABLE IF NOT EXISTS verification_snapshot_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 verification_request_id uuid NOT NULL REFERENCES verification_requests(id),
 previous_snapshot jsonb NOT NULL,
 replacement_snapshot jsonb NOT NULL,
 reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by text NOT NULL
);
CREATE INDEX IF NOT EXISTS verification_snapshot_history_request_idx ON verification_snapshot_history(verification_request_id,created_at);
