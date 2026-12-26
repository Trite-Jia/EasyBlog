# EasyBlog

把 UTF-8 编码的 `.md` 文件或分类文件夹放到 `posts/`，无需文件头。同级按名称自然排序，目录隐藏扩展名。正文没有一级标题开头时会补上文件名。

```text
posts/
├── JDBC.md
└── 工具/
    ├── IDEA.md
    └── IDEA/
        ├── Git.md
        ├── 报错.md
        └── 运行机制.md
```

首页显示顶层笔记 JDBC 和类别「工具」。点击类别可定位到侧栏。同级同名的笔记和文件夹合并为一个节点，点击 IDEA 阅读正文，点击箭头展开子笔记。每层都适用此规则。空目录、隐藏文件和隐藏目录不列出。浏览器会记住手动展开的分支。

跨层链接按当前文件的相对路径书写。例如在 Git.md 中用 `[IDEA](../IDEA.md)` 返回父笔记。不同类别可以有同名笔记。网站保留原目录层次，把扩展名改为 `.html`。

图片放到 `assets/`，在文章里写 `![说明](../assets/photo.jpg)`。同目录文章可写成 `[下一篇](另一篇.md)`。文件名里的空格用 `%20`。重命名文件会改变网址。不要在这些目录里放私密内容。

## 本地预览

在项目根目录用 PowerShell 运行，前两行只需首次执行。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe build.py
.\.venv\Scripts\python.exe -m http.server 8766 --bind 127.0.0.1 --directory _site
```

打开 http://127.0.0.1:8766/EasyBlog/ 。改动后在另一个终端重新运行第三行，刷新网页即可。构建会清空并重建 `_site/EasyBlog/`。

## 发布

在 GitHub 仓库 Settings → Pages → Build and deployment → Source 中选择 GitHub Actions。将项目推送到 `main` 后，工作流会自动构建和发布。若首次推送时尚未启用 Pages，可在 Actions → Publish EasyBlog 手动运行。默认网址为 https://trite-jia.github.io/EasyBlog/ 。
