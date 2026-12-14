const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Set temporary DB_PATH inside os.tmpdir() BEFORE importing app
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vto-products-test-"));
const tempDbPath = path.join(tempDir, "store.db");
process.env.DB_PATH = tempDbPath;

const app = require("../app");

describe("Products API", () => {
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

  it("GET /api/products returns products with id, name, price and category", async () => {
    const res = await fetch(`${baseUrl}/api/products`);
    assert.equal(res.status, 200);
    const products = await res.json();
    assert.ok(Array.isArray(products));
    assert.ok(products.length > 0);
    for (const product of products) {
      assert.equal(typeof product.id, "number");
      assert.equal(typeof product.name, "string");
      assert.equal(typeof product.price, "number");
      assert.equal(typeof product.category, "string");
    }
  });

  it("GET /api/products/:id returns a product", async () => {
    const res = await fetch(`${baseUrl}/api/products/1`);
    assert.equal(res.status, 200);
    const product = await res.json();
    assert.equal(product.id, 1);
    assert.equal(typeof product.name, "string");
    assert.equal(typeof product.price, "number");
  });

  it("Unknown product ID returns 404", async () => {
    const res = await fetch(`${baseUrl}/api/products/999999`);
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.equal(data.error, "Product 999999 not found");
  });
});
