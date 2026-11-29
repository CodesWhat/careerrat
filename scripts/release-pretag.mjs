#!/usr/bin/env node
// Pre-tag gate: runs the checks publish.yml runs, so a tag is only cut once
// publishing would succeed. The private sentinel list is required here, not
// skipped, because v0.26.0 passed a skipping pre-tag run and then failed publish.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { npmCommand } from "./lib/npm-invocation.mjs";
import { distTagForVersion } from "./lib/release-dist-tag.mjs";
import { publishedVersionDecision } from "./lib/release-published-check.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const env = { ...process.env, CAREERRAT_PERSONAL_SENTINELS_REQUIRED: "1" };

const version = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
).version;
const distTag = distTagForVersion(version);

// npm steps go through npmCommand so the npm that launched this script (the
// corepack-pinned one under `corepack npm run release:pretag`) is the one used.
const publishDryRun = npmCommand(["publish", "--dry-run", "--ignore-scripts", "--tag", distTag]);
const publishedView = npmCommand(["view", `careerrat@${version}`, "version", "--json"]);
const packedSmoke = npmCommand(["run", "smoke:packed-install"]);

const steps = [
  [
    "release tests",
    process.execPath,
    [
      "--test",
      "tests/release-consistency.test.mjs",
      "tests/release-gating-ci.test.mjs",
      "tests/release-workflow-chain.test.mjs",
      "tests/release-safety.test.mjs",
    ],
  ],
  ["publish dry run", publishDryRun.file, publishDryRun.args],
  ["packed-install smoke", packedSmoke.file, packedSmoke.args],
];

// npm 12's dry run skips prereleases in its duplicate check, so ask the
// registry whether this exact version exists before any publish dry run.
console.log("\n==> release:pretag: version not yet published");
const published = publishedVersionDecision(
  spawnSync(publishedView.file, publishedView.args, { cwd: root, env, encoding: "utf8" }),
  "careerrat",
  version
);
if (!published.ok) {
  console.error(
    `\nrelease:pretag failed at: version not yet published. ${published.reason}. Do not tag.`
  );
  process.exit(1);
}

for (const [name, command, args] of steps) {
  console.log(`\n==> release:pretag: ${name}`);
  const result = spawnSync(command, args, { cwd: root, env, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`\nrelease:pretag failed at: ${name}. Do not tag.`);
    process.exit(result.status ?? 1);
  }
}
console.log("\nrelease:pretag passed. Safe to tag once the promotion head passes too.");
