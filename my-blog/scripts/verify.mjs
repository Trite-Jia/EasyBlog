import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
const base = (process.env.BASE_PATH || "").replace(/\/$/, "") + "/";
const read = (file) => fs.readFileSync("dist/" + file, "utf8");
for (const file of [
  "index.html",
  "archive/index.html",
  "articles/index.html",
  "404.html",
  "rss.xml",
  "sitemap.xml",
  "robots.txt",
  "pagefind/pagefind.js",
  "vendor/mermaid.min.js",
])
  assert.ok(read(file).length, file);
let count = 0;
for (const file of fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => f.endsWith(".html"))) {
  const html = read(file);
  if (html.includes("data-pagefind-body")) {
    count++;
    const study = html.split('class="study"')[1]?.split("</section>")[0] || "";
    for (const [, href, anchor] of study.matchAll(/href="([^"#]+)#([^"]+)"/g)) {
      const target = decodeURIComponent(href.slice(base.length)).replaceAll("&amp;", "&");
      assert.ok(read(target + "index.html").includes('id="' + decodeURIComponent(anchor) + '"'), file + " → " + href + "#" + anchor);
    }
    const tree = html.split('class="reading-tree"')[1]?.split("<article")[0];
    assert.ok(tree, file + " missing reading tree");
    const entries = [...tree.matchAll(/<a href="([^"]+)"([^>]*)>/g)];
    const current = entries.filter((entry) => entry[2].includes('aria-current="page"'));
    assert.equal(current.length, 1, file + " missing selection");
    assert.equal(decodeURIComponent(current[0][1]), base + file.replaceAll("\\", "/").slice(0, -10));
    const i = entries.indexOf(current[0]);
    const adjacent = html.split('class="adjacent"')[1].split("</div>")[0];
    assert.deepEqual(
      [...adjacent.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
      [entries[i - 1]?.[1], entries[i + 1]?.[1]].filter(Boolean),
      file + " reading order mismatch",
    );
  }
  for (const [, link] of html.matchAll(/\s(?:href|src)="(\/[^"]*)"/g)) {
    if (link.startsWith("//")) continue;
    const raw = decodeURIComponent(link.split(/[?#]/)[0]).replaceAll(
      "&amp;",
      "&",
    );
    const target = path.join(
      "dist",
      raw.slice(base.length),
      raw.endsWith("/") ? "index.html" : "",
    );
    assert.ok(
      raw.startsWith(base) && fs.existsSync(target),
      file + " → " + link,
    );
  }
}
assert.equal(count, (read("sitemap.xml").match(/<loc>/g) || []).length - 3);
console.log(
  "Verified " +
    count +
    " reading pages, assets, internal links and feeds under " +
    base,
);
