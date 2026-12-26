from pathlib import Path
import shutil
import tempfile
import unittest
from urllib.parse import quote

from build import build, ROOT


class DirectoryTest(unittest.TestCase):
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
