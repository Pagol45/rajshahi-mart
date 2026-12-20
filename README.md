# Rajshahi-Mart v2

A small e-commerce MVP with product browsing, cart, checkout, COD, manual bKash/Nagad reference capture, PostgreSQL persistence, and protected admin operations.

## Important payment limitation
bKash and Nagad options in this starter are **not live gateway integrations**. They only record the selected method and an optional transaction reference for manual verification. To collect automatic payments, obtain an eligible merchant account and official gateway/API credentials, then implement and test the provider's approved checkout/callback flow. Do not put merchant secrets in browser JavaScript or GitHub.

## Deploy on Render
1. Create a Render PostgreSQL database. Copy its **Internal Database URL** when the web service is in the same region (Singapore).
2. In the web service settings set:
   - Runtime: Node
   - Build: `npm install`
   - Start: `npm start`
   - Region: Singapore
3. Add Environment Variables:
   - `DATABASE_URL` = PostgreSQL Internal Database URL
   - `ADMIN_KEY` = a long random secret (at least 32 characters). Keep it private.
   - `NODE_ENV` = `production`
4. Deploy. Visit `/api/health`; it should return `{"ok":true,"database":"connected"}`.
5. Open `/admin` (or the Admin link on the home page), enter the ADMIN_KEY, then load orders or add products.

## Local development
- Install Node.js 20+
- Create PostgreSQL database
- Copy `.env.example` to `.env` and set values
- `npm install`
- `npm start`

## Admin security
Admin endpoints require `x-admin-key`. Keep `ADMIN_KEY` private, do not share it, and do not commit it to GitHub. This is a basic single-admin MVP; before high-volume commercial use, add proper user accounts, hashed credentials, sessions/CSRF protections, backups, audit logs, and monitoring.

## Operations
- Product stock is decremented transactionally when an order is accepted.
- Admin can add products and update order statuses.
- Orders are retained in PostgreSQL.
- Sample products are inserted only when the products table is empty.
