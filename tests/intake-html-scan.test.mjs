// CR137: the JSON-LD and page-identity parsers no longer run htmlparser2's
// unbounded open-element stack over the whole remote body. The old functions
// are copied here as the reference.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { Parser } from "htmlparser2";
import {
  extractJobPageIdentity,
  extractStructuredJobPostings,
} from "../src/core/intake/job-posting-extract.mjs";

function referenceJsonLdBlocks(html) {
  const blocks = [];
  let active = null;
  const parser = new Parser(
    {
      onopentag(name, attributes) {
        if (
          name === "script" &&
          String(attributes.type || "")
            .trim()
            .toLowerCase() === "application/ld+json"
        ) {
          active = "";
        }
      },
      ontext(text) {
        if (active !== null) active += text;
      },
      onclosetag(name) {
        if (name !== "script" || active === null) return;
        blocks.push(active);
        active = null;
      },
    },
    { decodeEntities: true }
  );
  parser.end(String(html || ""));
  return blocks;
}

function referenceIdentityText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function referenceIdentity(html) {
  let active = null;
  let pageTitle = "";
  const headings = [];
  const parser = new Parser(
    {
      onopentag(name) {
        if (active || (name !== "title" && name !== "h1")) return;
        active = { name, text: "" };
      },
      ontext(text) {
        if (active) active.text += text;
      },
      onclosetag(name) {
        if (!active || name !== active.name) return;
        const text = referenceIdentityText(active.text);
        if (text) {
          if (name === "title" && !pageTitle) pageTitle = text;
          if (name === "h1") headings.push(text);
        }
        active = null;
      },
    },
    { decodeEntities: true }
  );
  parser.end(String(html || ""));
  return { pageTitle, headings };
}

// The reference blocks, re-wrapped as plain script elements, run through the
// new extractor: same postings means the new scan found the same blocks.
function referencePostings(html) {
  const wrapped = referenceJsonLdBlocks(html)
    .map((block) => `<script type="application/ld+json">${block}</script>`)
    .join("");
  return extractStructuredJobPostings(wrapped);
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function posting(n) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: `Engineer ${n} &amp; Co`,
    description: `<p>Build things &amp; ship &lt;b&gt; ${n}</p>`,
    url: `https://a.test/${n}`,
    hiringOrganization: { name: "Acme" },
  });
}

const PIECES = [
  () => "<div>",
  () => "</div>",
  () => "<p>",
  () => "</p>",
  () => "<span class='x'>",
  () => "</span>",
  () => "<br>",
  () => "<img src=a.png>",
  () => "</nope>",
  () => "text &amp; more ",
  () => "<h1>Head &amp; line</h1>",
  () => "<h1>",
  () => "</h1>",
  () => "<title>Page Title</title>",
  () => "<TITLE>Other &lt;t&gt;</TITLE>",
  () => "<!-- <h1>hidden</h1> -->",
  () => `<!-- <script type="application/ld+json">${posting(0)}</script> -->`,
  () => '<a href="x>y" title="a > b">link</a>',
  () => "<style>h1 { color: red } </style>",
  () => "<style>.a::after{content:'<script type=\"application/ld+json\">'}</style>",
  () => "<script>var s = '<h1>no</h1>';</script>",
  () => '<script type="text/javascript">if (a < b) { x = "<title>t</title>" }</script>',
  () => "<textarea><h1>in textarea</h1></textarea>",
  () => "<!DOCTYPE html>",
  () => "<?xml version='1.0'?>",
  () => "a < b ",
];

function ldPiece(random, n) {
  const forms = [
    `<script type="application/ld+json">${posting(n)}</script>`,
    `<SCRIPT TYPE="Application/LD+JSON">${posting(n)}</SCRIPT >`,
    `<script type='application/ld+json' data-x="a>b">${posting(n)}</script>`,
    `<script   id=a   type = " application/ld+json ">${posting(n)}</script\n>`,
    `<script type="application/ld+json">[${posting(n)},${posting(n + 1000)}]</script>`,
    `<script type="application/ld+json">{ not json </script>`,
    `<script type="application/ld+json"></script>`,
  ];
  return forms[Math.floor(random() * forms.length)];
}

function randomHtml(seed) {
  const random = seededRandom(seed);
  const count = 5 + Math.floor(random() * 60);
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    if (random() < 0.15) parts.push(ldPiece(random, i));
    else parts.push(PIECES[Math.floor(random() * PIECES.length)]());
  }
  return parts.join(random() < 0.5 ? "" : "\n");
}

function assertSame(html, label) {
  assert.deepEqual(extractJobPageIdentity(html), referenceIdentity(html), `identity: ${label}`);
  assert.deepEqual(extractStructuredJobPostings(html), referencePostings(html), `ld: ${label}`);
}

test("page identity and JSON-LD match the old parsers on every intake fixture", () => {
  const dirs = ["tests/fixtures"];
  let checked = 0;
  const visit = (dir) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${item.name}`;
      if (item.isDirectory()) visit(path);
      else if (/\.html?$/i.test(item.name)) {
        assertSame(readFileSync(path, "utf8"), path);
        checked += 1;
      }
    }
  };
  for (const dir of dirs) visit(dir);
  assert.ok(checked > 0, "expected at least one html fixture");
});

test("page identity and JSON-LD match the old parsers on inline intake markup", () => {
  const samples = [
    `<html><head><title>Bartender jobs in New York</title><script type="application/ld+json">${posting(1)}</script></head><body><h1>Bartender</h1><button>Apply</button></body></html>`,
    `<html><head>${[1, 2, 3].map((n) => `<script type="application/ld+json">${posting(n)}</script>`).join("")}</head><body><h1>Engineering jobs</h1></body></html>`,
    `<script type="application/ld+json">${posting(1)}`,
    `<title>unclosed`,
    "",
  ];
  for (const [index, html] of samples.entries()) assertSame(html, `sample ${index}`);
});

test("page identity and JSON-LD match the old parsers on seeded random HTML", () => {
  let withPostings = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const html = randomHtml(seed);
    assertSame(html, `seed ${seed}`);
    if (extractStructuredJobPostings(html).length > 0) withPostings += 1;
  }
  assert.ok(withPostings > 100, `only ${withPostings} seeds produced postings`);
});

test("deeply nested markup costs work linear in its size, not quadratic", () => {
  for (const unit of ["<div>", "<span>", "<b><i>", "<p><div>"]) {
    for (const closers of ["", "</x>"]) {
      const n = Math.floor(900_000 / (unit.length + closers.length));
      const html = `<title>T</title>${(unit + closers).repeat(n)}<h1>late</h1>`;
      const identityProbe = { steps: 0, maxDepth: 0 };
      extractJobPageIdentity(html, identityProbe);
      assert.ok(
        identityProbe.maxDepth <= 513,
        `${JSON.stringify(unit)} reached depth ${identityProbe.maxDepth}`
      );
      assert.ok(
        identityProbe.steps <= 513 * 4 + 12 * html.length,
        `${JSON.stringify(unit)} identity took ${identityProbe.steps} steps for ${html.length} chars`
      );
      const ldProbe = { steps: 0 };
      extractStructuredJobPostings(html, ldProbe);
      assert.ok(
        ldProbe.steps <= 12 * html.length,
        `${JSON.stringify(unit)} json-ld took ${ldProbe.steps} steps for ${html.length} chars`
      );
    }
  }
});

test("a title seen before the depth cap survives an early stop", () => {
  const html = `<title>Kept</title>${"<div>".repeat(5000)}<h1>never read</h1>`;
  assert.deepEqual(extractJobPageIdentity(html), { pageTitle: "Kept", headings: [] });
});

test("JSON-LD scripts after a deep nest are still found", () => {
  const html = `${"<div>".repeat(200_000)}<script type="application/ld+json">${posting(7)}</script>`;
  const postings = extractStructuredJobPostings(html);
  assert.equal(postings.length, 1);
  assert.equal(postings[0].title, "Engineer 7 &amp; Co");
});
