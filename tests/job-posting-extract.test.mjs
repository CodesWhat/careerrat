// CR136: structured-posting dedup is indexed instead of pairwise. The old
// pairwise comparison is copied here as the reference.
import assert from "node:assert/strict";
import test from "node:test";
import {
  createStructuredPostingIndex,
  extractStructuredJobPostings,
} from "../src/core/intake/job-posting-extract.mjs";

function referenceSame(left, right) {
  const sameContent =
    left.title === right.title &&
    left.description === right.description &&
    left.url === right.url &&
    left.company === right.company &&
    left.location === right.location &&
    left.comp === right.comp &&
    left.postedAt === right.postedAt;
  if (!sameContent) return false;
  return !left.identifier || !right.identifier || left.identifier === right.identifier;
}

function referenceDedupe(entries) {
  const kept = [];
  for (const entry of entries) {
    if (kept.some((existing) => referenceSame(existing, entry))) continue;
    kept.push(entry);
  }
  return kept;
}

function indexedDedupe(entries, probe = null) {
  const index = createStructuredPostingIndex(probe);
  return entries.filter((entry) => index.add(entry));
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

function entry(overrides = {}) {
  return {
    title: "Engineer",
    description: "Build things",
    url: "https://a.test/1",
    identifier: "",
    company: "Acme",
    location: "Remote",
    comp: "",
    postedAt: null,
    ...overrides,
  };
}

test("indexed dedup keeps the missing-identifier rule", () => {
  const cases = [
    [entry(), entry()],
    [entry({ identifier: "A" }), entry({ identifier: "A" })],
    [entry({ identifier: "A" }), entry({ identifier: "B" })],
    [entry({ identifier: "A" }), entry()],
    [entry(), entry({ identifier: "A" })],
    [entry({ identifier: "A" }), entry({ identifier: "B" }), entry()],
    [entry({ identifier: "A" }), entry({ identifier: "B" }), entry({ identifier: "B" })],
    [entry({ postedAt: "2026-01-01T00:00:00.000Z" }), entry({ postedAt: null })],
    [entry({ title: "A" }), entry({ title: "B" })],
  ];
  for (const entries of cases) {
    assert.deepEqual(indexedDedupe(entries), referenceDedupe(entries), JSON.stringify(entries));
  }
});

test("indexed dedup matches the pairwise reference on seeded random entries", () => {
  const random = seededRandom(0x136e);
  const pick = (values) => values[Math.floor(random() * values.length)];
  for (let n = 0; n < 2000; n += 1) {
    const entries = [];
    const count = 1 + Math.floor(random() * 12);
    for (let k = 0; k < count; k += 1) {
      entries.push(
        entry({
          title: pick(["T1", "T2"]),
          description: pick(["", "d1", "d2"]),
          url: pick(["", "u1"]),
          company: pick(["C1", "C2"]),
          location: pick(["", "L1"]),
          comp: pick(["", "$1"]),
          postedAt: pick([null, "2026-01-01T00:00:00.000Z"]),
          identifier: pick(["", "", "I1", "I2", "I3"]),
        })
      );
    }
    assert.deepEqual(indexedDedupe(entries), referenceDedupe(entries), JSON.stringify(entries));
  }
});

test("indexed dedup does constant work per posting", () => {
  for (const n of [1000, 20000]) {
    // One bucket of identical content with many distinct identifiers is the
    // old worst case: every entry compared against every kept entry.
    const entries = Array.from({ length: n }, (_, i) => entry({ identifier: `id-${i}` }));
    const probe = { steps: 0 };
    assert.equal(indexedDedupe(entries, probe).length, n);
    assert.equal(probe.steps, n);
  }
  const entries = Array.from({ length: 300 }, (_, i) => entry({ identifier: `id-${i}` }));
  assert.deepEqual(indexedDedupe(entries), referenceDedupe(entries));
});

test("extractStructuredJobPostings dedups across JSON-LD blocks", () => {
  const posting = (identifier) =>
    JSON.stringify({
      "@type": "JobPosting",
      title: "Engineer",
      description: "Build things",
      url: "https://a.test/1",
      ...(identifier ? { identifier } : {}),
    });
  const html = [
    posting("A"),
    posting("A"),
    posting("B"),
    posting(""),
    JSON.stringify({ "@type": "JobPosting", title: "Other", url: "https://a.test/2" }),
  ]
    .map((block) => `<script type="application/ld+json">${block}</script>`)
    .join("");
  const postings = extractStructuredJobPostings(html);
  assert.deepEqual(
    postings.map((p) => [p.title, p.identifier]),
    [
      ["Engineer", "A"],
      ["Engineer", "B"],
      ["Other", ""],
    ]
  );
});
