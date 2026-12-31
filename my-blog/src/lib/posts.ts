import fs from "node:fs";
import path from "node:path";
import { articleDates } from "../../scripts/dates.mjs";
import matter from "gray-matter";
import { profile, url } from "../config";

import { kind, parseTypes } from "../../../manager/structure.mjs";
const types = parseTypes(
  fs.existsSync("../note-structure.txt")
    ? fs.readFileSync("../note-structure.txt", "utf8")
    : "",
);
const mdx = import.meta.glob("../writing/**/*.mdx");
type Dates = { published: number; modified: number };
let times: Record<string, Dates> = {};
try {
  times =
    process.env.GITHUB_ACTIONS && fs.existsSync(".push-times.json")
      ? JSON.parse(fs.readFileSync(".push-times.json", "utf8"))
      : articleDates(process.cwd());
} catch {
  console.warn("无 Git 历史，使用文件修改时间");
}
export function localTime(ms: number) {
  return new Date(ms + 28800000).toISOString().slice(0, 16).replace("T", " ");
}

function files(dir: string): string[] {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const file = dir + "/" + d.name;
        if (d.name.startsWith(".") || d.name === "assets" || d.isSymbolicLink())
          return [];
        return d.isDirectory()
          ? files(file)
          : /\.mdx?$/i.test(file)
            ? [file]
            : [];
      })
    : [];
}
const postUrl = (id: string) =>
  url("post/" + id.split("/").map(encodeURIComponent).join("/") + "/");
function read(file: string) {
  const legacy = file.startsWith("../posts/");
  const rel = file
    .replace(/^(?:\.\.\/posts|src\/writing)\//, "")
    .replace(/\.mdx?$/i, "");
  const raw = fs.readFileSync(file, "utf8");
  const { data, content } = /^---\r?\n[\w-]+: [\s\S]*?\n---(?:\r?\n|$)/.test(
    raw,
  )
    ? matter(raw)
    : { data: {} as Record<string, unknown>, content: raw };
  const title = String(data.title || path.basename(rel));
  const source = content
    .trim()
    .replace(/^# (.+?)(?:\r?\n|$)/, (line, t) =>
      t.trim() === title ? "" : line,
    )
    .replace(/^[\s\u200b]+$/, "");
  const plain = source
    .replace(/\x60{3}[^]*?\x60{3}|!\[[^\]]*\]\([^)]*\)|<[^>]+>/g, " ")
    .replace(/[#*>\x60|\u200b]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const category = String(
    data.category || (rel.includes("/") ? rel.split("/")[0] : "编程"),
  );
  const id = (legacy ? "notes/" : "") + rel;
  const gitPath = legacy ? file.slice(3) : "my-blog/" + file;
  const stamp = times[gitPath]?.modified ?? fs.statSync(file).mtimeMs;
  const published = times[gitPath]?.published ?? stamp;
  const date = localTime(stamp).slice(0, 10);
  return {
    file,
    id,
    title,
    source,
    category,
    rel,
    legacy,
    published,
    stamp,
    date,
    href: postUrl(id),
    summary:
      String(
        data.summary || plain.slice(0, 84) + (plain.length > 84 ? "…" : ""),
      ) || title,
    minutes: Math.max(1, Math.ceil(source.length / 440)),
    component: legacy ? undefined : mdx["../writing/" + rel + ".mdx"],
  };
}
const originals = files("src/writing")
  .concat(files("../posts"))
  .map(read)
  .sort(
    (a, b) =>
      b.stamp - a.stamp || a.id.localeCompare(b.id, "zh-CN", { numeric: true }),
  );

type Entry = ReturnType<typeof read>;
type Crumb = { id: string; title: string; href: string };
export type Post = Entry & {
  kind: string;
  virtual: boolean;
  parents: Crumb[];
  trail: string;
  topicIds: string[];
  children: Post[];
  updated: number;
  count: number;
};
const library = new Map<string, Post>();
function add(entry: Entry, virtual = false) {
  if (library.has(entry.id)) throw Error("文章路径重复：" + entry.id);
  library.set(entry.id, {
    ...entry,
    kind: kind(entry.rel, entry.legacy ? types : new Map()),
    virtual,
    parents: [],
    trail: "",
    topicIds: [],
    children: [],
    updated: entry.stamp,
    count: virtual ? 0 : 1,
  });
}
for (const entry of originals) add(entry);
// 先补齐没有同名 Markdown 的目录。虚拟页不参与文章计数、RSS 或归档。
for (const entry of originals) {
  const parts = entry.rel.split("/");
  for (let i = 1; i < parts.length; i++) {
    const rel = parts.slice(0, i).join("/");
    const id = (entry.legacy ? "notes/" : "") + rel;
    if (!library.has(id))
      add(
        {
          id,
          rel,
          legacy: entry.legacy,
          href: postUrl(id),
          title: parts[i - 1],
          category: parts[0],
          source: "",
          file: "",
          component: undefined,
          minutes: 0,
          summary: "",
          stamp: 0,
          published: 0,
          date: "",
        },
        true,
      );
  }
}
export const pages = [...library.values()];
export const posts = pages.filter((p) => !p.virtual);
for (const p of pages) {
  const parts = p.rel.split("/");
  const prefix = p.legacy ? "notes/" : "";
  for (let i = 1; i < parts.length; i++) {
    const parent = library.get(prefix + parts.slice(0, i).join("/"))!;
    p.parents.push({ id: parent.id, title: parent.title, href: parent.href });
    if (i === parts.length - 1) parent.children.push(p);
    if (!p.virtual) {
      parent.updated = Math.max(parent.updated, p.stamp);
      parent.count++;
    }
  }
  p.trail =
    p.parents.map((x) => x.title).join(" › ") ||
    (p.virtual ? "分类" : p.category);
}
for (const p of pages)
  if (!p.children.length && !(p.legacy && types.has(p.rel))) p.kind = "文章";
// 专题有自己的完整路径，嵌套专题同时属于上层专题。
export const topics = pages
  .filter((p) => p.kind === "专题")
  .sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id, "zh-CN"));
const ids = new Set(topics.map((p) => p.id));
for (const p of pages) {
  if (p.legacy) {
    const lineage = [...p.parents.map((a) => library.get(a.id)!), p];
    p.category =
      lineage.filter((x) => x.kind === "分类").at(-1)?.title ||
      (p.rel.includes("/") || p.kind !== "文章" ? "独立专题" : p.category);
    if (!p.parents.length) p.trail = p.kind !== "文章" ? p.kind : p.category;
  }
  p.topicIds = [...p.parents.map((x) => x.id), p.id].filter((id) =>
    ids.has(id),
  );
  if (p.children.length && !p.source.trim()) {
    p.summary = p.children.map((child) => child.title).join(" · ");
    p.minutes = 0;
  }
}
export const featured = profile.featured
  .map((id) => library.get(id))
  .filter(Boolean) as Post[];
export const publicInfo = ({
  title,
  href,
  summary,
  category,
  trail,
  date,
  minutes,
}: Post) => ({ title, href, summary, category, trail, date, minutes });
