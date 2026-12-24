-- Marketplace MEGA BOUTIQUE : migration additive.
CREATE TABLE IF NOT EXISTS market_buyers(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,phone TEXT NOT NULL,password_hash TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS market_buyer_sessions(token_hash TEXT PRIMARY KEY,buyer_id TEXT NOT NULL REFERENCES market_buyers(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS market_shops(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id),name TEXT NOT NULL,phone TEXT NOT NULL,locality TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN (0,1)),updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS market_listings(record_id TEXT PRIMARY KEY REFERENCES records(id),tenant_id TEXT NOT NULL REFERENCES tenants(id),visible INTEGER NOT NULL DEFAULT 1 CHECK(visible IN (0,1)),description TEXT NOT NULL DEFAULT '',image_key TEXT,image_type TEXT);
CREATE TABLE IF NOT EXISTS market_checkouts(id TEXT PRIMARY KEY,buyer_id TEXT NOT NULL REFERENCES market_buyers(id),request_key TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(buyer_id,request_key));
CREATE TABLE IF NOT EXISTS market_orders(id TEXT PRIMARY KEY,checkout_id TEXT NOT NULL REFERENCES market_checkouts(id),buyer_id TEXT NOT NULL REFERENCES market_buyers(id),tenant_id TEXT NOT NULL REFERENCES tenants(id),shop_name TEXT NOT NULL,shop_phone TEXT NOT NULL,customer_name TEXT NOT NULL,customer_phone TEXT NOT NULL,delivery_mode TEXT NOT NULL CHECK(delivery_mode IN ('pickup','delivery')),address TEXT NOT NULL,note TEXT NOT NULL,total INTEGER NOT NULL CHECK(total>0),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','preparing','ready','completed','rejected','cancelled')),seller_note TEXT NOT NULL DEFAULT '',created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(checkout_id,tenant_id));
CREATE TABLE IF NOT EXISTS market_order_lines(id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES market_orders(id),record_id TEXT NOT NULL REFERENCES records(id),title TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 999),unit_price INTEGER NOT NULL CHECK(unit_price>0),UNIQUE(order_id,record_id));
CREATE INDEX IF NOT EXISTS market_orders_seller ON market_orders(tenant_id,created_at);
CREATE INDEX IF NOT EXISTS market_orders_buyer ON market_orders(buyer_id,created_at);
CREATE VIEW IF NOT EXISTS market_products_live AS
SELECT r.id,r.tenant_id,r.title,COALESCE(json_extract(r.data,'$.Catégorie'),'') AS category,
 CAST(json_extract(r.data,'$."Prix vente"') AS INTEGER) AS price,
 CAST(json_extract(r.data,'$.Stock') AS INTEGER) AS stock,
 COALESCE(l.description,'') AS description,l.image_key,l.image_type,
 sh.name AS shop_name,sh.phone AS shop_phone,sh.locality
FROM records r JOIN market_shops sh ON sh.tenant_id=r.tenant_id
JOIN tenants t ON t.id=r.tenant_id JOIN subscriptions s ON s.tenant_id=r.tenant_id AND s.product_id='boutique'
JOIN products p ON p.id='boutique' LEFT JOIN market_listings l ON l.record_id=r.id AND l.tenant_id=r.tenant_id
WHERE r.product='boutique' AND r.module='produits' AND r.archived=0 AND sh.published=1 AND sh.blocked=0
AND t.status='active' AND p.enabled=1 AND s.status='active' AND (s.expires IS NULL OR s.expires>=date('now'))
AND COALESCE(l.visible,1)=1
AND json_type(r.data,'$."Prix vente"') IN ('integer','real') AND json_extract(r.data,'$."Prix vente"')=CAST(json_extract(r.data,'$."Prix vente"') AS INTEGER)
AND json_extract(r.data,'$."Prix vente"') BETWEEN 1 AND 1000000000
AND json_type(r.data,'$.Stock') IN ('integer','real') AND json_extract(r.data,'$.Stock')=CAST(json_extract(r.data,'$.Stock') AS INTEGER)
AND json_extract(r.data,'$.Stock') BETWEEN 1 AND 1000000000;
CREATE TRIGGER IF NOT EXISTS market_reserve_guard BEFORE INSERT ON market_order_lines BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM market_orders o JOIN market_products_live p ON p.tenant_id=o.tenant_id WHERE o.id=NEW.order_id AND o.status='pending' AND p.id=NEW.record_id AND p.stock>=NEW.quantity AND p.price=NEW.unit_price) THEN RAISE(ABORT,'Produit indisponible, prix ou stock modifié') END;
END;
CREATE TRIGGER IF NOT EXISTS market_reserve_stock AFTER INSERT ON market_order_lines BEGIN
 UPDATE records SET data=json_set(data,'$.Stock',CAST(json_extract(data,'$.Stock') AS INTEGER)-NEW.quantity),updated_at=CURRENT_TIMESTAMP WHERE id=NEW.record_id;
END;
CREATE TRIGGER IF NOT EXISTS market_order_transition BEFORE UPDATE OF status ON market_orders WHEN NEW.status!=OLD.status BEGIN
 SELECT CASE WHEN NOT (
 (OLD.status='pending' AND NEW.status IN ('accepted','rejected','cancelled')) OR
 (OLD.status='accepted' AND NEW.status IN ('preparing','ready','completed','cancelled')) OR
 (OLD.status='preparing' AND NEW.status IN ('ready','cancelled')) OR
 (OLD.status='ready' AND NEW.status IN ('completed','cancelled'))
 ) THEN RAISE(ABORT,'Transition de commande interdite') END;
END;
CREATE TRIGGER IF NOT EXISTS market_restore_stock AFTER UPDATE OF status ON market_orders WHEN NEW.status IN ('rejected','cancelled') AND OLD.status NOT IN ('rejected','cancelled') BEGIN
 UPDATE records SET data=json_set(data,'$.Stock',COALESCE(CAST(json_extract(data,'$.Stock') AS INTEGER),0)+(SELECT quantity FROM market_order_lines WHERE order_id=NEW.id AND record_id=records.id)),updated_at=CURRENT_TIMESTAMP
 WHERE id IN (SELECT record_id FROM market_order_lines WHERE order_id=NEW.id);
END;
