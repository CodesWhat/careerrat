// CR137: the JSON-LD and page-identity parsers run on a linear-cost event
// parser built on htmlparser2's Tokenizer. The differential below compares
// them directly against the parent commit's functions (the htmlparser2 Parser
// versions, copied verbatim into tests/helpers/parent-intake) and against
// Parser's own event stream.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { Parser } from "htmlparser2";
import {
  extractJobPageIdentity,
  extractStructuredJobPostings,
} from "../src/core/intake/job-posting-extract.mjs";
import { parseHtmlEvents } from "../src/core/text/html-events.mjs";
import { htmlToPlainText } from "../src/core/text/html-text.mjs";
import { htmlToPlainText as parentPlainText } from "./helpers/parent-intake/html-text.mjs";
import {
  extractJobPageIdentity as parentIdentity,
  extractStructuredJobPostings as parentPostings,
} from "./helpers/parent-intake/job-posting-extract.mjs";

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
    description: `<p>Build things &amp; ship &lt;b&gt; ${n}</p><div>x</div>`,
    url: `https://a.test/${n}`,
    hiringOrganization: { name: "Acme" },
  });
}

function parserEvents(html) {
  const events = [];
  const parser = new Parser(
    {
      onopentag(name, attributes) {
        events.push(["open", name, attributes.type]);
      },
      ontext(text) {
        events.push(["text", text]);
      },
      onclosetag(name) {
        events.push(["close", name]);
      },
    },
    { decodeEntities: true }
  );
  parser.end(String(html || ""));
  return mergeText(events);
}

function newEvents(html) {
  const events = [];
  parseHtmlEvents(html, {
    onopentag(name, type) {
      events.push(["open", name, type]);
    },
    ontext(text) {
      events.push(["text", text]);
    },
    onclosetag(name) {
      events.push(["close", name]);
    },
  });
  return mergeText(events);
}

function mergeText(events) {
  const merged = [];
  for (const event of events) {
    const last = merged.at(-1);
    if (event[0] === "text" && last?.[0] === "text") last[1] += event[1];
    else merged.push([...event]);
  }
  return merged;
}

// Same output as the parent, except where the parent can't finish (a stack
// overflow on deep JSON); there the new code must still return a result.
function assertSame(html, label) {
  assert.deepEqual(newEvents(html), parserEvents(html), `events: ${label}`);
  assert.deepEqual(extractJobPageIdentity(html), parentIdentity(html), `identity: ${label}`);
  assert.equal(htmlToPlainText(html), parentPlainText(html), `plain text: ${label}`);
  let expected;
  try {
    expected = parentPostings(html);
  } catch (error) {
    assert.ok(error instanceof RangeError, `parent failed unexpectedly: ${error}`);
    assert.ok(Array.isArray(extractStructuredJobPostings(html)), `new code must finish: ${label}`);
    return;
  }
  assert.deepEqual(extractStructuredJobPostings(html), expected, `ld: ${label}`);
}

const LD = (body, open = '<script type="application/ld+json">') => `${open}${body}</script>`;

const HAND_WRITTEN = {
  "unquoted url attribute ending in a slash": [
    `<a href=https://a.test/jobs/>x</a>${LD(posting(1))}<h1>After</h1>`,
    `<script src=https://a.test/x/ type="application/ld+json">${posting(2)}</script><h1>H</h1>`,
    `<script type=application/ld+json/>${posting(3)}</script><h1>H</h1>`,
    `<img src=a/><script type="application/ld+json">${posting(4)}</script>`,
  ],
  "typed self-closing script": [
    `<script type="application/ld+json"/>${posting(5)}</script>`,
    `<script/>${LD(posting(6))}`,
    `<script type="application/ld+json" />${posting(7)}<h1>x</h1></script>`,
    `<script/><title>Gone?</title><h1>H</h1>`,
  ],
  "cdata in html": [
    `<![CDATA[ ${LD(posting(8))} ]]><h1>C</h1>`,
    `<div><![CDATA[<h1>no</h1>]]></div>${LD(posting(9))}`,
    `<![CDATA[ unterminated ${LD(posting(10))}`,
  ],
  "cdata in svg script": [
    `<svg><script type="application/ld+json"><![CDATA[${posting(11)}]]></script></svg>`,
    `<svg><script type="application/ld+json">${posting(12)}</script></svg><h1>S</h1>`,
    `<svg><![CDATA[<h1>t</h1>]]><title>svg title</title></svg><title>Real</title>`,
    `<math><![CDATA[x]]><script type="application/ld+json">${posting(13)}</script></math>`,
  ],
  "svg and mathml entities": [
    `<svg><script type="application/ld+json">{"@type":"JobPosting","title":"A &amp; B &lt; C","url":"https://x.test"}</script></svg>`,
    `<svg><desc>&amp;&#38;&copy;</desc><title>T &amp; U</title></svg><h1>&lt;h&gt; &amp;amp;</h1>`,
    `<math><mi>&alpha;</mi><script type="application/ld+json">${posting(14)}</script></math>`,
    `<svg><foreignObject><h1>in fo &amp; co</h1><title>fo title</title></foreignObject></svg>`,
    `<svg><foreignobject><p>x</p></foreignobject><linearGradient/><clippath></clipPath></svg><h1>after</h1>`,
  ],
  "comment recovery": [
    `<!-->${LD(posting(15))}`,
    `<!--->${LD(posting(16))}`,
    `<!-- a --!>${LD(posting(17))}`,
    `<!-- unterminated ${LD(posting(18))}`,
    `<!-- a -- b -->${LD(posting(19))}<h1>x</h1>`,
    `<!x ${LD(posting(20))}>after<h1>y</h1>`,
    `<?pi ${LD(posting(21))}?><h1>z</h1>`,
    `</ ${LD(posting(22))}><h1>w</h1>`,
  ],
  "noscript and template": [
    `<noscript>${LD(posting(23))}<h1>ns</h1></noscript><h1>real</h1>`,
    `<template>${LD(posting(24))}<title>tt</title></template><title>Page</title>`,
    `<head><noscript><h1>a</h1></noscript></head>${LD(posting(25))}`,
  ],
  "uppercase and quoted types": [
    `<SCRIPT TYPE="Application/LD+JSON">${posting(26)}</SCRIPT>`,
    `<script type='application/ld+json'>${posting(27)}</script>`,
    `<script type=" application/ld+json ">${posting(28)}</script>`,
    `<script type="text/javascript" type="application/ld+json">${posting(29)}</script>`,
    `<script type="application/ld+json" type="text/plain">${posting(30)}</script>`,
    `<script type="application/ld&#43;json">${posting(31)}</script>`,
    `<script type=application/ld+json>${posting(32)}</script>`,
    `<script data-type="application/ld+json">${posting(33)}</script>`,
  ],
  "multiple blocks": [
    `${LD(posting(34))}<div>${LD(posting(35))}</div>${LD(`[${posting(36)},${posting(37)}]`)}`,
    `${LD(posting(38))}${LD("{ not json")}${LD("")}${LD(posting(39))}`,
    `<script type="application/ld+json">${posting(40)}<script type="application/ld+json">${posting(41)}</script>`,
    `<script type="application/ld+json">${posting(42)}`,
    `<title>unclosed`,
    "",
  ],
  "tree rules": [
    "<p>a<div>b</p>c</div></p><br></br><h1>x<h1>y</h1>z</h1>",
    "<form><form><h1>f</h1></form></form><table><tr><td>a<td>b<tr><td>c</table>",
    "<ul><li>a<li>b</ul><select><option>a<option>b</select><a>x<a>y</a></a>",
    `<body><head><script type='application/ld+json'>${posting(43)}<body>`,
    "<image src=a><svg><image/><circle/></svg><img/>",
  ],
};

test("event stream, identity, plain text and JSON-LD match the parent on hand-written HTML", () => {
  let checked = 0;
  for (const [group, samples] of Object.entries(HAND_WRITTEN)) {
    for (const [index, html] of samples.entries()) {
      assertSame(html, `${group} ${index}`);
      checked += 1;
    }
  }
  assert.ok(checked >= 50);
});

test("the hand-written cases still extract what they should", () => {
  const titles = (html) => extractStructuredJobPostings(html).map((entry) => entry.title);
  assert.deepEqual(titles(`<a href=https://a.test/jobs/>x</a>${LD(posting(1))}`), [
    "Engineer 1 &amp; Co",
  ]);
  assert.deepEqual(titles(`<script type="application/ld+json"/>${posting(5)}</script>`), [
    "Engineer 5 &amp; Co",
  ]);
  assert.deepEqual(titles(`<noscript>${LD(posting(23))}</noscript>`), ["Engineer 23 &amp; Co"]);
  assert.deepEqual(titles(`<![CDATA[ ${LD(posting(8))} ]]>`), []);
  assert.deepEqual(
    titles(`<svg><script type="application/ld+json">${posting(12)}</script></svg>`),
    ["Engineer 12 & Co"]
  );
});

test("every intake fixture matches the parent", () => {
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
  visit("tests/fixtures");
  assert.ok(checked > 0, "expected at least one html fixture");
});

const PIECES = [
  "<div>",
  "</div>",
  "<p>",
  "</p>",
  "<span class='x'>",
  "</span>",
  "<br>",
  "</br>",
  "<img src=a.png>",
  "<a href=https://a.test/x/>",
  "<a href=/y/ >",
  "</a>",
  "</nope>",
  "text &amp; more ",
  "&#x41;&copy &notit;",
  "<h1>Head &amp; line</h1>",
  "<h1>",
  "</h1>",
  "<title>Page Title</title>",
  "<TITLE>Other &lt;t&gt;</TITLE>",
  "<!-- <h1>hidden</h1> -->",
  "<!-->",
  "<!--->",
  "<!-- x --!>",
  "<!-- open",
  "<a href='x>y' title=\"a > b\">link</a>",
  "<style>h1 { color: red } </style>",
  "<script>var s = '<h1>no</h1>';</script>",
  '<script type="text/javascript">if (a < b) { x = "<title>t</title>" }</script>',
  "<script/>",
  "<script src=a/>",
  "<textarea><h1>in textarea</h1></textarea>",
  "<noscript><h1>ns</h1></noscript>",
  "<template><h1>tpl</h1></template>",
  "<svg>",
  "</svg>",
  "<svg/>",
  "<math>",
  "</math>",
  "<foreignObject>",
  "</foreignObject>",
  "<desc>d &amp; e</desc>",
  "<![CDATA[ <h1>cd</h1> ]]>",
  "<![CDATA[ open",
  "<!DOCTYPE html>",
  "<?xml version='1.0'?>",
  "<form>",
  "</form>",
  "<table><tr><td>",
  "<li>",
  "<option>",
  "a < b ",
];

function ldPiece(random, n) {
  const forms = [
    LD(posting(n)),
    `<SCRIPT TYPE="Application/LD+JSON">${posting(n)}</SCRIPT >`,
    `<script type='application/ld+json' data-x="a>b">${posting(n)}</script>`,
    `<script   id=a   type = " application/ld+json ">${posting(n)}</script\n>`,
    `<script type=application/ld+json/>${posting(n)}</script>`,
    `<script type="application/ld+json"/>${posting(n)}</script>`,
    `<svg><script type="application/ld+json"><![CDATA[${posting(n)}]]></script></svg>`,
    `<svg><script type="application/ld+json">${posting(n)}</script></svg>`,
    `<math><script type="application/ld+json">${posting(n)}</script></math>`,
    `<noscript>${LD(posting(n))}</noscript>`,
    `<template>${LD(posting(n))}</template>`,
    LD(`[${posting(n)},${posting(n + 1000)}]`),
    LD("{ not json"),
    LD(""),
    `<!-- ${LD(posting(n))} -->`,
    `<![CDATA[${LD(posting(n))}]]>`,
  ];
  return forms[Math.floor(random() * forms.length)];
}

function randomHtml(seed) {
  const random = seededRandom(seed);
  const count = 5 + Math.floor(random() * 70);
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    if (random() < 0.2) parts.push(ldPiece(random, i));
    else parts.push(PIECES[Math.floor(random() * PIECES.length)]);
  }
  return parts.join(random() < 0.5 ? "" : "\n");
}

test("seeded random documents match the parent", () => {
  let withPostings = 0;
  for (let seed = 1; seed <= 1500; seed += 1) {
    const html = randomHtml(seed);
    assertSame(html, `seed ${seed}`);
    if (extractStructuredJobPostings(html).length > 0) withPostings += 1;
  }
  assert.ok(withPostings > 400, `only ${withPostings} seeds produced postings`);
});

// Deterministic work bounds: step counts, never wall-clock time.

const NEST_UNITS = ["<div>", "<span>", "<b><i>", "<p><div>", "<svg><g>", "<a>"];

test("deeply nested markup costs work linear in its size", () => {
  for (const unit of NEST_UNITS) {
    for (const closers of ["", "</x>", "</b>", "</nope></zzz>"]) {
      const n = Math.floor(900_000 / (unit.length + closers.length));
      const html = `<title>T</title>${(unit + closers).repeat(n)}<h1>late</h1>`;
      for (const [label, run] of [
        ["identity", (probe) => extractJobPageIdentity(html, probe)],
        ["json-ld", (probe) => extractStructuredJobPostings(html, probe)],
        ["plain text", (probe) => htmlToPlainText(html, { probe })],
      ]) {
        const probe = { steps: 0 };
        run(probe);
        // Each tag is one open, one text or close event, and at most one pop.
        assert.ok(
          probe.steps <= 4 * html.length,
          `${JSON.stringify(unit + closers)} ${label} took ${probe.steps} steps for ${html.length} chars`
        );
      }
    }
  }
});

test("page identity keeps reading after a too-deep subtree", () => {
  const closed = `<title>First</title><div>${"<div>".repeat(100_000)}${"</div>".repeat(100_001)}<h1>Sibling</h1>`;
  assert.deepEqual(extractJobPageIdentity(closed), {
    pageTitle: "First",
    headings: ["Sibling"],
  });
  const open = `${"<div>".repeat(200_000)}<h1>Late</h1><h1>Later</h1>`;
  assert.deepEqual(extractJobPageIdentity(open), { pageTitle: "", headings: ["Late", "Later"] });
  const stray = `<title>T</title>${"<b>".repeat(50_000)}${"</x>".repeat(50_000)}<h1>After</h1>`;
  assert.deepEqual(extractJobPageIdentity(stray), { pageTitle: "T", headings: ["After"] });
});

test("JSON-LD scripts after a deep nest are still found", () => {
  const html = `${"<div>".repeat(200_000)}${LD(posting(7))}`;
  const postings = extractStructuredJobPostings(html);
  assert.equal(postings.length, 1);
  assert.equal(postings[0].title, "Engineer 7 &amp; Co");
});

test("deep JSON arrays and @graph chains no longer throw", () => {
  const depth = 150_000;
  const job = { "@type": "JobPosting", title: "Deep", url: "https://deep.test/1" };
  const arrays = `${"[".repeat(depth)}${JSON.stringify(job)}${"]".repeat(depth)}`;
  const graph = `${'{"@graph":['.repeat(depth)}${JSON.stringify(job)}${"]}".repeat(depth)}`;
  for (const body of [arrays, graph]) {
    const html = LD(body);
    assert.throws(() => parentPostings(html), RangeError);
    const probe = { steps: 0 };
    const postings = extractStructuredJobPostings(html, probe);
    assert.equal(postings.length, 1);
    assert.equal(postings[0].title, "Deep");
    assert.ok(probe.steps <= 4 * html.length);
  }
});

test("a near-1 MiB description of nested markup parses in linear steps", () => {
  const limit = 1024 * 1024 - 4096;
  for (const unit of ["<div>", "<div><p>", "<ul><li>", "<b>"]) {
    for (const closers of ["", "</x>"]) {
      const n = Math.floor(limit / (unit.length + closers.length));
      const description = `${(unit + closers).repeat(n)}Real text</div>`;
      const html = LD(
        JSON.stringify({
          "@type": "JobPosting",
          title: "Big",
          description,
          url: "https://big.test/1",
        })
      );
      const probe = { steps: 0 };
      const postings = extractStructuredJobPostings(html, probe);
      assert.equal(postings.length, 1);
      assert.match(postings[0].description, /Real text/);
      assert.ok(
        probe.steps <= 4 * html.length,
        `${JSON.stringify(unit + closers)} took ${probe.steps} steps for ${html.length} chars`
      );
    }
  }
});
