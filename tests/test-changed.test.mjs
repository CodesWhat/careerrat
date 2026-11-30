import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "test-changed.mjs");

// Under the pre-push hook git exports GIT_DIR and friends. Left in place they point a
// scratch-repo git call at the real checkout.
function cleanEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("GIT_")) delete env[key];
  return env;
}

describe("scripts/test-changed.mjs", () => {
  let repo;

  const git = (...args) =>
    execFileSync("git", args, { cwd: repo, env: cleanEnv(), stdio: "pipe" }).toString();
  const write = (rel, text) => {
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), text);
  };
  const commit = (message) => {
    git("add", "-A");
    git("commit", "-q", "-m", message);
  };
  const select = (...args) => {
    const result = spawnSync(process.execPath, [script, "--list", ...args], {
      cwd: repo,
      env: cleanEnv(),
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.split("\n").filter(Boolean);
  };

  before(() => {
    repo = mkdtempSync(join(tmpdir(), "test-changed-"));
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    git("config", "commit.gpgsign", "false");
    write("src/leaf.mjs", "export const leaf = 1;\n");
    write("src/lib/index.mjs", 'export { leaf } from "../leaf.mjs";\n');
    write("src/mid.mjs", 'import { leaf } from "./lib";\nexport const mid = leaf;\n');
    write("tests/chain.test.mjs", 'import { mid } from "../src/mid.mjs";\nexport default mid;\n');
    write(
      "tests/reads-fixture.test.mjs",
      'const p = "tests/fixtures/sample.json";\nexport default p;\n'
    );
    write("tests/unrelated.test.mjs", "export default 1;\n");
    write("tests/fixtures/sample.json", "{}\n");
    write("docs/notes.md", "hello\n");
    commit("init");
  });

  after(() => rmSync(repo, { recursive: true, force: true }));

  test("a src change selects its importing test transitively", () => {
    write("src/leaf.mjs", "export const leaf = 2;\n");
    assert.deepEqual(select(), ["tests/chain.test.mjs"]);
    git("checkout", "--", "src/leaf.mjs");
  });

  test("a test change selects itself", () => {
    write("tests/unrelated.test.mjs", "export default 2;\n");
    assert.deepEqual(select(), ["tests/unrelated.test.mjs"]);
    git("checkout", "--", "tests/unrelated.test.mjs");
  });

  test("a fixture path referenced by a test selects it", () => {
    write("tests/fixtures/sample.json", '{"a":1}\n');
    assert.deepEqual(select(), ["tests/reads-fixture.test.mjs"]);
    git("checkout", "--", "tests/fixtures/sample.json");
  });

  test("an unrelated docs change selects nothing", () => {
    write("docs/notes.md", "changed\n");
    const result = spawnSync(process.execPath, [script, "--list"], {
      cwd: repo,
      env: cleanEnv(),
      encoding: "utf8",
    });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /no affected tests; CI runs the full suite/);
    git("checkout", "--", "docs/notes.md");
  });

  test("--base compares against the given ref", () => {
    write("src/leaf.mjs", "export const leaf = 3;\n");
    commit("bump leaf");
    assert.deepEqual(select("--base", "HEAD~1"), ["tests/chain.test.mjs"]);
    assert.deepEqual(select("--base", "HEAD"), ["no affected tests; CI runs the full suite"]);
  });
});
