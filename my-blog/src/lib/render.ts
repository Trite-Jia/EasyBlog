import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import { katex } from "@mdit/plugin-katex";
import { createHighlighter } from "shiki";
import fs from "node:fs";
import path from "node:path";
import { url } from "../config";
import { posts, type Post } from "./posts";

const shiki = createHighlighter({
  themes: ["github-light", "github-dark"],
  langs: [
    "python",
    "bash",
    "powershell",
    "java",
    "xml",
    "sql",
    "javascript",
    "typescript",
    "css",
    "html",
    "json",
    "yaml",
    "docker",
    "c",
    "cpp",
    "properties",
    "viml",
    "bat",
    "go",
    "rust",
    "diff",
    "markdown",
  ],
});
const md = new MarkdownIt({ html: false })
  .use(footnote as unknown as (parser: InstanceType<typeof MarkdownIt>) => void)
  .use(katex, { throwOnError: false });
// 思源导出的段首全角空格只在行内解析之前清理，保留代码和列表的结构缩进。
md.core.ruler.before("inline", "siyuan-indent", (state) => {
  for (const token of state.tokens) {
    if (token.type === "inline") {
      token.content = token.content.replace(
        /^[\t \u00a0\u200b]*\u3000+[\u3000 \t]*/gm,
        "",
      );
    }
  }
});
const esc = md.utils.escapeHtml;
export const media = new Map<string, string>();
function asset(p: Post, src: string) {
  let name: string;
  try {
    name = decodeURIComponent(src).replace(/^\.\//, "");
  } catch {
    return;
  }
  if (
    !/^assets\/[^\\:?#]+\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|pdf)$/i.test(
      name,
    ) ||
    name.split("/").includes("..")
  )
    return;
  const file = path.resolve(path.dirname(p.file), name);
  if (!fs.existsSync(file) || fs.realpathSync(file) !== file) return;
  const key = p.id + "/" + name;
  media.set(key, file);
  return url("media/" + key.split("/").map(encodeURIComponent).join("/"));
}
for (const p of posts)
  for (const m of p.source.matchAll(
    /\]\(\s*<?((?:\.\/)?assets\/[^)>\n]+?)>?(?: "[^"]*")?\)/g,
  ))
    asset(p, m[1]);

function parse(source: string) {
  const tokens = md.parse(source, {});
  const headings: { slug: string; text: string; depth: number }[] = [];
  for (const [i, token] of tokens.entries()) {
    if (token.type !== "heading_open") continue;
    const slug = "section-" + (headings.length + 1);
    token.attrSet("id", slug);
    const inline = tokens[i + 1];
    const text =
      inline.children
        ?.map((t) => t.content)
        .join("")
        .replace(/<\/?[^>]+>/g, "")
        .trim() || inline.content;
    headings.push({ slug, text, depth: Number(token.tag[1]) });
  }
  return { tokens, headings };
}
export async function outline(post: Post) {
  if (post.component) {
    const mod = (await post.component()) as {
      getHeadings: () => { slug: string; text: string; depth: number }[];
    };
    return mod.getHeadings();
  }
  return parse(post.source).headings;
}

export async function render(p: Post) {
  const high = await shiki;
  const { tokens } = parse(p.source);
  let inTable = false;
  for (const [i, t] of tokens.entries()) {
    if (t.type === "table_open") inTable = true;
    if (t.type === "table_close") inTable = false;
    if (t.type === "fence") {
      const label = t.info.trim().split(/\s/)[0] || "text";
      const lang =
        ({ cmd: "bat", vim: "viml" } as Record<string, string>)[
          label.toLowerCase()
        ] || label.toLowerCase();
      t.type = "html_block";
      t.content =
        lang === "mermaid"
          ? '<pre class="mermaid">' + esc(t.content) + "</pre>"
          : high
              .codeToHtml(t.content.trimEnd(), {
                lang: high.getLoadedLanguages().includes(lang) ? lang : "text",
                themes: { light: "github-light", dark: "github-dark" },
              })
              .replace("<pre ", '<pre data-lang="' + esc(label) + '" ');
    }
    if (t.type !== "inline") continue;
    if (inTable && t.content.includes("<")) {
      const clean = t.content
        .replace(/<p class="indent--?\d+">(.*?)<\/p>(?:&#10;)?/g, "$1")
        .replace(/<span data-type="code">(.*?)<\/span>/g, "`$1`");
      t.children = md.parseInline(clean, {})[0].children;
    }
    if (tokens[i - 2]?.type === "blockquote_open") {
      const match = t.children?.[0]?.content.match(
        /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i,
      );
      if (match) {
        const type = match[1].toUpperCase();
        tokens[i - 2].attrSet("class", "alert " + type.toLowerCase());
        tokens[i - 2].attrSet("data-label", type);
        t.children![0].content = t.children![0].content.slice(match[0].length);
      }
    }
    for (const c of t.children || []) {
      const key = c.type === "image" ? "src" : "href";
      const src = c.attrGet(key);
      if (typeof src !== "string" || !src) continue;
      const local = asset(p, src);
      if (
        local &&
        key === "href" &&
        /\.(mp4|webm|mov|gif|png|webp|jpe?g|avif)$/i.test(local)
      ) {
        const end = t.children!.indexOf(c) + 1;
        const close = t.children!.findIndex(
          (child, j) => j >= end && child.type === "link_close",
        );
        if (close >= end) {
          const label = t
            .children!.slice(end, close)
            .map((child) => child.content)
            .join("");
          t.children!.splice(end, close - end + 1);
          c.type = "html_inline";
          c.content = /\.(mp4|webm|mov)$/i.test(local)
            ? '<video controls preload="metadata" src="' +
              esc(local) +
              '"></video>'
            : '<img loading="lazy" alt="' +
              esc(label) +
              '" src="' +
              esc(local) +
              '">';
          continue;
        }
      }
      if (local) c.attrSet(key, local);
      if (local && /\.pdf$/i.test(local)) {
        if (key === "href") c.attrSet("download", "");
        else {
          c.type = "html_inline";
          c.content =
            '<a download href="' +
            local +
            '">' +
            esc(c.content || "下载 PDF") +
            "</a>";
        }
      } else if (key === "src") {
        c.attrSet("loading", "lazy");
        if (local && /\.(mp4|mov|webm)$/i.test(local)) {
          c.type = "html_inline";
          c.content =
            '<video controls preload="metadata" src="' + local + '"></video>';
        }
      } else if (/\.md$/i.test(src)) {
        const target = posts.find(
          (x) =>
            path.resolve(x.file) ===
            path.resolve(path.dirname(p.file), decodeURI(src)),
        );
        if (target) c.attrSet(key, target.href);
      }
    }
  }
  return md.renderer.render(tokens, md.options, {});
}
