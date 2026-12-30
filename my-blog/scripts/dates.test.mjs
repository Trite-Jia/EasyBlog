import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { articleDates } from "./dates.mjs";

test("same-path updates, committed deletions and push boundaries", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "blog-history-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cwd = path.join(root, "my-blog");
  fs.mkdirSync(cwd);
  const key = "posts/工具/Docker.md";
  const file = path.join(root, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  function commit() {
    git("add", "-A");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "--allow-empty",
      "-qm",
      "fixture",
    );
    return git("rev-parse", "HEAD");
  }
  const start = commit();
  fs.writeFileSync(file, "first");
  const first = commit();
  const a = articleDates(cwd, {}, { before: start, stamp: 1000 });
  assert.equal(a[key].published, 1000);
  fs.writeFileSync(file, "second");
  const second = commit();
  const b = articleDates(cwd, a, { before: first, stamp: 2000 });
  assert.equal(b[key].published, 1000);
  assert.equal(b[key].modified, 2000);
  fs.writeFileSync(file, "second");
  const same = commit();
  assert.deepEqual(articleDates(cwd, b, { before: second, stamp: 3000 }), b);
  fs.unlinkSync(file);
  const removed = commit();
  const c = articleDates(cwd, b, { before: same, stamp: 4000 });
  assert.equal(c[key], undefined);
  fs.writeFileSync(file, "second");
  const added = commit();
  for (const [before, cache] of [
    [removed, c],
    [same, b],
  ]) {
    const d = articleDates(cwd, cache, { before, stamp: 5000 });
    assert.equal(d[key].published, 5000);
    assert.equal(d[key].modified, 5000);
    assert.equal(d[key].publishedId, added);
  }
  assert.equal(articleDates(cwd)[key].publishedId, added);
});
