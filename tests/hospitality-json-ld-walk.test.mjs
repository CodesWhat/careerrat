import assert from "node:assert/strict";
import test from "node:test";

import { jobPostingNodes } from "../src/core/providers/hospitality-public.mjs";
import { detailHtmlByProvider } from "./fixtures/hospitality-public.mjs";

// The recursive walk this branch replaced, copied verbatim as the reference.
function oldJobPostingNodes(value, output = []) {
  if (Array.isArray(value)) {
    for (const child of value) oldJobPostingNodes(child, output);
    return output;
  }
  if (!value || typeof value !== "object") return output;
  const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
  if (types.some((type) => String(type || "").toLowerCase() === "jobposting")) {
    output.push(value);
  }
  if (value["@graph"]) oldJobPostingNodes(value["@graph"], output);
  return output;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function randomNode(random, depth) {
  const roll = random();
  if (depth <= 0 || roll < 0.2) {
    return [{ "@type": "JobPosting", id: Math.floor(random() * 1000) }, "text", 4, null][
      Math.floor(random() * 4)
    ];
  }
  if (roll < 0.45) {
    return Array.from({ length: Math.floor(random() * 4) }, () => randomNode(random, depth - 1));
  }
  const node = {};
  const typeRoll = random();
  if (typeRoll < 0.3) node["@type"] = "JobPosting";
  else if (typeRoll < 0.45) node["@type"] = ["Thing", "jobposting"];
  else if (typeRoll < 0.6) node["@type"] = "Organization";
  else if (typeRoll < 0.7) node["@type"] = [["JobPosting"]];
  if (random() < 0.5) node["@graph"] = randomNode(random, depth - 1);
  if (random() < 0.3) node.other = randomNode(random, depth - 1);
  return node;
}

function fixtureDocuments() {
  const documents = [];
  for (const html of Object.values(detailHtmlByProvider)) {
    for (const match of html.matchAll(
      /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi
    )) {
      documents.push(JSON.parse(match[1].trim()));
    }
  }
  return documents;
}

test("the iterative walk matches the recursive one on the provider fixtures", () => {
  const documents = fixtureDocuments();
  assert.ok(documents.length > 0);
  for (const document of documents) {
    const expected = oldJobPostingNodes(document);
    assert.ok(expected.length > 0);
    assert.deepEqual(jobPostingNodes(document), expected);
    // Same node objects, not copies.
    const actual = jobPostingNodes(document);
    for (let i = 0; i < actual.length; i += 1) assert.equal(actual[i], expected[i]);
  }
});

test("the iterative walk matches the recursive one on random nesting", () => {
  const random = seededRandom(138);
  for (let i = 0; i < 500; i += 1) {
    const document = randomNode(random, 6);
    const expected = oldJobPostingNodes(document);
    const actual = jobPostingNodes(document);
    assert.equal(actual.length, expected.length);
    for (let index = 0; index < actual.length; index += 1) {
      assert.equal(actual[index], expected[index]);
    }
  }
});

test("a node whose @type throws is skipped without stopping the walk", () => {
  const throwing = {
    get "@type"() {
      throw new Error("unreadable");
    },
    "@graph": [{ "@type": "JobPosting", title: "In graph" }],
  };
  const hostile = {
    "@type": [
      {
        toString: () => {
          throw new Error("no text");
        },
      },
    ],
  };
  const before = { "@type": "JobPosting", title: "Before" };
  const after = { "@type": "JobPosting", title: "After" };
  const found = jobPostingNodes([before, throwing, hostile, after]);
  assert.deepEqual(
    found.map((node) => node.title),
    ["Before", "In graph", "After"]
  );
});

test("a node whose @type can't be coerced still has its @graph walked", () => {
  const valid = { "@type": "JobPosting", title: "Valid" };
  const root = JSON.parse(`{"@type":{"toString":null},"@graph":[${JSON.stringify(valid)}]}`);
  assert.deepEqual(jobPostingNodes(root), [root["@graph"][0]]);
});

test("a posting whose @type is deeply wrapped arrays is found", () => {
  const depth = 25000;
  const raw = `{"@type":${"[".repeat(depth)}"JobPosting"${"]".repeat(depth)},"title":"Deep type"}`;
  const found = jobPostingNodes(JSON.parse(raw));
  assert.deepEqual(
    found.map((node) => node.title),
    ["Deep type"]
  );
});

function deepWalkTest(name, build, expectedTitle) {
  test(name, () => {
    const stepsFor = (depth) => {
      const probe = { steps: 0 };
      const found = jobPostingNodes(build(depth), [], probe);
      assert.deepEqual(
        found.map((node) => node.title),
        [expectedTitle]
      );
      return probe.steps;
    };
    const small = stepsFor(25000);
    const large = stepsFor(100000);
    assert.ok(large >= 100000, `walk steps ${large} below the nesting depth`);
    assert.ok(large <= 2 * 100000 + 10, `walk steps ${large}`);
    assert.ok(large <= small * 4 * 1.1, `walk steps grew ${small} -> ${large}`);
  });
}

deepWalkTest(
  "a deep array chain does not overflow and does linear work",
  (depth) => {
    let nested = { "@type": "JobPosting", title: "Deep" };
    for (let i = 0; i < depth; i += 1) nested = [nested];
    return nested;
  },
  "Deep"
);

deepWalkTest(
  "a deep @graph chain does not overflow and does linear work",
  (depth) => {
    let graph = { "@type": "JobPosting", title: "Graph" };
    for (let i = 0; i < depth; i += 1) graph = { "@graph": graph };
    return graph;
  },
  "Graph"
);
