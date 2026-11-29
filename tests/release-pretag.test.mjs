import assert from "node:assert/strict";
import test from "node:test";

import { distTagForVersion } from "../scripts/lib/release-dist-tag.mjs";
import { publishedVersionDecision } from "../scripts/lib/release-published-check.mjs";

test("prerelease versions publish to the rc dist-tag", () => {
  assert.equal(distTagForVersion("0.26.2-rc.1"), "rc");
  assert.equal(distTagForVersion("1.0.0-beta.3"), "rc");
});

test("stable versions publish to the latest dist-tag", () => {
  assert.equal(distTagForVersion("0.26.2"), "latest");
  assert.equal(distTagForVersion("1.0.0"), "latest");
});

test("published-version check passes when the registry has no such version", () => {
  const notFound = {
    status: 1,
    stdout: '{"error":{"code":"E404"}}',
    stderr: "npm error code E404",
  };
  assert.equal(publishedVersionDecision(notFound, "careerrat", "0.26.2").ok, true);
  const empty = { status: 0, stdout: "\n", stderr: "" };
  assert.equal(publishedVersionDecision(empty, "careerrat", "0.26.2").ok, true);
});

test("published-version check fails when the version is already on the registry", () => {
  const found = { status: 0, stdout: '"0.26.1"\n', stderr: "" };
  const decision = publishedVersionDecision(found, "careerrat", "0.26.1");
  assert.equal(decision.ok, false);
  assert.equal(decision.reason, "careerrat@0.26.1 is already published; bump the version");
});

test("published-version check fails on network and spawn errors instead of passing", () => {
  const network = { status: 1, stdout: "", stderr: "npm error code ENOTFOUND\nnpm error network" };
  assert.equal(publishedVersionDecision(network, "careerrat", "0.26.2").ok, false);
  const spawnFailure = { status: null, error: new Error("spawn npm ENOENT") };
  assert.equal(publishedVersionDecision(spawnFailure, "careerrat", "0.26.2").ok, false);
  const silent = { status: 1, stdout: "", stderr: "" };
  assert.equal(publishedVersionDecision(silent, "careerrat", "0.26.2").ok, false);
});
