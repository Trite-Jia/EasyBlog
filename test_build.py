from html import unescape
from pathlib import Path
import re
import shutil
import tempfile
import unittest
from urllib.parse import quote

from build import apply_order, build, md, scan, ROOT


class AlertTest(unittest.TestCase):
    def test_alerts(self):
        for kind in ("NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"):
            html = md.render(f"> [!{kind}]\n> 说明 `x`\n>\n> - 列表")
            self.assertIn(f'callout-{kind.lower()}', html)
            self.assertIn(f'class="callout-title">{kind}</div>', html)
            self.assertNotIn("[!", html)
            self.assertIn("<code>x</code>", html)
            self.assertIn("<li>列表</li>", html)
        self.assertNotIn("<p></p>", md.render("> [!NOTE]\n>\n> 正文"))
        for text in ("> 普通引用", "> [!OTHER]", "~~~\n> [!NOTE]\n~~~", "[!NOTE]"):
            self.assertNotIn("callout", md.render(text))


class CodeBlockTest(unittest.TestCase):
    def test_toolbars(self):
        html = md.render("~~~java title\n\n  a < b\n~~~\n\n    plain\n\n`inline`")
        self.assertEqual(html.count('class="copy-code"'), 2)
        self.assertIn("<span>Java</span>", html)
        self.assertIn("<span>纯文本</span>", html)
        code = re.search(r"<pre><code[^>]*>(.*?)</code>", html, re.S)[1]
        self.assertEqual(unescape(re.sub(r"<[^>]+>", "", code)), "\n  a < b\n")
        self.assertNotIn("<img>", md.render("~~~<img>\nexample\n~~~"))


class SiYuanTableTest(unittest.TestCase):
    def test_exported_cells(self):
        html = md.render('''|<p class="indent--2">参数</p>&#10;|作用|
|---|---|
|<p class="indent--2"><span data-type="code">-Wall</span></p>&#10;|<p class="indent--2">开启常见警告</p>&#10;|
|<p class="indent--2"><span data-type="code">$&lt;</span></p>&#10;|`<remote>`|
|<p class="indent--2"><span data-type="code">a`b</span></p>&#10;|<p class="indent--2"><script>alert(1)</script></p>&#10;|
''')
        self.assertIn("<th>参数</th>", html)
        self.assertIn("<td><code>-Wall</code></td>", html)
        self.assertIn("<td>开启常见警告</td>", html)
        self.assertIn("<code>$&lt;</code>", html)
        self.assertIn("<code>&lt;remote&gt;</code>", html)
        self.assertIn("<code>a`b</code>", html)
        self.assertNotIn("<script>", html)
        self.assertNotIn("indent--2", html)

    def test_literal_example(self):
        example = '<p class="indent--2">参数</p>'
        self.assertIn("&lt;p class=", md.render(example))
        highlighted = md.render(f"~~~html\n{example}\n~~~")
        block = highlighted.split("<pre>")[1].split("</pre>")[0]
        self.assertEqual(unescape(re.sub(r"<[^>]+>", "", block)).strip(), example)
        self.assertIn("&lt;u&gt;", md.render("`<u>`"))

    def test_formatting(self):
        html = md.render('***<u>标题</u>*** <br /> ==重点== <span data-type="mark">高亮</span>')
        for tag in ("<u>标题</u>", "<br", "<mark>重点</mark>", "<mark>高亮</mark>"):
            self.assertIn(tag, html)
        self.assertIn("<s>删除</s>", md.render("~~删除~~"))
        self.assertIn("<blockquote>", md.render("> 引述块"))
        self.assertIn("甲<br", md.render(
            '|内容|\n|---|\n|<p class="indent--2">甲</p>&#10;<p class="indent--2">乙</p>&#10;|'))

    def test_html_filter(self):
        html = md.render('<u onclick="bad()">文字</u> <br onload="bad()"> '
                         '<span data-type="code">&lt;script&gt;</span> '
                         '<span data-type="mark"><img src=x onerror=bad()></span>')
        self.assertNotRegex(html, r"<(?:u |br |script|img|span)")
        self.assertIn("<code>&lt;script&gt;</code>", html)

    def test_footnotes(self):
        html = md.render("说明[^note]\n\n[^note]: 引用内容")
        self.assertIn('href="#fn1"', html)
        self.assertIn('href="#fnref1"', html)
        self.assertIn("引用内容", html)


class DirectoryTest(unittest.TestCase):
    def test_directory_order(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for group in ("A", "B"):
                (root / group).mkdir()
                for note in ("2", "10", "20"):
                    (root / group / f"{note}.md").touch()
            (root / "A.md").touch()
            order = root / "note-order.txt"
            order.write_text("# example\nB\nA/20\nA/gone\n", encoding="utf-8-sig")
            tree, _ = scan(root)
            apply_order(tree, order)
            self.assertEqual(list(tree.children), ["B", "A"])
            self.assertEqual(list(tree.children["A"].children), ["20", "2", "10"])
            self.assertEqual(list(tree.children["B"].children), ["2", "10", "20"])

    def test_attachments(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROOT / "assets", root / "assets")
            shutil.copy(ROOT / "page.html", root)
            folder = root / "posts/工具/IDEA"
            assets = folder / "assets"
            assets.mkdir(parents=True)
            files = ["图片 1.png", "demo.GIF", "clip.mp4", "clip.webm", "手册.pdf"]
            for name in files + ["unused.png", "private.md"]:
                (assets / name).write_bytes(name.encode())
            (folder / "Git.md").write_text(
                '![图](assets/图片%201.png) ![动画](./assets/demo.GIF)\n\n'
                '[视频](assets/clip.mp4#t=2) ![演示](assets/clip.webm)\n\n'
                '[下载](assets/手册.pdf) ![手册](assets/手册.pdf)\n\n'
                '[外部](https://example.org/assets/document.pdf)\n\n'
                '[**截图**](assets/图片%201.png)', encoding="utf-8")
            build(root)
            dest = root / "_site/EasyBlog/posts/工具/IDEA"
            html = (dest / "Git.html").read_text(encoding="utf-8")
            self.assertEqual(html.count("<video controls"), 2)
            self.assertIn('src="assets/clip.mp4#t=2"', html)
            self.assertIn('src="assets/demo.GIF"', html)
            self.assertEqual(html.count('download="手册.pdf"'), 2)
            self.assertIn('<a href="https://example.org/assets/document.pdf">', html)
            self.assertEqual(sorted(p.name for p in (dest / "assets").iterdir()), sorted(files))
            for name in files:
                self.assertEqual((dest / "assets" / name).read_bytes(), name.encode())

    def test_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROOT / "assets", root / "assets")
            shutil.copy(ROOT / "page.html", root)
            posts = root / "posts"
            notes = {
                "JDBC": "root",
                "工具/IDEA": "[Git](IDEA/Git.md)",
                "工具/IDEA/Git": "[parent](../IDEA.md?q=1#top)",
                "工具/IDEA/报错": "first",
                "工具/IDEA/运行机制": "second",
                "其他/Git": "another",
                "其他/Git/第10节": "10",
                "其他/Git/第2节": "2",
            }
            for name, body in notes.items():
                path = posts / (name + ".md")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(body, encoding="utf-8")
            build(root)
            out = root / "_site/EasyBlog"
            home = (out / "index.html").read_text(encoding="utf-8")
            self.assertIn("共 8 篇文章", home)
            self.assertIn("4 篇文章", home)
            self.assertEqual(home.count(">IDEA</a>"), 1)
            self.assertNotIn("<strong>IDEA", home)
            self.assertLess(home.index("第2节"), home.index("第10节"))
            self.assertFalse((out / "posts/工具.html").exists())
            for name in notes:
                self.assertTrue((out / f"posts/{name}.html").exists())
                self.assertIn(f'href="posts/{quote(name)}.html"', home)
            child = (out / "posts/工具/IDEA/Git.html").read_text(encoding="utf-8")
            self.assertIn('href="../IDEA.html?q=1#top"', child)
            self.assertIn('../../../assets/blog.css', child)
            self.assertEqual(child.count('aria-current="page"'), 1)
            self.assertIn('href="IDEA/Git.html"', (out / "posts/工具/IDEA.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
