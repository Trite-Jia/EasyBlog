"""SiYuan Markdown export extensions. Raw HTML stays disabled."""
import re
from html import unescape

from markdown_it.token import Token
from mdit_py_plugins.footnote import footnote_plugin


_ALERT = re.compile(r"^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\n|$)", re.I)


def normalize_alerts(state):
    """Promote a standalone alert marker at the start of a blockquote."""
    tokens = state.tokens
    for i in range(len(tokens) - 3, -1, -1):
        if tokens[i].type != "blockquote_open" or tokens[i + 1].type != "paragraph_open":
            continue
        first = tokens[i + 2]
        match = _ALERT.match(first.content)
        if not match:
            continue
        kind = match[1].upper()
        tokens[i].attrSet("class", f"callout callout-{kind.lower()}")
        title = Token("html_block", "", 0)
        title.content = f'<div class="callout-title">{kind}</div>\n'
        first.content = first.content[match.end():]
        if not first.content:
            del tokens[i + 1:i + 4]
        tokens.insert(i + 1, title)


_PARAGRAPH = re.compile(r'<p class="indent--?\d+">(.*?)</p>(?:&#10;)?')
_SPAN = re.compile(r'<span data-type="(code|mark|u|s|strong|em|sup|sub)">(.*?)</span>')
_CODE = re.compile(r"<code>(.*?)</code>")
_BREAK = re.compile(r"<br\s*/?>")
_TAG = re.compile(r"</?(?:u|mark|s|del|sup|sub|strong|em|b|i)>")
_MARK = re.compile(r"(?<![=])==([^=\n]+)==(?![=])")


def normalize_cells(state):
    """Unwrap exported paragraphs before Markdown parses each cell."""
    for previous, token in zip(state.tokens, state.tokens[1:]):
        if previous.type not in ("th_open", "td_open") or token.type != "inline":
            continue
        parts = []
        pos = 0
        while match := _PARAGRAPH.match(token.content, pos):
            parts.append(match[1])
            pos = match.end()
        if parts and pos == len(token.content):
            token.content = "<br>".join(parts)


def inline_format(state, silent):
    """Accept only known formatting. Never forward arbitrary tag attributes."""
    src, pos, end = state.src, state.pos, state.posMax
    if src[pos] not in "<=":
        return False
    for pattern in (_BREAK, _TAG, _SPAN, _CODE, _MARK):
        match = pattern.match(src, pos, end)
        if match:
            break
    else:
        return False

    if not silent:
        if pattern is _BREAK:
            state.push("hardbreak", "br", 0)
        elif pattern is _TAG:
            # The whole match is a fixed tag with no attributes.
            state.push("html_inline", "", 0).content = match[0]
        else:
            if pattern is _SPAN:
                tag, value = match.groups()
            else:
                tag = "code" if pattern is _CODE else "mark"
                value = match[1]
            if tag == "code":
                state.push("code_inline", "code", 0).content = unescape(value)
            else:
                state.push("siyuan_open", tag, 1)
                state.push("text", "", 0).content = unescape(value)
                state.push("siyuan_close", tag, -1)
    state.pos = match.end()
    return True


def siyuan_plugin(md):
    md.use(footnote_plugin, inline=False)
    md.core.ruler.before("inline", "siyuan_alerts", normalize_alerts)
    md.core.ruler.before("inline", "siyuan_cells", normalize_cells)
    md.inline.ruler.before("html_inline", "siyuan_format", inline_format)
