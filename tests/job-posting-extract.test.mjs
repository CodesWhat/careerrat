// CR136: structured-posting dedup is indexed instead of pairwise. The old
// pairwise comparison is copied here as the reference.
import assert from "node:assert/strict";
import test from "node:test";
import {
  coerceText,
  collectJobPostings,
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

// CR137: field coercion is iterative, not a recursive Array.join.
function randomNested(rand, depth) {
  const length = Math.floor(rand() * 4);
  const items = [];
  for (let i = 0; i < length; i += 1) {
    const roll = rand();
    if (depth > 0 && roll < 0.35) items.push(randomNested(rand, depth - 1));
    else if (roll < 0.5) items.push(null);
    else if (roll < 0.6) items.push({ a: 1 });
    else if (roll < 0.8) items.push(Math.floor(rand() * 100));
    else items.push(`s${Math.floor(rand() * 10)}`);
  }
  return items;
}

test("coerceText matches String() on random nested arrays", () => {
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 500; i += 1) {
    const value = randomNested(rand, 5);
    assert.equal(coerceText(value), String(value || ""));
  }
  for (const value of [
    null,
    undefined,
    0,
    "",
    "x",
    7,
    true,
    {},
    [],
    [[]],
    [[], []],
    [null, [undefined]],
  ]) {
    assert.equal(coerceText(value), String(value || ""));
  }
});

test("coerceText does linear work on deep and wide arrays", () => {
  let deep = ["x"];
  for (let i = 0; i < 100000; i += 1) deep = [deep];
  assert.equal(coerceText(deep), "x");
  const wide = Array.from({ length: 200000 }, () => ["a"]);
  assert.equal(coerceText(wide).length, 200000 * 2 - 1);
  let steps = 0;
  const counted = [];
  for (let i = 0; i < 1000; i += 1) {
    const item = {
      toString: () => {
        steps += 1;
        return "y";
      },
    };
    counted.push([item, [item]]);
  }
  coerceText(counted);
  assert.equal(steps, 2000);
});

test("a malformed deep-array posting does not stop a valid sibling", () => {
  const depth = 5000;
  const deep = `${"[".repeat(depth)}"x"${"]".repeat(depth)}`;
  const bad = `{"@type":"JobPosting","title":"Bad","description":${deep},"url":${deep}}`;
  const good = JSON.stringify({
    "@type": "JobPosting",
    title: "Good",
    description: "Real description",
    url: "https://example.com/good",
  });
  const html = [bad, good].map((p) => `<script type="application/ld+json">${p}</script>`).join("");
  const found = extractStructuredJobPostings(html);
  assert.ok(found.some((entry) => entry.title === "Good"));
});

function ldPage(...postings) {
  return postings
    .map((p) => `<script type="application/ld+json">${JSON.stringify(p)}</script>`)
    .join("");
}

function posting(title, extra = {}) {
  return {
    "@type": "JobPosting",
    title,
    description: "Real description",
    url: `https://example.com/${title}`,
    ...extra,
  };
}

test("a node whose @type can't be read doesn't stop siblings or @graph", () => {
  const bad = {
    get "@type"() {
      throw new Error("unreadable type");
    },
    "@graph": [posting("InsideBad")],
  };
  const out = [];
  collectJobPostings([posting("Before"), bad, posting("After")], out);
  assert.deepEqual(
    out.map((p) => p.title),
    ["Before", "InsideBad", "After"]
  );
});

test("a deeply nested @type next to valid postings leaves them extracted", () => {
  const depth = 5000;
  // Built as raw JSON text: JSON.stringify on a 5000-deep array overflows Linux's stack.
  const deepType = `${"[".repeat(depth)}"x"${"]".repeat(depth)}`;
  const item = (title) => JSON.stringify(posting(title));
  const page = `[${item("One")},{"@type":${deepType},"@graph":[${item("Two")}]},${item("Three")}]`;
  const found = extractStructuredJobPostings(`<script type="application/ld+json">${page}</script>`);
  assert.deepEqual(
    found.map((p) => p.title),
    ["One", "Two", "Three"]
  );
});

function compFor(baseSalary) {
  return extractStructuredJobPostings(ldPage(posting("Pay", { baseSalary })))[0].comp;
}

test("zero compensation is kept, as it was before this branch", () => {
  assert.equal(
    compFor({
      currency: "USD",
      value: { minValue: 0, maxValue: 0, unitText: "HOUR" },
    }),
    "$0 to $0 per hour"
  );
  assert.equal(compFor({ currency: "USD", value: { value: 0, unitText: "HOUR" } }), "$0 per hour");
  assert.equal(compFor({ currency: "USD", value: 0 }), "$0");
  assert.equal(compFor({ currency: "USD", value: "0" }), "$0");
});

test("normal salaries are unchanged", () => {
  assert.equal(
    compFor({
      currency: "USD",
      value: { minValue: 90000, maxValue: "120000.456", unitText: "YEAR" },
    }),
    "$90,000 to $120,000.46 per year"
  );
  assert.equal(compFor({ currency: "EUR", value: { value: [5] } }), "EUR 5");
  assert.equal(compFor({ currency: "USD", value: { value: [1, 2] } }), "");
  assert.equal(compFor({ currency: "USD", value: { value: "abc" } }), "");
  assert.equal(compFor({ currency: "USD", value: { value: [] } }), "");
});

function rawSalaryPage(valueJson, field = "value") {
  const body = `{"@type":"JobPosting","title":"Pay","description":"Real description","baseSalary":{"currency":"USD","value":{"${field}":${valueJson}}}}`;
  return `<script type="application/ld+json">${body}</script>`;
}

test("a deep salary array does not overflow and does linear work", () => {
  const stepsFor = (depth) => {
    const probe = { steps: 0 };
    const deep = extractStructuredJobPostings(
      rawSalaryPage(`${"[".repeat(depth)}7${"]".repeat(depth)}`),
      probe
    );
    assert.equal(deep[0].comp, "$7");
    return probe.steps;
  };
  const small = stepsFor(25000);
  const large = stepsFor(100000);
  assert.ok(large >= 100000, `deep steps ${large} below the nesting depth`);
  assert.ok(large <= 100000 * 8, `deep steps ${large}`);
  assert.ok(large <= small * 4 * 1.1, `deep steps grew ${small} -> ${large}`);

  const wideSteps = (count) => {
    const probe = { steps: 0 };
    const wide = extractStructuredJobPostings(rawSalaryPage(`[${"[1],".repeat(count)}[1]]`), probe);
    assert.equal(wide[0].comp, "");
    return probe.steps;
  };
  const wideSmall = wideSteps(50000);
  const wideLarge = wideSteps(200000);
  assert.ok(wideLarge >= 200000, `wide steps ${wideLarge} below the element count`);
  assert.ok(wideLarge <= 200000 * 8, `wide steps ${wideLarge}`);
  assert.ok(wideLarge <= wideSmall * 4 * 1.1, `wide steps grew ${wideSmall} -> ${wideLarge}`);
});

test("a posting whose @type is 25,000 nested arrays is still extracted", () => {
  const depth = 25000;
  const typeJson = `${"[".repeat(depth)}"JobPosting"${"]".repeat(depth)}`;
  const body = `{"@type":${typeJson},"title":"Deep type","description":"Real description"}`;
  const found = extractStructuredJobPostings(`<script type="application/ld+json">${body}</script>`);
  assert.equal(found.length, 1);
  assert.equal(found[0].title, "Deep type");
});

for (const field of ["minValue", "maxValue"]) {
  test(`a deep ${field} array does not overflow and does linear work`, () => {
    const stepsFor = (depth) => {
      const probe = { steps: 0 };
      const found = extractStructuredJobPostings(
        rawSalaryPage(`${"[".repeat(depth)}7${"]".repeat(depth)}`, field),
        probe
      );
      assert.equal(found[0].comp, "$7");
      return probe.steps;
    };
    const small = stepsFor(25000);
    const large = stepsFor(100000);
    assert.ok(large >= 100000, `${field} steps ${large} below the nesting depth`);
    assert.ok(large <= 100000 * 8, `${field} steps ${large}`);
    assert.ok(large <= small * 4 * 1.1, `${field} steps grew ${small} -> ${large}`);
  });
}
