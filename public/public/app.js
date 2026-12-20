const $ = s => document.querySelector(s);
const money = n => Number(n).toLocaleString("en-BD");
let products = [];
let cart = JSON.parse(localStorage.getItem("rm_cart") || "[]");

async function loadProducts() {
  const r = await fetch("/api/products");
  products = await r.json();
  renderProducts();
  renderCart();
}

function renderProducts() {
  const q = ($("#search").value || "").toLowerCase();

  const list = products.filter(p =>
    (p.name + " " + p.category).toLowerCase().includes(q)
  );

  $("#products").innerHTML = list.map(p => `
    <article class="product">
      ${p.image_url ? `<img src="${p.image_url}" alt="">` : "🛍️"}
      <h3>${p.name}</h3>
      <p>${p.category}</p>
      <p class="price">৳${money(p.price)}</p>
      <p>Stock: ${p.stock}</p>
      <button class="button" onclick="addToCart(${p.id})">
        Add to Cart
      </button>
    </article>
  `).join("");
}

window.addToCart = id => {
  const item = cart.find(x => x.id === id);

  if (item) item.quantity++;
  else cart.push({id, quantity: 1});

  saveCart();
};

function saveCart() {
  localStorage.setItem("rm_cart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  let total = 0;

  $("#cartItems").innerHTML = cart.map(x => {
    const p = products.find(y => Number(y.id) === Number(x.id));
    if (!p) return "";

    total += Number(p.price) * x.quantity;

    return `
      <div class="cart-row">
        ${p.name} × ${x.quantity}
        <button onclick="changeQty(${x.id},-1)">−</button>
        <button onclick="changeQty(${x.id},1)">+</button>
      </div>
    `;
  }).join("");

  $("#cartTotal").textContent = money(total);
  $("#cartCount").textContent =
    cart.reduce((a, x) => a + x.quantity, 0);
}

window.changeQty = (id, amount) => {
  const item = cart.find(x => x.id === id);
  if (!item) return;

  item.quantity += amount;

  if (item.quantity <= 0)
    cart = cart.filter(x => x !== item);

  saveCart();
};

$("#search").addEventListener("input", renderProducts);

$("#checkoutForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!cart.length) {
    $("#checkoutMessage").textContent = "Cart খালি!";
    return;
  }

  const body = Object.fromEntries(new FormData(e.target));
  body.items = cart;

  try {
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body)
    });

    const data = await r.json();

    if (!r.ok) throw new Error(data.error);

    $("#checkoutMessage").textContent =
      `Order successful! Order ID: ${data.order_id}`;

    cart = [];
    saveCart();
    e.target.reset();
    await loadProducts();

  } catch (error) {
    $("#checkoutMessage").textContent = error.message;
  }
});

function adminHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-key": $("#adminKey").value
  };
}

$("#loadOrders").addEventListener("click", async () => {
  const r = await fetch("/api/admin/orders", {
    headers: adminHeaders()
  });

  const data = await r.json();

  if (!r.ok) {
    $("#adminMessage").textContent = data.error;
    return;
  }

  $("#orders").innerHTML = data.map(o => `
    <div class="product">
      <h3>Order #${o.id}</h3>
      <p>${o.customer_name}</p>
      <p>${o.phone}</p>
      <p>${o.address}</p>
      <p>Total: ৳${money(o.total)}</p>
      <p>${o.payment_method}</p>
      <p>Status: ${o.order_status}</p>
    </div>
  `).join("");
});

$("#productForm").addEventListener("submit", async e => {
  e.preventDefault();

  const body = Object.fromEntries(new FormData(e.target));

  const r = await fetch("/api/admin/products", {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(body)
  });

  const data = await r.json();

  $("#adminMessage").textContent =
    r.ok ? "Product added!" : data.error;

  if (r.ok) {
    e.target.reset();
    await loadProducts();
  }
});

loadProducts().catch(() => {
  $("#products").textContent = "Products load হয়নি।";
});
