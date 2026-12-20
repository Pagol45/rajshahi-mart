# Rajshahi-Mart

A responsive ecommerce starter with product listing, search/category filters, cart, checkout, SQLite order storage and protected admin API.

## Run locally
1. Install Node.js 18 or newer.
2. Extract this project.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and change `ADMIN_PASSWORD`.
5. Run `npm start`.
6. Open `http://localhost:3000`.

## Important before accepting real customers
- This is a starter, not a production-hardened store.
- bKash/Nagad options currently record the selected method; they do not process or verify payments. Apply for merchant access and integrate the official payment gateway before accepting online payments.
- Add a proper admin dashboard UI, customer order tracking, email/SMS notifications, image uploads, shipping rules, backups, HTTPS, rate limiting, validation, CSRF protection and secure admin login before launch.
- Admin API currently uses `x-admin-password`; do not expose this password in a public browser. Use a proper authenticated admin interface/session before production.
- Demo products and images are placeholders; replace with your own product photos and accurate descriptions.
- Set a strong `ADMIN_PASSWORD` in your deployment environment.
