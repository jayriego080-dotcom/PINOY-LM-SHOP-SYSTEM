# PINOY LM SHOP Telegram Bot – Backend Starter

This is the first runnable backend milestone: Telegram bot, PostgreSQL persistence, customer registration, catalog browsing, order creation, order history, and admin order-status commands.

## Requirements
- Node.js 20+
- PostgreSQL database
- Telegram bot token from @BotFather

## 1. Configure
1. Copy `.env.example` to `.env`.
2. Set `BOT_TOKEN`.
3. Set `DATABASE_URL`.
4. Set `ADMIN_IDS` to your Telegram numeric user ID(s), comma-separated.
5. Add your GCash details and support username if desired.

Never commit `.env` or share your bot token.

## 2. Install and initialize
```bash
npm install
npm run db:init
```

## 3. Start
```bash
npm start
```

Open your Telegram bot and send `/start`.

## Admin commands
- `/products` – list catalog
- `/status ORDER_CODE PAID` – update an order
- `/status ORDER_CODE PROCESSING`
- `/status ORDER_CODE COMPLETED`
- `/admin` – help

Only Telegram IDs listed in `ADMIN_IDS` can use admin commands.

## Important limitations of this first milestone
- GCash checkout creates a pending order; a human admin must verify the payment before marking it PAID.
- Telegram Stars button is a placeholder. The next milestone must implement Telegram Stars invoices and successful-payment validation before accepting Stars.
- PayMongo or another online gateway is not yet connected. Gateway setup requires merchant account credentials and signed webhook verification.
- This starter does not automatically deliver RSS, Gems, or bot access. Automated fulfillment needs a supplier/API or a defined secure manual fulfillment workflow.
- Product seed data includes the currently known RSS prices and Bot subscription prices. Gems, RSS Codes, and any additional Bot Services should be added after confirming their exact product rules/prices.
- For digital goods/services sold inside Telegram bots, Telegram requires Telegram Stars. Follow current Telegram payment policies before launch.

## Deployment
Deploy this app to a persistent Node.js host that supports long-running processes and outbound HTTPS. GitHub stores the code; GitHub Pages does not run this bot. Set environment variables in the host dashboard, then deploy from this private GitHub repository. Use a managed PostgreSQL database with backups.

## Security
- Keep `.env` private.
- Use a private GitHub repository.
- Never put tokens, passwords, or payment secrets in source code.
- Use HTTPS and verify payment-provider webhook signatures before marking any order paid.
- Do not trust customer screenshots as automatic payment confirmation.
