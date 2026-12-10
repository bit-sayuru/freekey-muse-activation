ALTER TABLE products ADD COLUMN display_price_lkr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN paypal_price_usd TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN tutorial_url TEXT NOT NULL DEFAULT '';

UPDATE products SET name = name || ' + 1 Billion Tokens' WHERE id <> 'refill' AND name NOT LIKE '%1 Billion Tokens%';
