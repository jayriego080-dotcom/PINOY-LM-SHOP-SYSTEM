import { pool, query } from "./db.js";

export async function createOrder(customerId, product, quantity, paymentMethod) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      "SELECT id, name, price_php, stock FROM products WHERE id = $1 AND active = TRUE FOR UPDATE",
      [product.id]
    );
    const current = locked.rows[0];
    if (!current) throw new Error("Product is no longer available.");
    if (current.stock !== null && current.stock < quantity) throw new Error("Not enough stock.");
    const total = Number(current.price_php) * quantity;
    const code = `PLM-${Date.now().toString().slice(-8)}`;
    const orderResult = await client.query(
      `INSERT INTO orders (order_code, customer_id, payment_method, total_php)
       VALUES ($1, $2, $3, $4) RETURNING id, order_code, total_php, status`,
      [code, customerId, paymentMethod, total]
    );
    const order = orderResult.rows[0];
    await client.query(
      `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_php, line_total_php)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [order.id, current.id, current.name, quantity, current.price_php, total]
    );
    if (current.stock !== null) {
      await client.query("UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2", [quantity, current.id]);
    }
    await client.query("COMMIT");
    return order;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function customerOrders(customerId) {
  const result = await query(
    `SELECT o.order_code, o.status, o.total_php, o.payment_method, o.created_at,
            STRING_AGG(oi.product_name || ' x' || oi.quantity, ', ') AS items
     FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.customer_id = $1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 10`,
    [customerId]
  );
  return result.rows;
}

export async function updateOrderStatus(orderCode, status) {
  const allowed = ["PAYMENT_REVIEW", "PAID", "PROCESSING", "COMPLETED", "CANCELLED"];
  if (!allowed.includes(status)) throw new Error("Invalid status.");
  const result = await query(
    "UPDATE orders SET status = $1, updated_at = NOW() WHERE order_code = $2 RETURNING order_code, status",
    [status, orderCode]
  );
  if (!result.rows[0]) throw new Error("Order not found.");
  return result.rows[0];
}
