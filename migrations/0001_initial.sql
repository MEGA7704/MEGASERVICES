PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY,name TEXT NOT NULL,contact TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,tenant_id TEXT REFERENCES tenants(id),name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('superadmin','admin','agent','viewer')),status TEXT NOT NULL DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,name TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS subscriptions(tenant_id TEXT NOT NULL REFERENCES tenants(id),product_id TEXT NOT NULL REFERENCES products(id),plan TEXT NOT NULL DEFAULT 'STANDARD',status TEXT NOT NULL DEFAULT 'active',expires TEXT,PRIMARY KEY(tenant_id,product_id));
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),product TEXT NOT NULL,module TEXT NOT NULL,title TEXT NOT NULL,data TEXT NOT NULL CHECK(json_valid(data)),created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,archived INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS records_scope ON records(tenant_id,product,module,archived,created_at);
CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,tenant_id TEXT,user_id TEXT,action TEXT NOT NULL,target TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),product TEXT NOT NULL,record_id TEXT NOT NULL REFERENCES records(id),filename TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS bank_accounts(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),number TEXT NOT NULL,client_id TEXT NOT NULL REFERENCES records(id),type_id TEXT NOT NULL REFERENCES records(id),balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0),status TEXT NOT NULL DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(tenant_id,number));
CREATE TABLE IF NOT EXISTS bank_movements(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),account_id TEXT NOT NULL REFERENCES bank_accounts(id),kind TEXT NOT NULL CHECK(kind IN ('credit','debit')),type TEXT NOT NULL,description TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),fee INTEGER NOT NULL DEFAULT 0 CHECK(fee>=0),balance_after INTEGER NOT NULL DEFAULT 0,user_id TEXT NOT NULL REFERENCES users(id),reversal_of TEXT UNIQUE REFERENCES bank_movements(id),created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS bank_mov_scope ON bank_movements(tenant_id,created_at);
CREATE TRIGGER IF NOT EXISTS bank_move_validate BEFORE INSERT ON bank_movements BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bank_accounts WHERE id=NEW.account_id AND tenant_id=NEW.tenant_id AND status='active') THEN RAISE(ABORT,'Compte invalide ou bloqué') END;
 SELECT CASE WHEN (SELECT balance FROM bank_accounts WHERE id=NEW.account_id)+CASE NEW.kind WHEN 'credit' THEN NEW.amount ELSE -NEW.amount END-NEW.fee<0 THEN RAISE(ABORT,'Solde insuffisant') END;
 SELECT CASE WHEN NEW.balance_after != (SELECT balance FROM bank_accounts WHERE id=NEW.account_id)+CASE NEW.kind WHEN 'credit' THEN NEW.amount ELSE -NEW.amount END-NEW.fee THEN RAISE(ABORT,'Solde modifié, réessayez') END;
END;
CREATE TRIGGER IF NOT EXISTS bank_move_apply AFTER INSERT ON bank_movements BEGIN
 UPDATE bank_accounts SET balance=NEW.balance_after WHERE id=NEW.account_id;
END;
CREATE TRIGGER IF NOT EXISTS bank_move_no_update BEFORE UPDATE ON bank_movements BEGIN SELECT RAISE(ABORT,'Mouvement immuable'); END;
CREATE TRIGGER IF NOT EXISTS bank_move_no_delete BEFORE DELETE ON bank_movements BEGIN SELECT RAISE(ABORT,'Mouvement immuable'); END;
INSERT OR IGNORE INTO products(id,name) VALUES
('banque','MEGA BANQUE'),('immobilier','MEGA IMMOBILIER'),('boutique','MEGA BOUTIQUE'),('btp','MEGA BTP'),('association','MEGA ASSOCIATION AVEC'),('ecole','MEGA ÉCOLE'),('sante','MEGA SANTÉ'),('restauration','MEGA RESTAURATION'),('hotel','MEGA HÔTEL'),('cooperative','MEGA COOPÉRATIVE'),('logistique','MEGA LOGISTIQUE'),('facturation','MEGA FACTURATION'),('agricole','MEGA AGRICOLE'),('stock','MEGA STOCK'),('rh','MEGA RH'),('comptabilite','MEGA COMPTABILITÉ');
