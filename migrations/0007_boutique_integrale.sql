-- MEGA BOUTIQUE intégrale : tables isolées, sans compte ni abonnement indépendant.
CREATE TABLE IF NOT EXISTS gg_shops(id TEXT PRIMARY KEY REFERENCES tenants(id),name TEXT NOT NULL,slug TEXT UNIQUE,phone TEXT,location TEXT,status TEXT DEFAULT 'active',plan TEXT DEFAULT 'FREE',expiry INTEGER,blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN (0,1)));
CREATE TABLE IF NOT EXISTS gg_data(shop TEXT PRIMARY KEY REFERENCES gg_shops(id),version INTEGER DEFAULT 0,data TEXT CHECK(data IS NULL OR json_valid(data)));
CREATE TABLE IF NOT EXISTS gg_public(id TEXT PRIMARY KEY,shop TEXT NOT NULL REFERENCES gg_shops(id),name TEXT NOT NULL,price INTEGER NOT NULL,category TEXT,type TEXT,description TEXT,image TEXT,stock INTEGER);
CREATE INDEX IF NOT EXISTS gg_public_shop ON gg_public(shop);
CREATE TABLE IF NOT EXISTS gg_client_state(uid TEXT PRIMARY KEY, version INTEGER NOT NULL DEFAULT 0, profile TEXT NOT NULL DEFAULT '{}', delivery TEXT NOT NULL DEFAULT '{}', cart TEXT NOT NULL DEFAULT '{}', favorites TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS gg_orders(id TEXT PRIMARY KEY, checkout TEXT NOT NULL, uid TEXT NOT NULL, shop TEXT NOT NULL REFERENCES gg_shops(id), shop_name TEXT NOT NULL, lines TEXT NOT NULL, total INTEGER NOT NULL CHECK(total>=0), delivery TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected','paid')), created INTEGER NOT NULL, updated INTEGER NOT NULL, payment_method TEXT, payment_ref TEXT, settlement TEXT UNIQUE, declaration TEXT, payment_notice TEXT, central INTEGER NOT NULL DEFAULT 0 CHECK(central=0), forwarded INTEGER, fulfilment TEXT NOT NULL DEFAULT '', parcel TEXT,payout_ref TEXT,payout_at INTEGER,paid_at INTEGER,shop_notice TEXT,client_notice TEXT, UNIQUE(checkout,shop));
CREATE INDEX IF NOT EXISTS gg_orders_client ON gg_orders(uid,created);
CREATE INDEX IF NOT EXISTS gg_orders_shop ON gg_orders(shop,created);
CREATE UNIQUE INDEX IF NOT EXISTS gg_orders_payment_ref ON gg_orders(shop,payment_ref) WHERE payment_ref IS NOT NULL;
CREATE TABLE IF NOT EXISTS gg_delivery_config(shop TEXT PRIMARY KEY REFERENCES gg_shops(id),config TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gg_client_hidden_orders(uid TEXT NOT NULL,order_id TEXT NOT NULL,PRIMARY KEY(uid,order_id));
CREATE TABLE IF NOT EXISTS gg_audit(id TEXT PRIMARY KEY,uid TEXT,shop TEXT,action TEXT NOT NULL,created INTEGER);

CREATE TABLE IF NOT EXISTS mega_boutique_notifications(order_id TEXT NOT NULL REFERENCES gg_orders(id),stage TEXT NOT NULL,channel TEXT NOT NULL CHECK(channel IN ('whatsapp','sms')),sent_at INTEGER NOT NULL,PRIMARY KEY(order_id,stage,channel));
