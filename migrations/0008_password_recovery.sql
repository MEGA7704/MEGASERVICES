-- Non-destructive professional password recovery; no cleartext codes/passwords.
CREATE TABLE IF NOT EXISTS password_recovery (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','refused','used','expired','revoked')),
 requested_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 reviewed_at INTEGER,
 reviewed_by TEXT REFERENCES users(id),
 code_hash TEXT UNIQUE,
 used_at INTEGER,
 consume_nonce TEXT UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS password_recovery_open ON password_recovery(user_id) WHERE status IN ('pending','approved');
CREATE INDEX IF NOT EXISTS password_recovery_status ON password_recovery(status,requested_at);
-- Any change affecting identity or credentials invalidates outstanding requests.
CREATE TRIGGER IF NOT EXISTS password_recovery_identity_change AFTER UPDATE OF email,role,tenant_id,status,password_hash ON users
WHEN OLD.email IS NOT NEW.email OR OLD.role IS NOT NEW.role OR OLD.tenant_id IS NOT NEW.tenant_id OR OLD.status IS NOT NEW.status OR OLD.password_hash IS NOT NEW.password_hash
BEGIN
 UPDATE password_recovery SET status='revoked',code_hash=NULL WHERE user_id=NEW.id AND status IN ('pending','approved');
 UPDATE password_recovery SET status='revoked',code_hash=NULL WHERE reviewed_by=NEW.id AND status='approved' AND (OLD.role IS NOT NEW.role OR OLD.tenant_id IS NOT NEW.tenant_id OR OLD.status IS NOT NEW.status);
END;
