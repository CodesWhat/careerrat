#!/usr/bin/env node
// Runs only the tests affected by what changed. Used by the lefthook pre-push `tests`
// job; CI's required `tests` check (`npm test`) still runs the full suite.
//
// Changed files: `git diff <base>...HEAD` plus staged, unstaged and untracked files.
// <base> is the merge-base with the branch's upstream, else origin/dev/v0.23, else
// origin/main. `--base <ref>` overrides it. (Lefthook's pre-push stdin refs are not
// read; the merge-base gives the same range without parsing them.)
//
// Affected tests:
//   1. a changed tests/**/*.test.mjs file selects itself;
//   2. every test that transitively imports a changed file, using a static graph of
//      relative import/export-from/import()/require() specifiers over src, scripts,
//      bin and tests (.mjs/.js/.cjs; directory imports resolve to index files);
//   3. every test that names the changed file by repo-relative path, or by quoted
//      basename (so "templates/x.md", "x.md" and path.join(..., "x.md") all hit).
//      Rule 3 is what covers config/*.json, templates/**, skills/** and fixtures.
//      Limits: a test that only reads a whole directory, or builds a path from
//      pieces, is not matched. CI catches those.
//
// Flags: --base <ref>, --explain (say why each test was picked), --list (print the
// selection and exit without running), --all (run `npm test`).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join, posix } from "node:path";

const JS_EXT = [".mjs", ".js", ".cjs"];
const ROOTS = ["src/", "scripts/", "bin/", "tests/"];
const TEST_RE = /^tests\/.+\.test\.mjs$/;
const SPECIFIER_RE =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)(["'])(\.{1,2}(?:\/[^"'\n]*)?)\1/g;

function git(cwd, args, { allowFail = false } = {}) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch (error) {
    if (allowFail) return "";
    throw error;
  }
}

function parseArgs(argv) {
  const opts = { base: "", explain: false, list: false, all: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base") {
      opts.base = argv[i + 1] ?? "";
      i += 1;
    } else if (arg.startsWith("--base=")) opts.base = arg.slice(7);
    else if (arg === "--explain") opts.explain = true;
    else if (arg === "--list") opts.list = true;
    else if (arg === "--all") opts.all = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

function resolveBase(root, override) {
  if (override) return git(root, ["merge-base", override, "HEAD"], { allowFail: true }) || "";
  const upstream = git(root, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], {
    allowFail: true,
  });
  for (const ref of [upstream, "origin/dev/v0.23", "origin/main"]) {
    if (!ref) continue;
    const mergeBase = git(root, ["merge-base", ref, "HEAD"], { allowFail: true });
    if (mergeBase) return mergeBase;
  }
  return "";
}

function changedFiles(root, base) {
  const lines = new Set();
  const add = (out) => {
    for (const line of out.split("\n")) if (line) lines.add(line);
  };
  if (base) add(git(root, ["diff", "--name-only", `${base}...HEAD`]));
  add(git(root, ["diff", "--name-only", "HEAD"], { allowFail: true }));
  add(git(root, ["ls-files", "--others", "--exclude-standard"]));
  // A node_modules symlink (worktrees) shows up untracked and is never a test input.
  return [...lines].filter((file) => !/^node_modules(\/|$)/.test(file)).sort();
}

function resolveSpecifier(fromFile, specifier, known) {
  const target = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
  const candidates = [
    target,
    ...JS_EXT.map((ext) => `${target}${ext}`),
    `${target}.json`,
    ...JS_EXT.map((ext) => `${target}/index${ext}`),
  ];
  // An unresolved specifier keeps its normalized path so a deleted file still matches.
  return candidates.find((candidate) => known.has(candidate)) ?? target;
}

function buildGraph(root) {
  const tracked = git(root, ["ls-files", "-co", "--exclude-standard"]).split("\n").filter(Boolean);
  const present = tracked.filter((file) => existsSync(join(root, file)));
  const known = new Set(present);
  const sources = present.filter(
    (file) => ROOTS.some((r) => file.startsWith(r)) && JS_EXT.includes(extname(file))
  );
  const contents = new Map();
  const importers = new Map();
  for (const file of sources) {
    const text = readFileSync(join(root, file), "utf8");
    contents.set(file, text);
    for (const match of text.matchAll(SPECIFIER_RE)) {
      const dep = resolveSpecifier(file, match[2], known);
      if (!importers.has(dep)) importers.set(dep, new Set());
      importers.get(dep).add(file);
    }
  }
  const tests = sources.filter((file) => TEST_RE.test(file));
  return { importers, contents, tests, known };
}

function mentions(text, file) {
  if (text.includes(file)) return true;
  const name = basename(file);
  return new RegExp(`["'\`/]${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'\`]`).test(text);
}

function selectTests(root, changed) {
  const { importers, contents, tests, known } = buildGraph(root);
  const reasons = new Map();
  const note = (test, reason) => {
    if (!reasons.has(test)) reasons.set(test, reason);
  };

  for (const file of changed) {
    if (TEST_RE.test(file) && known.has(file)) note(file, "changed itself");
  }

  for (const file of changed) {
    // Transitive importers, breadth first, remembering the chain for --explain.
    const parent = new Map([[file, null]]);
    const queue = [file];
    while (queue.length) {
      const current = queue.shift();
      for (const importer of importers.get(current) ?? []) {
        if (parent.has(importer)) continue;
        parent.set(importer, current);
        queue.push(importer);
        if (TEST_RE.test(importer)) {
          const chain = [importer];
          for (let at = parent.get(importer); at; at = parent.get(at)) chain.push(at);
          note(
            importer,
            `imports ${file}${chain.length > 2 ? ` (via ${chain.join(" -> ")})` : ""}`
          );
        }
      }
    }
    for (const test of tests) {
      if (test !== file && mentions(contents.get(test), file)) {
        note(test, `names ${file}`);
      }
    }
  }
  return reasons;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.all) {
    const result = spawnSync("npm", ["test"], { stdio: "inherit" });
    process.exit(result.status ?? 1);
  }
  const root = git(process.cwd(), ["rev-parse", "--show-toplevel"]);
  const base = resolveBase(root, opts.base);
  if (!base) {
    console.error("test-changed: no base ref found; using working-tree changes only");
  }
  const changed = changedFiles(root, base);
  const reasons = selectTests(root, changed);
  const files = [...reasons.keys()].sort();

  if (opts.explain) {
    console.error(
      `test-changed: ${changed.length} changed file(s), ${files.length} test(s) selected`
    );
  }
  if (files.length === 0) {
    console.log("no affected tests; CI runs the full suite");
    process.exit(0);
  }
  if (opts.list || opts.explain) {
    for (const file of files) console.log(opts.explain ? `${file}  [${reasons.get(file)}]` : file);
  }
  if (opts.list) process.exit(0);

  const result = spawnSync(
    process.execPath,
    ["--test", "--test-concurrency=2", "--import", "./tests/helpers/isolate-home.mjs", ...files],
    { cwd: root, stdio: "inherit" }
  );
  process.exit(result.status ?? 1);
}

main();
