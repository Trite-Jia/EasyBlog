import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { articleDates } from "../my-blog/scripts/dates.mjs";
const engine = fileURLToPath(new URL("engine.mjs", import.meta.url));
test("isolated notebook: import, identity, order, assets, Git guards", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "easyblog-qa-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const cwd = path.join(tmp, "test");
  fs.mkdirSync(cwd);
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  function send(op, args = {}, fail = false) {
    const r = spawnSync(process.execPath, [engine], {
      cwd,
      input: JSON.stringify({ op, ...args }),
      encoding: "utf8",
    });
    const result = JSON.parse(r.stdout);
    assert.equal(!!result.error, fail, JSON.stringify(result.error));
    return result;
  }
  const put = (f, v) => {
    const target = path.join(cwd, f);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, v);
  };
  git("init", "-qb", "main");
  git("config", "user.email", "example@example.invalid");
  git("config", "user.name", "Example");
  put("my-blog/dummy", "");
  put("posts/工具/Docker/a.md", "![x](assets/sample.png)");
  put("posts/工具/Docker/b.md", '<img src="assets/sample.png">');
  put("posts/工具/Docker/assets/sample.png", "1");
  put("posts/工具/Docker/assets/other.png", "1");
  put(
    "note-metadata.json",
    JSON.stringify({
      "posts/工具/Docker/a.md": "one",
      "posts/工具/Docker/b.md": "two",
    }),
  );
  git("add", "-A");
  git("commit", "-qm", "start");
  const first = git("rev-parse", "HEAD");
  git("update-ref", "refs/remotes/origin/main", first);
  let s = send("scan");
  assert.equal(s.state.publish, true);
  assert.equal(s.state.commit, false);
  send("type", { key: "工具/Docker/a", value: "专题" });
  assert.equal(send("scan").items.find((x) => x.name === "a").type, "专题");
  send("type", { key: "工具/Docker/a", value: "自动" });
  assert.equal(send("scan").items.find((x) => x.name === "a").type, "文章");
  assert.equal(s.assets.find((x) => x.count === 2).duplicate, true);
  send("clean", { files: ["工具/Docker/assets/sample.png"] }, true);
  assert.equal(s.items.find((x) => x.key === "工具/Docker").type, "专题");
  send("type", { key: "工具", value: "专题" });
  assert.equal(
    send("scan").items.find((x) => x.key === "工具/Docker").type,
    "章节",
  );
  send("type", { key: "工具/Docker", value: "专题" });
  send("sort", { key: "工具/Docker/b", target: "工具/Docker/a" });
  send("move", {
    key: "工具/Docker/a",
    parent: "工具/Docker",
    name: "renamed",
  });
  assert.equal(send("scan").items.find((x) => x.name === "renamed").id, "one");
  assert.equal(send("scan").state.commit, true);
  assert.equal(send("scan").state.publish, false);
  git("add", "-A");
  git("commit", "-qm", "rename");
  const get = () => articleDates(path.join(cwd, "my-blog"));
  const d = get()["posts/工具/Docker/renamed.md"];
  assert.equal(d.publishedId, first);
  assert.equal(d.modifiedId, first);
  const src = path.join(tmp, "update.md");
  fs.writeFileSync(src, "new ![x](assets/lost.png)");
  const replaced = send("import", { files: [src], replace: true, key: "工具/Docker/renamed" });
  assert.equal(replaced.movedTo, "工具/Docker/update");
  s = send("scan");
  assert.equal(s.assets.filter((x) => x.missing).length, 1);
  assert.equal(s.items.find((x) => x.name === "update").id, "one");
  assert.equal(s.items[0].name, "b");
  git("add", "-A");
  git("commit", "-qm", "replace");
  const d2 = get()["posts/工具/Docker/update.md"];
  assert.equal(d2.publishedId, first);
  assert.notEqual(d2.modifiedId, first);
  send("create", { key: "", name: "test" });
  assert.equal(send("scan").state.flags["posts/test.md"], "新增");
  send("move", { key: "工具", parent: "工具/Docker", name: "child" }, true);
  git("checkout", "-q", "--detach");
  assert.equal(send("scan").state.commit, false);
  assert.equal(send("scan").state.publish, false);
  git("checkout", "-q", "main");
  git("add", "posts/test.md", "note-metadata.json");
  assert.equal(send("scan").state.commit, false);
  git("commit", "-qm", "test");
  const latest = git("rev-parse", "HEAD");
  git("update-ref", "refs/remotes/origin/main", latest);
  git("switch", "-q", "-C", "main", first);
  assert.equal(send("scan").state.publish, false);
  assert.match(send("scan").state.info, /落后/);
  const moved = send("move", {key:"工具/Docker", parent:"", name:"Docker新目录"});
  assert.equal(moved.movedTo, "Docker新目录");
  assert.ok(send("scan").items.some(x=>x.key==="Docker新目录/a"));
});
