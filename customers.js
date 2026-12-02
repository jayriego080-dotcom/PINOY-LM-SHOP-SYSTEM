import { query } from "./db.js";

export async function upsertCustomer(from) {
  const result = await query(
    `INSERT INTO customers (telegram_id, username, first_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (telegram_id) DO UPDATE
       SET username = EXCLUDED.username, first_name = EXCLUDED.first_name
     RETURNING id, customer_code, telegram_id`,
    [String(from.id), from.username ?? null, from.first_name ?? null]
  );
  const customer = result.rows[0];
  if (!customer.customer_code) {
    const code = `PLM-${String(1000 + Number(customer.id)).padStart(4, "0")}`;
    const updated = await query(
      "UPDATE customers SET customer_code = $1 WHERE id = $2 RETURNING id, customer_code, telegram_id",
      [code, customer.id]
    );
    return updated.rows[0];
  }
  return customer;
}

export async function getCustomerByTelegramId(telegramId) {
  const result = await query("SELECT * FROM customers WHERE telegram_id = $1", [String(telegramId)]);
  return result.rows[0];
}
