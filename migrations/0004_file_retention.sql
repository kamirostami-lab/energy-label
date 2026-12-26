-- Exported files are kept for a period and then deleted (apps/api/src/retention.ts). The export
-- record stays, with the time its files went.
ALTER TABLE exports ADD COLUMN files_deleted_at TEXT;
CREATE INDEX exports_with_files ON exports (watermarked, created_at) WHERE files_deleted_at IS NULL;

-- What the clean-up looks for among used and expired sign-in rows.
CREATE INDEX login_tokens_by_age ON login_tokens (created_at);
CREATE INDEX sessions_by_expiry ON sessions (expires_at);
