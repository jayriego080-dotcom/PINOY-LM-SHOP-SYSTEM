import { query, pool } from "./db.js";

const products = [
  ["OLD-RSS-44444","Old KD RSS","4/4/4/4/4 RSS","Old Kingdom full RSS pack",60,null],
  ["OLD-RSS-44442","Old KD RSS","4/4/4/4/2 RSS","Old Kingdom RSS pack",50,null],
  ["OLD-RSS-44440","Old KD RSS","4/4/4/4/0 RSS","Old Kingdom RSS pack",35,null],
  ["OLD-FOOD","Old KD RSS","Food RSS","Single resource",30,null],
  ["OLD-STONE","Old KD RSS","Stone RSS","Single resource",30,null],
  ["OLD-WOOD","Old KD RSS","Wood RSS","Single resource",30,null],
  ["OLD-ORE","Old KD RSS","Ore RSS","Single resource",30,null],
  ["NEW-RSS-44444","New KD RSS","4/4/4/4/4 RSS","New Kingdom RSS pack",100,null],
  ["NEW-RSS-44442","New KD RSS","4/4/4/4/2 RSS","New Kingdom RSS pack",105,null],
  ["NEW-RSS-44440","New KD RSS","4/4/4/4/0 RSS","New Kingdom RSS pack",85,null],
  ["NEW-RSS-22222","New KD RSS","2/2/2/2/2 RSS","New Kingdom RSS pack",85,null],
  ["NEW-RSS-22221","New KD RSS","2/2/2/2/1 RSS","New Kingdom RSS pack",70,null],
  ["NEW-RSS-22220","New KD RSS","2/2/2/2/0 RSS","New Kingdom RSS pack",60,null],
  ["NEW-RSS-11111","New KD RSS","1/1/1/1/1 RSS","New Kingdom RSS pack",60,null],
  ["NEW-RSS-11110","New KD RSS","1/1/1/1/0 RSS","New Kingdom RSS pack",45,null],
  ["BOT-1M","Bot Services","Bot Subscription - 1 Month","Non-refundable subscription",150,null],
  ["BOT-3M","Bot Services","Bot Subscription - 3 Months","Non-refundable subscription",420,null],
  ["BOT-6M","Bot Services","Bot Subscription - 6 Months","Non-refundable subscription",750,null],
  ["BOT-1Y","Bot Services","Bot Subscription - 1 Year","Non-refundable subscription",1400,null]
];

try {
  await query(`
    CREATE TABLE IF NOT EXISTS customers (
      id BIGSERIAL PRIMARY KEY, telegram_id BIGINT UNIQUE NOT NULL, username TEXT,
      first_name TEXT, customer_code TEXT UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS products (
      id BIGSERIAL PRIMARY KEY, sku TEXT UNIQUE NOT NULL, category TEXT NOT NULL,
      name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', price_php NUMERIC(12,2) NOT NULL CHECK (price_php >= 0),
      active BOOLEAN NOT NULL DEFAULT TRUE, stock INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY, order_code TEXT UNIQUE NOT NULL, customer_id BIGINT NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT', payment_method TEXT NOT NULL DEFAULT 'GCASH_MANUAL',
      total_php NUMERIC(12,2) NOT NULL CHECK (total_php >= 0), payment_reference TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id BIGINT NOT NULL REFERENCES products(id), product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0), unit_price_php NUMERIC(12,2) NOT NULL,
      line_total_php NUMERIC(12,2) NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payment_events (
      id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders(id),
      provider TEXT NOT NULL, provider_reference TEXT, event_status TEXT NOT NULL,
      payload JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  for (const p of products) {
    await query(
      `INSERT INTO products (sku, category, name, description, price_php, stock)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (sku) DO NOTHING`,
      p
    );
  }
  console.log("Database initialized and starter catalog seeded.");
  console.log("Note: RSS Codes, Gems and other items can be added from the admin tools in the next build phase.");
} finally {
  await pool.end();
}
