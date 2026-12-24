-- Mise à niveau additive : aucun ordre ancien ni stock existant supprimé.
CREATE TABLE IF NOT EXISTS market_shop_payment (
 tenant_id TEXT PRIMARY KEY REFERENCES tenants(id),
 wave_phone TEXT NOT NULL DEFAULT '', wave_name TEXT NOT NULL DEFAULT '',
 cash_allowed INTEGER NOT NULL DEFAULT 1 CHECK(cash_allowed IN (0,1)),
 whatsapp TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS market_order_terms (
 order_id TEXT PRIMARY KEY REFERENCES market_orders(id),
 wave_phone TEXT NOT NULL DEFAULT '', wave_name TEXT NOT NULL DEFAULT '',
 cash_allowed INTEGER NOT NULL CHECK(cash_allowed IN (0,1)),
 whatsapp TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS market_order_payments (
 order_id TEXT PRIMARY KEY REFERENCES market_order_terms(order_id),
 tenant_id TEXT NOT NULL REFERENCES tenants(id),
 method TEXT NOT NULL CHECK(method IN ('Wave','Espèces')),
 reference TEXT NOT NULL CHECK(length(reference)>0),
 amount INTEGER NOT NULL CHECK(amount>0),
 status TEXT NOT NULL CHECK(status IN ('declared','confirmed','refused')),
 declared_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 confirmed_at TEXT, seller_note TEXT NOT NULL DEFAULT '',
 UNIQUE(tenant_id,method,reference)
);
CREATE TABLE IF NOT EXISTS market_order_notifications (
 order_id TEXT NOT NULL REFERENCES market_orders(id),
 stage TEXT NOT NULL, channel TEXT NOT NULL CHECK(channel IN ('whatsapp','sms')),
 sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(order_id,stage,channel)
);
CREATE TRIGGER IF NOT EXISTS market_paid_transition BEFORE UPDATE OF status ON market_orders
WHEN NEW.status!=OLD.status AND EXISTS(SELECT 1 FROM market_order_terms WHERE order_id=OLD.id)
BEGIN
 SELECT CASE WHEN NEW.status IN ('preparing','ready','completed') AND NOT EXISTS(SELECT 1 FROM market_order_payments WHERE order_id=OLD.id AND status='confirmed') THEN RAISE(ABORT,'Paiement non confirmé') END;
 SELECT CASE WHEN NEW.status='cancelled' AND EXISTS(SELECT 1 FROM market_order_payments WHERE order_id=OLD.id AND status IN ('declared','confirmed')) THEN RAISE(ABORT,'Paiement à traiter avant annulation') END;
END;
CREATE TRIGGER IF NOT EXISTS market_payment_insert_guard BEFORE INSERT ON market_order_payments BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM market_orders o JOIN market_order_terms t ON t.order_id=o.id WHERE o.id=NEW.order_id AND o.tenant_id=NEW.tenant_id AND o.status='accepted' AND o.total=NEW.amount AND ((NEW.method='Wave' AND t.wave_phone!='') OR (NEW.method='Espèces' AND t.cash_allowed=1))) THEN RAISE(ABORT,'Déclaration non autorisée') END;
END;
CREATE TRIGGER IF NOT EXISTS market_payment_update_guard BEFORE UPDATE ON market_order_payments BEGIN
 SELECT CASE WHEN OLD.status='confirmed' OR NOT EXISTS(SELECT 1 FROM market_orders o JOIN market_order_terms t ON t.order_id=o.id WHERE o.id=NEW.order_id AND o.tenant_id=NEW.tenant_id AND o.status='accepted' AND o.total=NEW.amount AND ((NEW.method='Wave' AND t.wave_phone!='') OR (NEW.method='Espèces' AND t.cash_allowed=1))) THEN RAISE(ABORT,'Paiement verrouillé ou commande non acceptée') END;
 SELECT CASE WHEN NOT ((OLD.status='refused' AND NEW.status='declared') OR (OLD.status='declared' AND NEW.status IN ('confirmed','refused'))) THEN RAISE(ABORT,'Transition de paiement interdite') END;
END;

-- Les prestations sont exposées avec leur tarif, sans gestion de stock.
DROP TRIGGER IF EXISTS market_reserve_guard;
DROP TRIGGER IF EXISTS market_reserve_stock;
DROP TRIGGER IF EXISTS market_restore_stock;
DROP VIEW IF EXISTS market_products_live;
CREATE VIEW market_products_live AS
SELECT r.id,r.tenant_id,r.title,COALESCE(json_extract(r.data,'$.Catégorie'),'') AS category,
 CASE WHEN r.module='services' THEN CAST(json_extract(r.data,'$.Tarif') AS INTEGER) ELSE CAST(json_extract(r.data,'$."Prix vente"') AS INTEGER) END AS price,
 CASE WHEN r.module='services' THEN 999 ELSE CAST(json_extract(r.data,'$.Stock') AS INTEGER) END AS stock,
 COALESCE(l.description,'') AS description,l.image_key,l.image_type,
 sh.name AS shop_name,sh.phone AS shop_phone,sh.locality,
 CASE WHEN r.module='services' THEN 'service' ELSE 'product' END AS kind
FROM records r JOIN market_shops sh ON sh.tenant_id=r.tenant_id
JOIN tenants t ON t.id=r.tenant_id JOIN subscriptions s ON s.tenant_id=r.tenant_id AND s.product_id='boutique'
JOIN products p ON p.id='boutique' LEFT JOIN market_listings l ON l.record_id=r.id AND l.tenant_id=r.tenant_id
WHERE r.product='boutique' AND r.module IN ('produits','services') AND r.archived=0 AND sh.published=1 AND sh.blocked=0
AND t.status='active' AND p.enabled=1 AND s.status='active' AND (s.expires IS NULL OR s.expires>=date('now'))
AND COALESCE(l.visible,1)=1 AND (
 (r.module='produits' AND json_type(r.data,'$."Prix vente"') IN ('integer','real') AND json_extract(r.data,'$."Prix vente"')=CAST(json_extract(r.data,'$."Prix vente"') AS INTEGER)
 AND json_extract(r.data,'$."Prix vente"') BETWEEN 1 AND 1000000000
 AND json_type(r.data,'$.Stock') IN ('integer','real') AND json_extract(r.data,'$.Stock')=CAST(json_extract(r.data,'$.Stock') AS INTEGER)
 AND json_extract(r.data,'$.Stock') BETWEEN 1 AND 1000000000)
 OR (r.module='services' AND json_type(r.data,'$.Tarif') IN ('integer','real') AND json_extract(r.data,'$.Tarif')=CAST(json_extract(r.data,'$.Tarif') AS INTEGER) AND json_extract(r.data,'$.Tarif') BETWEEN 1 AND 1000000000)
);
CREATE TRIGGER market_reserve_guard BEFORE INSERT ON market_order_lines BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM market_orders o JOIN market_products_live p ON p.tenant_id=o.tenant_id WHERE o.id=NEW.order_id AND o.status='pending' AND p.id=NEW.record_id AND p.stock>=NEW.quantity AND p.price=NEW.unit_price) THEN RAISE(ABORT,'Produit indisponible, prix ou stock modifié') END;
END;
CREATE TRIGGER market_reserve_stock AFTER INSERT ON market_order_lines BEGIN
 UPDATE records SET data=json_set(data,'$.Stock',CAST(json_extract(data,'$.Stock') AS INTEGER)-NEW.quantity),updated_at=CURRENT_TIMESTAMP WHERE id=NEW.record_id AND module='produits';
END;
CREATE TRIGGER market_restore_stock AFTER UPDATE OF status ON market_orders WHEN NEW.status IN ('rejected','cancelled') AND OLD.status NOT IN ('rejected','cancelled') BEGIN
 UPDATE records SET data=json_set(data,'$.Stock',COALESCE(CAST(json_extract(data,'$.Stock') AS INTEGER),0)+(SELECT quantity FROM market_order_lines WHERE order_id=NEW.id AND record_id=records.id)),updated_at=CURRENT_TIMESTAMP
 WHERE module='produits' AND id IN (SELECT record_id FROM market_order_lines WHERE order_id=NEW.id);
END;
