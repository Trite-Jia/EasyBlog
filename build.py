"""Build the static blog under _site/EasyBlog for project-path previews."""
import re
import shutil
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


def render_post(path, links):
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
                name = unquote(url.path).removeprefix("./")
                if not url.scheme and not url.netloc and name in links:
                    child.attrSet("href", url._replace(path=links[name]).geturl())
    html = md.renderer.render(tokens, md.options, {})
    if not tokens or tokens[0].tag != "h1":
        html = f"<h1>{escape(path.stem)}</h1>" + html
    return html, escape(summary[:100]), any(t.type == "fence" for t in tokens)


def icon(name):
    return f'<svg aria-hidden="true" class="icon"><use href="#{name}"/></svg>'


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

    files = sorted((p for p in (root / "posts").glob("*.md") if p.is_file()),
                   key=natural_key)
    links = {p.name: quote(p.stem) + ".html" for p in files}
    rows = []
    for p in files:
        body, summary, has_code = render_post(p, links)
        title = escape(p.stem)
        symbol = "code" if has_code else "pen"
        rows.append(f'''<li><a href="posts/{links[p.name]}">
          <span class="tile">{icon(symbol)}</span>
          <span class="copy"><strong>{title}</strong><small>{summary}</small></span>
          {icon("arrow")}</a></li>''')
        nav = "".join(
            f'<a href="{links[q.name]}"' +
            (' aria-current="page"' if q == p else '') + f'>{escape(q.stem)}</a>'
            for q in files)
        write(out / "posts" / (p.stem + ".html"), title + " · EasyBlog",
              f'''<main class="reader"><aside>
              <a class="back" href="../">{icon("arrow")}返回首页</a>
              <details open>
                <summary>文章目录</summary>
                <nav aria-label="文章目录">{nav}</nav>
              </details>
              <script>
                const directory = document.querySelector(".reader details");
                const wideScreen = matchMedia("(min-width: 1280px)");
                directory.open = wideScreen.matches;
                wideScreen.addEventListener("change", event => directory.open = event.matches);
              </script>
              </aside><article>{body}</article></main>''', "../")
    listing = '<ul class="posts">' + "".join(rows) + '</ul>' if rows else '<p>暂无文章</p>'
    write(out / "index.html", "EasyBlog", f'''<main class="home">
          <section class="banner"><h1>文章目录</h1>
          <p>共 {len(files)} 篇文章</p></section>{listing}</main>''')
    print(f"Built {len(files)} posts in {out}")


if __name__ == "__main__":
    build()
