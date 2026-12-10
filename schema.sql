PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  activation_guide TEXT NOT NULL DEFAULT '',
  price_lkr INTEGER NOT NULL DEFAULT 0 CHECK(price_lkr >= 0),
  display_price_lkr INTEGER NOT NULL DEFAULT 0 CHECK(display_price_lkr >= 0),
  paypal_price_usd TEXT NOT NULL DEFAULT '',
  tutorial_url TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  secret_value TEXT NOT NULL DEFAULT '',
  temp_email TEXT NOT NULL DEFAULT '',
  inbox_url TEXT NOT NULL DEFAULT '',
  activation_url TEXT NOT NULL DEFAULT '',
  activation_code TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','reserved','delivered','disabled')),
  order_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at TEXT,
  email_status TEXT NOT NULL DEFAULT 'pending',
  email_attempted_at TEXT,
  email_sent_at TEXT
);
CREATE INDEX IF NOT EXISTS inventory_available_idx ON inventory(product_id,status);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_whatsapp TEXT NOT NULL,
  amount_lkr INTEGER NOT NULL,
  amount_usd TEXT NOT NULL,
  paypal_order_id TEXT UNIQUE,
  paypal_capture_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','delivered','failed','refunded')),
  inventory_id TEXT,
  delivery_value TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT,
  delivered_at TEXT,
  email_status TEXT NOT NULL DEFAULT 'pending',
  email_attempted_at TEXT,
  email_sent_at TEXT
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
INSERT OR IGNORE INTO products(id,name,description,price_lkr,active,sort_order) VALUES
('temp-mail','Temp Mail Muse AI Activation + 1 Billion Tokens','Muse AI account supplied by Freekey. Login details are delivered after confirmed payment.',0,1,1),
('own-gmail','Own Gmail Activation – Automatic + 1 Billion Tokens','Requires a new Gmail account that is not linked to a Meta account. An admin-preloaded activation code is delivered after payment.',0,1,2),
('own-mail','Activate Your Own Mail + 1 Billion Tokens','Contact admin on WhatsApp to arrange manual activation. No online checkout.',0,1,3),
('refill','Token Refill – Your Own Muse Account','Coming soon.',0,0,4);
