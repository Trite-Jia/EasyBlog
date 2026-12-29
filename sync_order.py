"""Generate EasyBlog's note-order.txt from the local SiYuan document tree."""
import argparse
import getpass
import http.client
import json
import os
import sys
import tempfile
from pathlib import Path

from build import ROOT, apply_order, scan


def read_token():
    token = os.environ.get("SIYUAN_API_TOKEN", "").strip()
    path = Path.home() / ".siyuan-api-token"
    if not token and path.is_file():
        token = path.read_text(encoding="utf-8-sig").strip()
    if not token and sys.stdin.isatty():
        token = getpass.getpass("思源 API Token（隐藏输入）：").strip()
    if not token or not token.isascii() or not token.isprintable():
        raise ValueError("请通过 SIYUAN_API_TOKEN 或用户目录下的 .siyuan-api-token 提供令牌。")
    return token


class SiYuan:
    def __init__(self, token, port):
        self.token = token
        self.port = port
        self.cache = {}

    def post(self, endpoint, payload):
        # No system proxies or redirects: the token must stay on loopback.
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=12)
        try:
            conn.request("POST", "/api/" + endpoint, json.dumps(payload).encode(),
                         {"Content-Type": "application/json", "Authorization": "Token " + self.token})
            response = conn.getresponse()
            if response.status != 200:
                raise ValueError(f"思源接口 {endpoint} 返回 HTTP {response.status}，请检查端口和令牌。")
            result = json.load(response)
        finally:
            conn.close()
        if result.get("code") != 0 or not isinstance(result.get("data"), dict):
            raise ValueError(f"思源拒绝了 {endpoint} 请求，请检查工作空间和 API Token。")
        return result["data"]

    def notebooks(self):
        books = self.post("notebook/lsNotebooks", {})["notebooks"]
        return [(b["name"], (b["id"], "/")) for b in books or [] if not b.get("closed")]

    def children(self, location):
        if location not in self.cache:
            book, path = location
            # Omitting sort lets SiYuan resolve the effective mode for this parent.
            data = self.post("filetree/listDocsByPath", {
                "notebook": book, "path": path, "maxListCount": 0,
            })
            self.cache[location] = [
                (f["name"].removesuffix(".sy"), (book, f["path"]))
                for f in (data["files"] or [])
            ]
        return self.cache[location]


def resolve(api, books, source):
    book, *parts = source.strip("/").split("/")
    matches = [loc for name, loc in books if book in (name, loc[0])]
    for part in parts:
        matches = [child for loc in matches for name, child in api.children(loc) if name == part]
    if len(matches) != 1:
        raise ValueError("指定的思源路径不存在或重名。请检查笔记本名称、ID 和父文档路径。")
    return matches[0]


def ordered_paths(api, tree, mappings):
    books = api.notebooks()
    if not books:
        raise ValueError("没有可读取的笔记本。")
    sources = {}
    for mapping in mappings:
        dest, sep, source = mapping.partition("=")
        dest = dest.strip("/")
        if not sep or dest in sources:
            raise ValueError("映射应为 本地目录=笔记本/父文档，每个目录只能指定一次。")
        node = tree
        for part in dest.split("/") if dest else []:
            if part not in node.children:
                raise ValueError(f"本地目录不存在：{dest}")
            node = node.children[part]
        sources[dest] = resolve(api, books, source)

    matched = set()
    result = []
    warnings = []

    def visit(node, prefix, location):
        location = sources.get(prefix, location)
        if location:
            groups = [api.children(location)]
        elif not prefix:
            # A top-level category may be a notebook, or a document in a notebook.
            groups = [books] + [api.children(loc) for _, loc in books]
        else:
            groups = []

        found = {}
        for group in groups:
            for name, loc in group:
                if name in node.children:
                    found.setdefault(name, []).append(loc)
        unique = {name: locs[0] for name, locs in found.items() if len(locs) == 1}
        # Different parents have no shared SiYuan order. Preserve their relative
        # positions and the positions of unmatched entries.
        names = list(node.children)
        for group in groups:
            ordered = [name for name, _ in group if name in unique]
            members = set(ordered)
            it = iter(ordered)
            names = [next(it) if name in members else name for name in names]
        for name in names:
            local = f"{prefix}/{name}" if prefix else name
            child = node.children[name]
            if name in unique or local in sources:
                matched.add(local)
            elif groups:
                warnings.append(f"{local}（{'重名' if name in found else '未找到'}）")
            result.append(local)
            if child.children:
                visit(child, local, unique.get(name))

    visit(tree, "", None)
    if not matched:
        raise ValueError("未匹配到笔记，原清单未修改。请用 --map 指定对应路径。")
    return result, len(matched), warnings


def sync(api, root, mappings, dry_run):
    path = root / "note-order.txt"
    tree, _ = scan(root / "posts")
    apply_order(tree, path)
    paths, count, warnings = ordered_paths(api, tree, mappings)
    for warning in warnings:
        print("保留本地位置：" + warning, file=sys.stderr)
    print(f"匹配 {count}/{len(paths)} 个目录项（含类别）。")
    text = "# 由 sync_order.py 根据思源目录生成，仅包含 posts 下的条目。\n" + "\n".join(paths) + "\n"
    if dry_run:
        print(text, end="")
        return
    if path.exists() and path.read_text(encoding="utf-8") == text:
        print("顺序未变化。")
        return
    f = tempfile.NamedTemporaryFile(dir=root, delete=False, mode="w", encoding="utf-8")
    temp = Path(f.name)
    try:
        with f:
            f.write(text)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
    print("已更新 note-order.txt。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=6806, help="本机思源端口")
    parser.add_argument("--map", action="append", default=[], help="本地目录=笔记本/父文档，根目录写 /")
    parser.add_argument("--dry-run", action="store_true", help="仅预览，不写文件")
    args = parser.parse_args()
    try:
        sync(SiYuan(read_token(), args.port), ROOT, args.map, args.dry_run)
    except (OSError, ValueError, KeyError, EOFError, http.client.HTTPException) as error:
        sys.exit(f"同步失败：{error}")
