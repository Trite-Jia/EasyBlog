"""Build the static blog under _site/EasyBlog for project-path previews."""
import posixpath
import re
import shutil
from dataclasses import dataclass, field
from html import escape
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

from markdown_it import MarkdownIt
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.util import ClassNotFound

ROOT = Path(__file__).resolve().parent
formatter = HtmlFormatter(nowrap=True, style="friendly")


def colorize(code, language, attrs):
    try:
        lexer = get_lexer_by_name(language)
    except ClassNotFound:
        return escape(code)
    return highlight(code, lexer, formatter)


md = MarkdownIt("commonmark", {"html": False, "highlight": colorize}).enable(
    ["table", "strikethrough"]
)


def natural_key(path):
    return [int(p) if p.isdecimal() else p
            for p in re.split(r"(\d+)", path.name.casefold())]


def render_post(path, source, links):
    tokens = md.parse(path.read_text(encoding="utf-8-sig"))
    summary = ""
    for i, token in enumerate(tokens):
        if token.type != "inline":
            continue
        if not summary and tokens[i - 1].type == "paragraph_open":
            summary = "".join(t.content for t in token.children
                              if t.type in ("text", "code_inline")).strip()
        for child in token.children:
            if child.type == "link_open":
                url = urlsplit(child.attrGet("href"))
                if url.scheme or url.netloc or not url.path or url.path.startswith("/"):
                    continue
                target = posixpath.normpath(posixpath.join(
                    source.parent.as_posix(), unquote(url.path)))
                if target in links:
                    href = posixpath.relpath(links[target], source.parent.as_posix())
                    child.attrSet("href", url._replace(path=quote(href)).geturl())
    html = md.renderer.render(tokens, md.options, {})
    if not tokens or tokens[0].tag != "h1":
        html = f"<h1>{escape(path.stem)}</h1>" + html
    return html, escape(summary[:100]), any(t.type == "fence" for t in tokens)


def icon(name):
    return f'<svg aria-hidden="true" class="icon"><use href="#{name}"/></svg>'


@dataclass
class Node:
    source: Path | None = None
    children: dict[str, "Node"] = field(default_factory=dict)
    count: int = 0

    def items(self):
        return sorted(self.children.items(), key=lambda item: natural_key(Path(item[0])))


def scan(posts):
    tree = Node()
    links = {}
    for path in posts.rglob("*"):
        if not path.is_file() or path.suffix.lower() != ".md" or path.is_symlink():
            continue
        source = path.relative_to(posts)
        if any(part.startswith(".") for part in source.parts):
            continue
        node = tree
        for part in (*source.parts[:-1], source.stem):
            node = node.children.setdefault(part, Node())
            node.count += 1
        if node.source:
            raise ValueError(f"Duplicate note: {source}")
        node.source = source
        links[source.as_posix()] = source.with_suffix(".html").as_posix()
    return tree, links


def branch_id(key):
    return "branch-" + key.encode().hex()


def navigation(tree, base, current=None, parent=""):
    rows = []
    for name, node in tree.items():
        key = parent + name
        label = escape(name)
        toggle = children = ""
        if node.children:
            target = branch_id(key)
            caption = "" if node.source else icon("folder") + label
            toggle = f"""<button type="button" class="branch" data-key="{escape(key)}"
                aria-controls="{target}" aria-expanded="true"
                aria-label="展开或收起 {label}">{icon("arrow")}{caption}</button>"""
            nested = navigation(node, base, current, key + "/")
            children = f'<ul id="{target}">{nested}</ul>'
        link = ""
        if node.source:
            href = base + "posts/" + quote(node.source.with_suffix(".html").as_posix())
            active = ' aria-current="page"' if node.source == current else ""
            link = f'<a href="{href}"{active}>{label}</a>'
        rows.append(f'<li><div class="entry">{toggle}{link}</div>{children}</li>')
    return "".join(rows)


def build(root=ROOT):
    out = root / "_site" / "EasyBlog"
    if out.exists():
        shutil.rmtree(out)
    (out / "posts").mkdir(parents=True)
    shutil.copytree(root / "assets", out / "assets")
    (out / "assets" / "syntax.css").write_text(
        formatter.get_style_defs("pre code"), encoding="utf-8")
    template = (root / "page.html").read_text(encoding="utf-8")

    def write(path, title, content, prefix=""):
        path.write_text(template.format(title=title, content=content, base=prefix),
                        encoding="utf-8")

    posts = root / "posts"
    tree, links = scan(posts)

    def layout(content, base="", current=None):
        back = f'<a class="back" href="{base}">{icon("arrow")}返回首页</a>' if current else ""
        return f"""<main class="reader"><aside>{back}
          <details open><summary>文章目录</summary>
          <nav aria-label="文章目录"><ul>{navigation(tree, base, current)}</ul></nav>
          </details></aside>{content}</main>"""

    summaries = {}
    for name, dest in links.items():
        source = Path(name)
        body, summary, has_code = render_post(posts / source, source, links)
        base = "../" * len(source.parts)
        output = out / "posts" / dest
        output.parent.mkdir(parents=True, exist_ok=True)
        write(output, escape(source.stem) + " · EasyBlog",
              layout(f"<article>{body}</article>", base, source), base)
        if len(source.parts) == 1:
            summaries[source] = (summary, "code" if has_code else "pen")

    rows = []
    for name, node in tree.items():
        if node.source:
            href = "posts/" + quote(links[node.source.as_posix()])
            summary, symbol = summaries[node.source]
        else:
            href = "#" + branch_id(name)
            summary, symbol = f"{node.count} 篇文章", "folder"
        rows.append(f"""<li><a href="{href}">
          <span class="tile">{icon(symbol)}</span>
          <span class="copy"><strong>{escape(name)}</strong><small>{summary}</small></span>
          {icon("arrow")}</a></li>""")
    listing = '<ul class="posts">' + "".join(rows) + '</ul>' if rows else '<p>暂无文章</p>'
    home = f"""<div class="home"><section class="banner"><h1>文章目录</h1>
          <p>共 {len(links)} 篇文章</p></section>{listing}</div>"""
    write(out / "index.html", "EasyBlog", layout(home))
    print(f"Built {len(links)} posts in {out}")


if __name__ == "__main__":
    build()
