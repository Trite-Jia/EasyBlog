import fs from "node:fs";
import { pages, type Post } from "./posts";

export type Branch = {
  key: string;
  name: string;
  post?: Post;
  children: Branch[];
};

const manifest = "../note-order.txt";
const order = new Map<string, number>();
if (fs.existsSync(manifest)) {
  for (const line of fs.readFileSync(manifest, "utf8").split(/\r?\n/)) {
    const key = line
      .trim()
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.md$/i, "");
    if (key && !key.startsWith("# ") && !order.has(key))
      order.set(key, order.size);
  }
}

function buildTree(notes: boolean) {
  const roots: Branch[] = [];
  const sequence: Post[] = [];
  for (const post of pages) {
    if (post.id.startsWith("notes/") !== notes) continue;
    const parts = (notes ? post.id.slice(6) : post.id).split("/");
    let level = roots;
    for (const [i, name] of parts.entries()) {
      let node = level.find((x) => x.name === name);
      if (!node) {
        const path = parts.slice(0, i + 1).join("/");
        node = { name, key: notes ? path : "writing:" + path, children: [] };
        level.push(node);
      }
      if (i === parts.length - 1) node.post = post;
      level = node.children;
    }
  }
  // 同一棵树同时决定视觉顺序和上下篇，目录页也能按顺序进入子文档。
  function visit(level: Branch[]) {
    level.sort(
      (a, b) =>
        (order.get(a.key) ?? Infinity) - (order.get(b.key) ?? Infinity) ||
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    );
    for (const node of level) {
      if (node.post) {
        sequence.push(node.post);
      }
      visit(node.children);
      if (node.post)
        node.post.children = node.children.map((child) => child.post!);
    }
  }
  visit(roots);
  return { roots, sequence };
}
export const notes = buildTree(true);
const writing = buildTree(false);

export function readingOrder(post: Post) {
  const isNote = post.id.startsWith("notes/");
  const all = isNote ? notes : writing;
  const scope = post.topicIds.at(-1) || post.parents[0]?.id || post.id;
  let roots = all.roots;
  const parts = scope.split("/").slice(isNote ? 1 : 0);
  if (
    (isNote && (post.parents.length || post.children.length)) ||
    post.topicIds.length
  ) {
    for (const [i, name] of parts.entries()) {
      const node = roots.find((n) => n.name === name)!;
      roots = i === parts.length - 1 ? [node] : node.children;
    }
  }
  const sequence =
    roots === all.roots
      ? all.sequence
      : all.sequence.filter(
          (x) => x.id === scope || x.id.startsWith(scope + "/"),
        );
  const position = sequence.findIndex((p) => p.id === post.id);
  return {
    roots,
    position,
    total: sequence.length,
    current: isNote ? post.id.slice(6) : "writing:" + post.id,
    adjacent: [sequence[position - 1], sequence[position + 1]],
  };
}
