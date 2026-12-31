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
    assert.ok(r.stdout, JSON.stringify({ op, r }));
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
  put(".gitignore", ".easyblog/\n");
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
  const scan = () => send("scan");
  const revert = (count) => {
    const { undo } = scan();
    assert.equal(undo.count, count);
    send("undo", { id: undo.id });
    assert.equal(scan().undo.count, count - 1);
  };
  // A user's pending change must be left intact after undoing our operations.
  put("note-order.txt", "工具/Docker/a\n工具/Docker/b\n");
  const original = fs.readFileSync(path.join(cwd, "note-order.txt"), "utf8");
  send("type", { key: "工具", value: "专题" });
  send("sort", { key: "工具/Docker/b", target: "工具/Docker/a" });
  send("move", { key: "工具/Docker", parent: "", name: "Moved" });
  const incoming = path.join(tmp, "incoming.md");
  fs.writeFileSync(incoming, "replacement");
  send("import", { key: "Moved/a", replace: true, files: [incoming] });
  put("posts/Moved/incoming.md", "external edit");
  assert.match(send("undo", { id: scan().undo.id }, true).error, /外部修改/);
  assert.equal(
    fs.readFileSync(path.join(cwd, "posts/Moved/incoming.md"), "utf8"),
    "external edit",
  );
  put("posts/Moved/incoming.md", "replacement");
  revert(4);
  assert.equal(scan().items.find((x) => x.key === "Moved/a").id, "one");
  revert(3);
  revert(2);
  revert(1);
  assert.equal(
    fs.readFileSync(path.join(cwd, "note-order.txt"), "utf8"),
    original,
  );
  assert.equal(git("status", "--porcelain"), "?? note-order.txt");
  fs.unlinkSync(path.join(cwd, "note-order.txt"));
  send("create", { key: "", name: "empty", folder: true });
  revert(1);
  const batch = path.join(tmp, "batch");
  fs.mkdirSync(batch);
  fs.writeFileSync(path.join(batch, "first.md"), "first");
  fs.writeFileSync(path.join(batch, "second.md"), "second");
  const request = { key: "", files: [batch] };
  const analysis = send("import", request);
  assert.equal(scan().undo.count, 0);
  send("import", { ...request, token: analysis.token });
  revert(1);
  assert.equal(git("status", "--porcelain"), "");
  let s = scan();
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
  assert.equal(scan().undo.count, 0);
  const get = () => articleDates(path.join(cwd, "my-blog"));
  const d = get()["posts/工具/Docker/renamed.md"];
  assert.equal(d.publishedId, first);
  assert.equal(d.modifiedId, first);
  const src = path.join(tmp, "update.md");
  fs.writeFileSync(src, "new ![x](assets/lost.png)");
  const replaced = send("import", {
    files: [src],
    replace: true,
    key: "工具/Docker/renamed",
  });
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
  const moved = send("move", {
    key: "工具/Docker",
    parent: "",
    name: "Docker新目录",
  });
  assert.equal(moved.movedTo, "Docker新目录");
  assert.ok(send("scan").items.some((x) => x.key === "Docker新目录/a"));
});

test(
  "管理器提交说明和仅推送重试",
  { skip: process.platform !== "win32" },
  (t) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "easyblog-message-"));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const cwd = path.join(tmp, "work");
    const remote = path.join(tmp, "remote.git");
    const git = (...args) =>
      execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
    const put = (name, body) => {
      const file = path.join(cwd, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };
    put(".gitignore", ".easyblog/\n");
    put("posts/测试.md", "初稿");
    // Only Git is under test. Stand in for the Windows build tools in the fixture.
    for (const name of ["astro", "pagefind"])
      put("my-blog/node_modules/.bin/" + name + ".cmd", "@exit /b 0\r\n");
    for (const name of ["verify", "legacy-links"])
      put("my-blog/scripts/" + name + ".mjs", "");
    git("init", "-qb", "main");
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Test");
    git("add", "-A");
    git("commit", "-qm", "initial");
    git("init", "--bare", "-q", "-b", "main", remote);
    git("remote", "add", "origin", remote);
    git("push", "-q", "origin", "main");
    const commit = (message) =>
      JSON.parse(
        spawnSync(process.execPath, [engine], {
          cwd,
          encoding: "utf8",
          input: JSON.stringify({
            op: "commit",
            head: git("rev-parse", "HEAD"),
            message,
          }),
        }).stdout,
      );
    put("posts/测试.md", "修改");
    assert.match(commit(" \r\n ").error, /不能为空/);
    assert.match(commit(null).error, /状态已变化/);
    const message = '补充 "示例" & 命令\n\n说明第二段的用法';
    assert.ok(commit(message.replaceAll("\n", "\r\n")).sha);
    assert.equal(git("--git-dir", remote, "log", "-1", "--format=%B"), message);
    git("commit", "--allow-empty", "-qm", "pending");
    const head = git("rev-parse", "HEAD");
    assert.equal(commit(null).sha, head);
    assert.equal(git("--git-dir", remote, "rev-parse", "HEAD"), head);
  },
);
