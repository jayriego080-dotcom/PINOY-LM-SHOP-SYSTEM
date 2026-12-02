import "dotenv/config";
import { Bot, InlineKeyboard } from "grammy";
import { pool, query } from "./db.js";
import { upsertCustomer, getCustomerByTelegramId } from "./customers.js";
import { listCategories, listProducts, getProduct } from "./catalog.js";
import { createOrder, customerOrders, updateOrderStatus } from "./orders.js";

const token = process.env.BOT_TOKEN;
if (!token || token.includes("PASTE_")) throw new Error("Set BOT_TOKEN in .env.");
const adminIds = new Set((process.env.ADMIN_IDS || "").split(",").map(x => x.trim()).filter(Boolean));
const bot = new Bot(token);
const pending = new Map();

function isAdmin(ctx) { return adminIds.has(String(ctx.from?.id)); }
function money(value) { return `₱${Number(value).toFixed(2)}`; }

async function mainMenu(ctx) {
  const keyboard = new InlineKeyboard()
    .text("🛍 Browse Products", "categories").row()
    .text("📋 My Orders", "orders").text("👤 My Account", "account").row()
    .text("💬 Support", "support");
  await ctx.reply(`Welcome to ${process.env.SHOP_NAME || "PINOY LM SHOP"}!\n\nChoose an option below.`, { reply_markup: keyboard });
}

bot.command("start", async ctx => {
  await upsertCustomer(ctx.from);
  await mainMenu(ctx);
});

bot.command("shop", async ctx => {
  await upsertCustomer(ctx.from);
  await showCategories(ctx);
});

async function showCategories(ctx) {
  const categories = await listCategories();
  const kb = new InlineKeyboard();
  for (const category of categories) kb.text(category, `cat:${category}`).row();
  await ctx.reply("Select a product category:", { reply_markup: kb });
}

bot.callbackQuery("categories", async ctx => {
  await ctx.answerCallbackQuery();
  await showCategories(ctx);
});

bot.callbackQuery(/^cat:(.+)$/, async ctx => {
  await ctx.answerCallbackQuery();
  const category = ctx.match[1];
  const products = await listProducts(category);
  if (!products.length) return ctx.reply("No active products in this category yet.");
  const kb = new InlineKeyboard();
  for (const p of products) kb.text(`${p.name} — ${money(p.price_php)}`, `product:${p.id}`).row();
  kb.text("⬅ Categories", "categories");
  await ctx.reply(`📦 ${category}\nChoose a product:`, { reply_markup: kb });
});

bot.callbackQuery(/^product:(\d+)$/, async ctx => {
  await ctx.answerCallbackQuery();
  const product = await getProduct(Number(ctx.match[1]));
  if (!product) return ctx.reply("Product unavailable.");
  pending.set(String(ctx.from.id), product.id);
  const kb = new InlineKeyboard().text("Buy 1", `buy:${product.id}:1`)
    .text("Buy 2", `buy:${product.id}:2`).row()
    .text("Buy 5", `buy:${product.id}:5`).text("Buy 10", `buy:${product.id}:10`).row()
    .text("⬅ Categories", "categories");
  await ctx.reply(
    `*${product.name}*\n${product.description}\nPrice: *${money(product.price_php)}*\n\nSelect quantity:`,
    { parse_mode: "Markdown", reply_markup: kb }
  );
});

bot.callbackQuery(/^buy:(\d+):(\d+)$/, async ctx => {
  await ctx.answerCallbackQuery();
  const product = await getProduct(Number(ctx.match[1]));
  const quantity = Number(ctx.match[2]);
  if (!product || quantity < 1 || quantity > 100) return ctx.reply("Invalid product or quantity.");
  pending.set(String(ctx.from.id), { productId: product.id, quantity });
  const kb = new InlineKeyboard()
    .text("GCash (manual verification)", "pay:gcash").row()
    .text("Telegram Stars (in-app)", "pay:stars").row()
    .text("Cancel", "categories");
  await ctx.reply(`Order: ${product.name} x${quantity}\nTotal: *${money(Number(product.price_php) * quantity)}*\n\nChoose payment method:`, { parse_mode: "Markdown", reply_markup: kb });
});

bot.callbackQuery(/^pay:(gcash|stars)$/, async ctx => {
  await ctx.answerCallbackQuery();
  const selection = pending.get(String(ctx.from.id));
  if (!selection?.productId) return ctx.reply("Your checkout expired. Please start again with /shop.");
  const customer = await getCustomerByTelegramId(ctx.from.id);
  const product = await getProduct(selection.productId);
  if (!customer || !product) return ctx.reply("Please start again with /start.");
  if (ctx.match[1] === "stars") {
    return ctx.reply("Telegram Stars checkout is the required in-app payment route for digital goods and services. Stars invoice integration is the next payment module; this starter does not charge Stars yet. Please choose GCash manual checkout or contact support.");
  }
  const order = await createOrder(customer.id, product, selection.quantity, "GCASH_MANUAL");
  pending.delete(String(ctx.from.id));
  const number = process.env.GCASH_NUMBER || "GCash details will be provided by the shop admin.";
  const account = process.env.GCASH_ACCOUNT_NAME || "";
  const adminMsg = `🧾 New order ${order.order_code}\nCustomer: ${ctx.from.username ? "@"+ctx.from.username : ctx.from.first_name}\nProduct: ${product.name} x${selection.quantity}\nTotal: ${money(order.total_php)}\nStatus: ${order.status}`;
  for (const id of adminIds) {
    try { await bot.api.sendMessage(id, adminMsg); } catch {}
  }
  await ctx.reply(`Order created: *${order.order_code}*\nTotal: *${money(order.total_php)}*\n\nGCash number: ${number}\nAccount name: ${account}\n\nAfter payment, send your payment screenshot to the shop admin. Your order remains pending until verified.`, { parse_mode: "Markdown" });
});

bot.command("orders", async ctx => {
  const customer = await getCustomerByTelegramId(ctx.from.id);
  if (!customer) return ctx.reply("Please use /start first.");
  const orders = await customerOrders(customer.id);
  if (!orders.length) return ctx.reply("You have no orders yet.");
  const body = orders.map(o => `${o.order_code} | ${o.status}\n${o.items}\n${money(o.total_php)} | ${new Date(o.created_at).toLocaleString("en-PH")}`).join("\n\n");
  await ctx.reply(`📋 Your recent orders:\n\n${body}`);
});

bot.callbackQuery("orders", async ctx => {
  await ctx.answerCallbackQuery();
  const customer = await getCustomerByTelegramId(ctx.from.id);
  const orders = customer ? await customerOrders(customer.id) : [];
  await ctx.reply(orders.length ? orders.map(o => `${o.order_code} • ${o.status} • ${money(o.total_php)}`).join("\n") : "No orders yet.");
});

bot.command("account", async ctx => {
  const customer = await getCustomerByTelegramId(ctx.from.id);
  if (!customer) return ctx.reply("Please use /start first.");
  await ctx.reply(`Customer ID: ${customer.customer_code || "Assigning"}\nTelegram ID: ${customer.telegram_id}`);
});

bot.callbackQuery("account", async ctx => {
  await ctx.answerCallbackQuery();
  const customer = await getCustomerByTelegramId(ctx.from.id);
  await ctx.reply(customer ? `Customer ID: ${customer.customer_code || "Pending"}` : "Please use /start first.");
});

bot.callbackQuery("support", async ctx => {
  await ctx.answerCallbackQuery();
  const username = process.env.SUPPORT_USERNAME;
  await ctx.reply(username ? `Contact support: https://t.me/${username.replace("@","")}` : "Please contact the shop administrator for support.");
});

bot.command("admin", async ctx => {
  if (!isAdmin(ctx)) return ctx.reply("Unauthorized.");
  await ctx.reply("Admin commands:\n/status ORDER_CODE STATUS\n/products\nExample: /status PLM-12345678 PAID");
});

bot.command("products", async ctx => {
  if (!isAdmin(ctx)) return ctx.reply("Unauthorized.");
  const result = await query("SELECT sku, category, name, price_php, active FROM products ORDER BY category, id");
  await ctx.reply(result.rows.map(p => `${p.sku} | ${p.category} | ${p.name} | ${money(p.price_php)} | ${p.active ? "ACTIVE" : "OFF"}`).join("\n") || "No products.");
});

bot.command("status", async ctx => {
  if (!isAdmin(ctx)) return ctx.reply("Unauthorized.");
  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length !== 3) return ctx.reply("Usage: /status ORDER_CODE PAID");
  try {
    const order = await updateOrderStatus(parts[1], parts[2].toUpperCase());
    await ctx.reply(`Updated ${order.order_code}: ${order.status}`);
  } catch (e) { await ctx.reply(e.message); }
});

bot.catch(err => console.error("Bot error:", err));
await bot.api.setMyCommands([
  { command: "start", description: "Open shop" },
  { command: "shop", description: "Browse products" },
  { command: "orders", description: "My orders" },
  { command: "account", description: "My account" },
  { command: "admin", description: "Admin help" }
]);
console.log("PINOY LM SHOP bot is running using long polling.");
bot.start();
process.once("SIGINT", () => { bot.stop(); pool.end(); });
process.once("SIGTERM", () => { bot.stop(); pool.end(); });
