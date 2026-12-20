const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY;
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("Missing DATABASE_URL. Add a Render PostgreSQL connection string.");
  process.exit(1);
}
if (!ADMIN_KEY || ADMIN_KEY.length < 20) {
  console.error("Missing/weak ADMIN_KEY. Set a long random secret (at least 20 characters).");
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.static("public"));
app.use("/api/", rateLimit({ windowMs: 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false }));

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      description TEXT NOT NULL DEFAULT '',
      price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      items JSONB NOT NULL,
      total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('COD','bKash','Nagad')),
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'Unpaid',
      order_status TEXT NOT NULL DEFAULT 'New',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  const count = await pool.query("SELECT COUNT(*)::int AS n FROM products");
  if (count.rows[0].n === 0) {
    await pool.query(
      `INSERT INTO products (name, category, description, price, image_url, stock) VALUES
       ('Sample T-shirt', 'Fashion', 'Replace this sample with your own product.', 450, '', 20),
       ('Sample Backpack', 'Accessories', 'Replace this sample with your own product.', 850, '', 10),
       ('Sample Water Bottle', 'Home', 'Replace this sample with your own product.', 250, '', 25)`
    );
  }
}

function requireAdmin(req, res, next) {
  const supplied = req.get("x-admin-key") || "";
  if (supplied.length !== ADMIN_KEY.length ||
      !require("crypto").timingSafeEqual(Buffer.from(supplied), Buffer.from(ADMIN_KEY))) {
    return res.status(401).json({ error: "Admin authentication failed." });
  }
  next();
}

app.get("/api/health", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ ok: true, database: "connected" }); }
  catch { res.status(503).json({ ok: false, database: "unavailable" }); }
});

app.get("/api/products", async (_req, res) => {
  try {
    const r = await pool.query("SELECT id,name,category,description,price,image_url,stock FROM products WHERE active=TRUE ORDER BY created_at DESC");
    res.json(r.rows);
  } catch { res.status(500).json({ error: "Could not load products." }); }
});

app.post("/api/orders", async (req, res) => {
  const { customer_name, phone, address, items, payment_method, payment_reference = "" } = req.body || {};
  if (!customer_name?.trim() || !phone?.trim() || !address?.trim() ||
      !Array.isArray(items) || items.length === 0 ||
      !["COD", "bKash", "Nagad"].includes(payment_method)) {
    return res.status(400).json({ error: "Please complete all required checkout fields." });
  }
  if (items.length > 30) return res.status(400).json({ error: "Too many items." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let total = 0;
    const verifiedItems = [];
    for (const item of items) {
      const id = Number(item.id), qty = Number(item.quantity);
      if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error("Invalid item quantity.");
      const p = await client.query("SELECT id,name,price,stock FROM products WHERE id=$1 AND active=TRUE FOR UPDATE", [id]);
      if (!p.rowCount || p.rows[0].stock < qty) throw new Error("A product is unavailable or has insufficient stock.");
      const product = p.rows[0];
      total += Number(product.price) * qty;
      verifiedItems.push({ id: product.id, name: product.name, price: Number(product.price), quantity: qty });
      await client.query("UPDATE products SET stock=stock-$1 WHERE id=$2", [qty, id]);
    }
    const ref = String(payment_reference).trim().slice(0, 100);
    const paymentStatus = payment_method === "COD" ? "Pay on delivery" : (ref ? "Awaiting manual verification" : "Awaiting payment reference");
    const result = await client.query(
      `INSERT INTO orders (customer_name,phone,address,items,total,payment_method,payment_reference,payment_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [customer_name.trim().slice(0,120), phone.trim().slice(0,30), address.trim().slice(0,500),
       JSON.stringify(verifiedItems), total, payment_method, ref, paymentStatus]
    );
    await client.query("COMMIT");
    res.status(201).json({ ok: true, order_id: result.rows[0].id, total, note: payment_method === "COD" ? "Order received." : "Order received. Payment will be checked manually; this is not an automatic gateway payment." });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(400).json({ error: e.message || "Could not place order." });
  } finally { client.release(); }
});

app.get("/api/admin/orders", requireAdmin, async (_req, res) => {
  const r = await pool.query("SELECT * FROM orders ORDER BY created_at DESC LIMIT 300");
  res.json(r.rows);
});
app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const allowed = ["New","Confirmed","Processing","Shipped","Delivered","Cancelled"];
  const status = req.body?.order_status;
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid order status." });
  const r = await pool.query("UPDATE orders SET order_status=$1 WHERE id=$2 RETURNING id,order_status", [status, req.params.id]);
  if (!r.rowCount) return res.status(404).json({ error: "Order not found." });
  res.json(r.rows[0]);
});
app.post("/api/admin/products", requireAdmin, async (req, res) => {
  const { name, category, description = "", price, image_url = "", stock = 0 } = req.body || {};
  const n = Number(price), s = Number(stock);
  if (!name?.trim() || !category?.trim() || !Number.isFinite(n) || n < 0 || !Number.isInteger(s) || s < 0) {
    return res.status(400).json({ error: "Enter a product name, category, valid price and stock." });
  }
  const r = await pool.query(
    "INSERT INTO products (name,category,description,price,image_url,stock) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
    [name.trim().slice(0,150), category.trim().slice(0,80), String(description).slice(0,1000), n, String(image_url).slice(0,1000), s]
  );
  res.status(201).json(r.rows[0]);
});
app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
  const r = await pool.query("UPDATE products SET active=FALSE WHERE id=$1 RETURNING id", [req.params.id]);
  if (!r.rowCount) return res.status(404).json({ error: "Product not found." });
  res.json({ ok: true });
});

app.get("*", (_req, res) => res.sendFile(require("path").join(__dirname, "public", "index.html")));
initDb().then(() => app.listen(PORT, () => console.log(`Rajshahi-Mart running on ${PORT}`)))
  .catch(err => { console.error("Database initialization failed:", err); process.exit(1); });
