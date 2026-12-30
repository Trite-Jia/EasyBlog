// Run after indexing so old bookmarks never create duplicate search results.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const base = "/EasyBlog/";
const home = fs.readFileSync("dist/index.html", "utf8");
assert.ok(home.includes('href="/EasyBlog/articles/"'));
assert.ok(!home.includes("/EasyBlog/my-blog/"));

function alias(file, target) {
  const output = path.join("dist", file);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${target}">
<title>技术手记</title><a href="${target}">打开新地址</a></html>`, { flag: "wx" });
}

for (const name of fs.readdirSync("dist", { recursive: true })) {
  const file = name.split(path.sep).join("/");
  if (!/(^|\/)index\.html$/.test(file)) continue;
  const route = file.slice(0, -"index.html".length);
  const target = base + route.split("/").map(encodeURIComponent).join("/");
  alias("my-blog/" + file, target);
  if (route.startsWith("post/notes/")) {
    alias("posts/" + route.slice("post/notes/".length, -1) + ".html", target);
  }
}
