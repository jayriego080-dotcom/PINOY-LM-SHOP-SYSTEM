import { query } from "./db.js";

export async function listCategories() {
  const result = await query(
    "SELECT DISTINCT category FROM products WHERE active = TRUE ORDER BY category"
  );
  return result.rows.map(r => r.category);
}

export async function listProducts(category) {
  const result = await query(
    "SELECT id, sku, name, description, price_php, stock FROM products WHERE active = TRUE AND category = $1 ORDER BY id",
    [category]
  );
  return result.rows;
}

export async function getProduct(id) {
  const result = await query(
    "SELECT id, sku, category, name, description, price_php, stock FROM products WHERE id = $1 AND active = TRUE",
    [id]
  );
  return result.rows[0];
}
