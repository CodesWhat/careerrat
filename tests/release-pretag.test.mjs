import assert from "node:assert/strict";
import test from "node:test";

import { distTagForVersion } from "../scripts/lib/release-dist-tag.mjs";

test("prerelease versions publish to the rc dist-tag", () => {
  assert.equal(distTagForVersion("0.26.2-rc.1"), "rc");
  assert.equal(distTagForVersion("1.0.0-beta.3"), "rc");
});

test("stable versions publish to the latest dist-tag", () => {
  assert.equal(distTagForVersion("0.26.2"), "latest");
  assert.equal(distTagForVersion("1.0.0"), "latest");
});
