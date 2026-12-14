const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Set temporary DB_PATH inside os.tmpdir() BEFORE importing app
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vto-orders-test-"));
const tempDbPath = path.join(tempDir, "store.db");
process.env.DB_PATH = tempDbPath;

const app = require("../app");

describe("Orders API", () => {
  let server;
  let baseUrl;

  before(async () => {
    await app.ready;
    server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("POST /api/orders with an empty body returns 400", async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, "Name is required.");
  });

  it("POST /api/orders with an empty name returns 400", async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "   ",
        email: "jane@example.com",
        address: "123 Main St",
        items: [{ productId: 1, quantity: 1 }],
      }),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.error, "Name is required.");
  });

  it("Valid order creation returns an ID", async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane Doe",
        email: "jane@example.com",
        address: "123 Main St",
        items: [{ productId: 1, quantity: 2 }],
      }),
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(typeof data.orderId, "number");
    assert.ok(data.orderId >= 1);
  });

  it("GET /api/orders/:id returns saved items", async () => {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alex Smith",
        email: "alex@example.com",
        address: "456 Oak Ave",
        items: [
          { productId: 1, quantity: 1 },
          { productId: 2, quantity: 3 },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const { orderId } = await createRes.json();

    const getRes = await fetch(`${baseUrl}/api/orders/${orderId}`);
    assert.equal(getRes.status, 200);
    const order = await getRes.json();
    assert.equal(order.id, orderId);
    assert.equal(order.customer_name, "Alex Smith");
    assert.equal(order.customer_email, "alex@example.com");
    assert.equal(order.address, "456 Oak Ave");
    assert.ok(Array.isArray(order.items));
    assert.equal(order.items.length, 2);
    assert.equal(order.items[0].product_id, 1);
    assert.equal(order.items[0].quantity, 1);
    assert.equal(order.items[1].product_id, 2);
    assert.equal(order.items[1].quantity, 3);
    assert.equal(typeof order.items[0].product_name, "string");
  });

  it("Fake lower product price is ignored; the database price is used", async () => {
    const productRes = await fetch(`${baseUrl}/api/products/1`);
    assert.equal(productRes.status, 200);
    const dbProduct = await productRes.json();

    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Price Checker",
        email: "price@example.com",
        address: "789 Pine Rd",
        items: [{ productId: 1, quantity: 2, price: 0.01, unitPrice: 0.01 }],
      }),
    });
    assert.equal(createRes.status, 201);
    const { orderId } = await createRes.json();

    const orderRes = await fetch(`${baseUrl}/api/orders/${orderId}`);
    assert.equal(orderRes.status, 200);
    const order = await orderRes.json();
    assert.equal(order.items[0].unit_price, dbProduct.price);
    assert.equal(order.total, dbProduct.price * 2);
  });

  it("Request bodies larger than 10KB are rejected", async () => {
    const oversizedAddress = "A".repeat(12 * 1024);
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Big Payload",
        email: "big@example.com",
        address: oversizedAddress,
        items: [{ productId: 1, quantity: 1 }],
      }),
    });
    assert.equal(res.status, 413);
    const data = await res.json();
    assert.equal(data.error, "Request body too large.");
  });
});
