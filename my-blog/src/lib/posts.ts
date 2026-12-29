import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import matter from "gray-matter";
import { profile, url } from "../config";

const mdx = import.meta.glob("../writing/**/*.mdx");
const times = new Map<string, number>();
const pushed: Record<string, number> =
  process.env.GITHUB_ACTIONS && fs.existsSync(".push-times.json")
    ? JSON.parse(fs.readFileSync(".push-times.json", "utf8"))
    : {};
try {
  const log = execFileSync(
    "git",
    [
      "-c",
      "core.quotePath=false",
      "log",
      "--no-renames",
      "--format=@%ct",
      "--name-only",
      "--relative=",
      "--",
      "src/writing",
      "../posts",
    ],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
  );
  let stamp = 0;
  for (const line of log.split(/\r?\n/)) {
    if (/^@\d+$/.test(line)) stamp = Number(line.slice(1)) * 1000;
    else if (line && !times.has(line)) times.set(line, stamp);
  }
} catch {
  console.warn("无 Git 历史，使用文件修改时间");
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
    .replace(/^# (.+)\r?\n/, (line, t) => (t.trim() === title ? "" : line));
  const plain = source
    .replace(/\x60{3}[^]*?\x60{3}|!\[[^\]]*\]\([^)]*\)|<[^>]+>/g, " ")
    .replace(/[#*>\x60|\u200b]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const category = String(
    data.category || (rel.includes("/") ? rel.split("/")[0] : "编程"),
  );
  const tags: string[] = Array.isArray(data.tags)
    ? data.tags.map(String)
    : [rel.split("/")[1] || title];
  const id = (legacy ? "notes/" : "") + rel;
  const gitPath = legacy ? file.slice(3) : "my-blog/" + file;
  const stamp =
    pushed[gitPath] ?? times.get(gitPath) ?? fs.statSync(file).mtimeMs;
  const date = new Date(stamp + 28800000).toISOString().slice(0, 10);
  return {
    file,
    id,
    title,
    source,
    category,
    tags,
    stamp,
    date,
    href: url("post/" + id.split("/").map(encodeURIComponent).join("/") + "/"),
    summary:
      String(
        data.summary || plain.slice(0, 84) + (plain.length > 84 ? "…" : ""),
      ) || title,
    minutes: Math.max(1, Math.ceil(source.length / 440)),
    component: mdx["../writing/" + rel + ".mdx"],
  };
}
export const posts = files("src/writing")
  .concat(files("../posts"))
  .map(read)
  .sort(
    (a, b) =>
      b.stamp - a.stamp || a.id.localeCompare(b.id, "zh-CN", { numeric: true }),
  );
if (new Set(posts.map((p) => p.id)).size !== posts.length)
  throw Error("文章路径重复");
export type Post = ReturnType<typeof read>;
export const featured = profile.featured
  .map((id) => posts.find((p) => p.id === id))
  .filter(Boolean) as Post[];
export const publicInfo = ({
  title,
  href,
  summary,
  category,
  tags,
  date,
  minutes,
}: Post) => ({ title, href, summary, category, tags, date, minutes });
