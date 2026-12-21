$("#loadOrders").addEventListener("click", async () => {
  const message = $("#adminMessage");
  const ordersBox = $("#orders");

  message.textContent = "Checking admin access...";
  ordersBox.innerHTML = "";

  try {
    const r = await fetch("/api/admin/orders", {
      headers: adminHeaders()
    });

    const data = await r.json();

    if (!r.ok) {
      message.textContent = data.error || "Admin access failed.";
      return;
    }

    message.textContent = "Admin access successful!";

    if (!data.length) {
      ordersBox.textContent = "এখনো কোনো Order নেই।";
      return;
    }

    ordersBox.innerHTML = data.map(o => `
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

  } catch (error) {
    message.textContent = "Server connection failed: " + error.message;
  }
});
