const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Set temporary DB_PATH inside os.tmpdir() BEFORE importing app
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vto-health-test-"));
const tempDbPath = path.join(tempDir, "store.db");
process.env.DB_PATH = tempDbPath;

const app = require("../app");

describe("Health & Unknown API Routes", () => {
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

  it("GET /api/health returns ok", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data, { status: "ok" });
  });

  it("Unknown API route returns JSON 404", async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const contentType = res.headers.get("content-type") || "";
    assert.match(contentType, /application\/json/);
    const data = await res.json();
    assert.deepEqual(data, { error: "Not found" });
  });
});
