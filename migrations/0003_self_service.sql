-- Migration additive : conserver toutes les données de V1.0.
CREATE TABLE IF NOT EXISTS trial_claims (
 tenant_id TEXT NOT NULL REFERENCES tenants(id), product_id TEXT NOT NULL REFERENCES products(id),
 duration_days INTEGER NOT NULL CHECK(duration_days BETWEEN 1 AND 365),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(tenant_id,product_id)
);
CREATE TRIGGER IF NOT EXISTS trial_validate BEFORE INSERT ON trial_claims BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND enabled=1) THEN RAISE(ABORT,'Logiciel indisponible') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM subscriptions WHERE tenant_id=NEW.tenant_id AND product_id=NEW.product_id) THEN RAISE(ABORT,'Essai non disponible pour cet abonnement') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM plans WHERE id='FREE' AND status='active' AND price=0 AND duration_days=NEW.duration_days) THEN RAISE(ABORT,'Essai indisponible') END;
END;
CREATE TRIGGER IF NOT EXISTS trial_activate AFTER INSERT ON trial_claims BEGIN
 INSERT INTO subscriptions(tenant_id,product_id,plan,status,expires)
 VALUES(NEW.tenant_id,NEW.product_id,'FREE','active',date('now','+'||(NEW.duration_days-1)||' days'));
END;
CREATE TABLE IF NOT EXISTS subscription_requests (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id),
 product_id TEXT NOT NULL REFERENCES products(id), plan_id TEXT NOT NULL REFERENCES plans(id),
 price INTEGER NOT NULL CHECK(price>0), duration_days INTEGER NOT NULL CHECK(duration_days>=0),
 method TEXT NOT NULL CHECK(method IN ('Wave','Orange Money','MTN MoMo','Moov Money','Espèces','Virement')),
 reference TEXT, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 admin_note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 decided_at TEXT, decided_by TEXT REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_request ON subscription_requests(tenant_id,product_id) WHERE status='pending';
CREATE UNIQUE INDEX IF NOT EXISTS request_reference_unique ON subscription_requests(reference) WHERE reference IS NOT NULL AND status IN ('pending','approved');
CREATE TRIGGER IF NOT EXISTS subscription_request_guard BEFORE UPDATE OF status ON subscription_requests BEGIN
 SELECT CASE WHEN OLD.status!='pending' OR NEW.status='pending' THEN RAISE(ABORT,'Demande déjà traitée') END;
 SELECT CASE WHEN NEW.status='approved' AND (NEW.reference IS NULL OR length(trim(NEW.reference))<3) THEN RAISE(ABORT,'Référence de paiement obligatoire') END;
 SELECT CASE WHEN NEW.status='approved' AND NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND enabled=1) THEN RAISE(ABORT,'Logiciel indisponible') END;
 SELECT CASE WHEN NEW.status='approved' AND NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id AND status='active') THEN RAISE(ABORT,'Entreprise suspendue') END;
END;
CREATE TRIGGER IF NOT EXISTS subscription_request_apply AFTER UPDATE OF status ON subscription_requests WHEN NEW.status='approved' BEGIN
 INSERT INTO payments(id,tenant_id,product_id,reference,amount,method,status,paid_at)
 VALUES(NEW.id,NEW.tenant_id,NEW.product_id,NEW.reference,NEW.price,NEW.method,'confirmed',date('now'));
 INSERT INTO subscriptions(tenant_id,product_id,plan,status,expires)
 VALUES(NEW.tenant_id,NEW.product_id,NEW.plan_id,'active',
 CASE WHEN NEW.duration_days=0 THEN NULL ELSE date('now','+'||(NEW.duration_days-1)||' days') END)
 ON CONFLICT(tenant_id,product_id) DO UPDATE SET
 expires=CASE
 WHEN NEW.duration_days=0 THEN NULL
 WHEN subscriptions.plan=NEW.plan_id AND subscriptions.status='active' AND subscriptions.expires IS NULL THEN NULL
 WHEN subscriptions.plan=NEW.plan_id AND subscriptions.status='active' AND subscriptions.expires>=date('now') THEN date(subscriptions.expires,'+'||NEW.duration_days||' days')
 ELSE date('now','+'||(NEW.duration_days-1)||' days') END,
 plan=NEW.plan_id,status='active';
END;
