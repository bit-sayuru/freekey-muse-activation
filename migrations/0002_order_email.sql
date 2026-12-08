ALTER TABLE orders ADD COLUMN email_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN email_attempted_at TEXT;
ALTER TABLE orders ADD COLUMN email_sent_at TEXT;
