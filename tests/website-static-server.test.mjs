import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import { startStaticServer } from "../apps/website/browser-checks/static-server.mjs";

const vercel = JSON.parse(
  readFileSync(new URL("../apps/website/vercel.json", import.meta.url), "utf8")
);
const globalHeaders = vercel.headers.find((entry) => entry.source === "/(.*)").headers;
const csp = globalHeaders.find((h) => h.key === "Content-Security-Policy").value;

describe("website static server", () => {
  let root;
  let server;
  let origin;

  before(async () => {
    root = mkdtempSync(join(tmpdir(), "website-static-"));
    mkdirSync(join(root, "docs"));
    writeFileSync(join(root, "index.html"), "<h1>home</h1>");
    writeFileSync(join(root, "about.html"), "<h1>about</h1>");
    writeFileSync(join(root, "docs", "index.html"), "<h1>docs</h1>");
    writeFileSync(join(root, "404.html"), "<h1>gone</h1>");
    server = await startStaticServer({ root });
    origin = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((ok) => server.close(ok));
    if (root) rmSync(root, { recursive: true, force: true });
  });

  function get(path) {
    return fetch(`${origin}${path}`, { redirect: "manual" });
  }

  function assertGlobalHeaders(res) {
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("content-security-policy"), csp);
    for (const { key, value } of globalHeaders) assert.equal(res.headers.get(key), value, key);
  }

  test("serves the home page", async () => {
    const res = await get("/");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/html/);
    assert.equal(await res.text(), "<h1>home</h1>");
    assertGlobalHeaders(res);
  });

  test("maps /x to x.html", async () => {
    const res = await get("/about");
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "<h1>about</h1>");
    assertGlobalHeaders(res);
  });

  test("redirects a directory without a trailing slash", async () => {
    const res = await get("/docs");
    assert.equal(res.status, 308);
    assert.equal(res.headers.get("location"), "/docs/");
    assertGlobalHeaders(res);
  });

  test("serves a directory index with a trailing slash", async () => {
    const res = await get("/docs/");
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "<h1>docs</h1>");
    assertGlobalHeaders(res);
  });

  test("serves 404.html for a missing path", async () => {
    const res = await get("/missing");
    assert.equal(res.status, 404);
    assert.equal(await res.text(), "<h1>gone</h1>");
    assertGlobalHeaders(res);
  });

  test("refuses path traversal", async () => {
    for (const path of ["/%2e%2e/etc/passwd", "/..%2f..%2fetc/passwd", "/docs/%2e%2e/%2e%2e/x"]) {
      const res = await get(path);
      assert.notEqual(res.status, 200, path);
      assertGlobalHeaders(res);
    }
  });
});
