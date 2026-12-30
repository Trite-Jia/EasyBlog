"""Build the static blog under _site/EasyBlog for project-path previews."""
import posixpath
import re
import shutil
import sys
from dataclasses import dataclass, field
from html import escape
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

from markdown_it import MarkdownIt
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.util import ClassNotFound

from siyuan import siyuan_plugin

ROOT = Path(__file__).resolve().parent
formatter = HtmlFormatter(nowrap=True, style="friendly")


def colorize(code, language, attrs):
    try:
        lexer = get_lexer_by_name(language, stripnl=False, ensurenl=False)
    except ClassNotFound:
        return escape(code)
    return highlight(code, lexer, formatter)


md = MarkdownIt("commonmark", {"html": False, "highlight": colorize}).enable(
    ["table", "strikethrough"]
).use(siyuan_plugin)


def natural_key(path):
    return [int(p) if p.isdecimal() else p
            for p in re.split(r"(\d+)", path.name.casefold())]


IMAGES = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp", ".svg"}
VIDEOS = {".mp4", ".webm", ".ogv", ".mov", ".m4v"}


def copy_asset(path, url, output):
    """Copy only referenced media under this note's assets directory."""
    relative = posixpath.normpath(unquote(url.path))
    if not relative.startswith("assets/") or "\\" in relative or ":" in relative:
        return None
    asset = path.parent / relative
    if asset.suffix.lower() not in IMAGES | VIDEOS | {".pdf"}:
        return None
    if (not asset.is_file() or asset.resolve() != asset.absolute()
            or any(part.startswith(".") for part in Path(relative).parts)):
        print(f"Missing or inaccessible attachment: {path} -> {relative}", file=sys.stderr)
        return None
    dest = output.parent / relative
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(asset, dest)
    return asset


def rewrite_inline(children, path, source, links, output):
    i = 0
    while i < len(children):
        token = children[i]
        i += 1
        if token.type not in ("link_open", "image"):
            continue
        image = token.type == "image"
        attr = "src" if image else "href"
        url = urlsplit(token.attrGet(attr))
        if url.scheme or url.netloc or not url.path or url.path.startswith("/"):
            continue
        target = posixpath.normpath(posixpath.join(
            source.parent.as_posix(), unquote(url.path)))
        if not image and target in links:
            href = posixpath.relpath(links[target], source.parent.as_posix())
            token.attrSet("href", url._replace(path=quote(href)).geturl())
            continue

        asset = copy_asset(path, url, output)
        if not asset:
            continue
        relative = asset.relative_to(path.parent).as_posix()
        href = url._replace(path=quote(relative)).geturl()
        token.attrSet(attr, href)
        ext = asset.suffix.lower()
        if ext == ".pdf" and not image:
            token.attrSet("download", asset.name)
            token.attrSet("class", "download")
            continue
        if ext in IMAGES and image:
            token.attrSet("loading", "lazy")
            continue

        # Replace a complete media link, including any formatted link text.
        if image:
            label = token.content
        else:
            end = next(j for j in range(i, len(children)) if children[j].type == "link_close")
            label = "".join(t.content for t in children[i:end])
            del children[i:end + 1]
        label = escape(label or asset.name)
        src = escape(href)
        token.type = "html_inline"
        token.nesting = 0
        if ext in VIDEOS:
            token.content = (f'<video controls playsinline preload="metadata" aria-label="{label}" '
                             f'src="{src}"><a href="{src}">{label}</a></video>')
        elif ext == ".pdf":
            token.content = f'<a class="download" href="{src}" download="{escape(asset.name)}">{label}</a>'
        else:
            token.content = f'<img src="{src}" alt="{label}" loading="lazy">'


def render_post(path, source, links, output):
    env = {}
    tokens = md.parse(path.read_text(encoding="utf-8-sig"), env)
    summary = ""
    for i, token in enumerate(tokens):
        if token.type != "inline":
            continue
        if not summary and tokens[i - 1].type == "paragraph_open":
            summary = "".join(t.content for t in token.children
                              if t.type in ("text", "code_inline")).strip()
        rewrite_inline(token.children, path, source, links, output)
    html = md.renderer.render(tokens, md.options, env)
    if not tokens or tokens[0].tag != "h1":
        html = f"<h1>{escape(path.stem)}</h1>" + html
    return html, escape(summary[:100]), any(t.type == "fence" for t in tokens)


def icon(name):
    return f'<svg aria-hidden="true" class="icon"><use href="#{name}"/></svg>'


LANGUAGE_LABELS = {
    "": "纯文本", "text": "纯文本", "txt": "纯文本", "plaintext": "纯文本",
    "java": "Java", "bash": "Bash", "cmd": "CMD", "xml": "XML", "vim": "Vim",
    "yaml": "YAML", "properties": "Properties", "html": "HTML", "css": "CSS",
    "js": "JavaScript", "javascript": "JavaScript", "ts": "TypeScript",
    "python": "Python", "py": "Python", "sql": "SQL", "json": "JSON",
    "c": "C", "cpp": "C++", "csharp": "C#", "sh": "Shell",
}


def render_code_block(renderer, tokens, idx, options, env):
    token = tokens[idx]
    language = token.info.split()[0] if token.info.strip() else ""
    label = LANGUAGE_LABELS.get(language.lower(), language)
    render = renderer.fence if token.type == "fence" else renderer.code_block
    code = render(tokens, idx, options, env)
    return f'''<div class="code-block">
        <div class="code-toolbar"><span>{escape(label)}</span>
        <button type="button" class="copy-code">{icon("copy")}
        <span aria-live="polite">复制</span></button></div>
        {code}</div>\n'''


md.add_render_rule("fence", render_code_block)
md.add_render_rule("code_block", render_code_block)


@dataclass
class Node:
    source: Path | None = None
    children: dict[str, "Node"] = field(default_factory=dict)
    count: int = 0


def apply_order(tree, path):
    """Each line ranks one node within its own parent only."""
    ranks = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            name = line.strip().strip("/")
            if name and not name.startswith("# "):
                ranks.setdefault(name, len(ranks))

    def sort(node, prefix):
        def key(name):
            return ranks.get(prefix + name, len(ranks)), natural_key(Path(name))

        node.children = {name: node.children[name] for name in sorted(node.children, key=key)}
        for name, child in node.children.items():
            if child.children:
                sort(child, prefix + name + "/")

    sort(tree, "")


def scan(posts):
    tree = Node()
    links = {}
    for path in posts.rglob("*"):
        if not path.is_file() or path.suffix.lower() != ".md" or path.is_symlink():
            continue
        source = path.relative_to(posts)
        if "assets" in source.parts[:-1] or any(part.startswith(".") for part in source.parts):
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
    for name, node in tree.children.items():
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
    dark = HtmlFormatter(nowrap=True, style="github-dark")
    (out / "assets" / "syntax.css").write_text(
        formatter.get_style_defs("pre code") + "\n" +
        dark.get_style_defs('[data-theme="dark"] pre code'), encoding="utf-8")
    template = (root / "page.html").read_text(encoding="utf-8")

    def write(path, title, content, prefix=""):
        path.write_text(template.format(title=title, content=content, base=prefix),
                        encoding="utf-8")

    posts = root / "posts"
    tree, links = scan(posts)
    apply_order(tree, root / "note-order.txt")

    def layout(content, base="", current=None):
        back = f'<a class="back" href="{base}">{icon("arrow")}返回首页</a>' if current else ""
        return f"""<main class="reader"><aside>{back}
          <details open><summary>文章目录</summary>
          <nav aria-label="文章目录"><ul>{navigation(tree, base, current)}</ul></nav>
          </details></aside>{content}</main>"""

    summaries = {}
    for name, dest in links.items():
        source = Path(name)
        base = "../" * len(source.parts)
        output = out / "posts" / dest
        body, summary, has_code = render_post(posts / source, source, links, output)
        output.parent.mkdir(parents=True, exist_ok=True)
        write(output, escape(source.stem) + " · EasyBlog",
              layout(f"<article>{body}</article>", base, source), base)
        if len(source.parts) == 1:
            summaries[source] = (summary, "code" if has_code else "pen")

    rows = []
    for name, node in tree.children.items():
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
          <p>共 {len(links)} 篇文章</p>
          <a class="journal-link" href="https://trite-jia.github.io/EasyBlog/my-blog/">进入新版博客 →</a>
          </section>{listing}</div>"""
    write(out / "index.html", "EasyBlog", layout(home))
    print(f"Built {len(links)} posts in {out}")


if __name__ == "__main__":
    build()
