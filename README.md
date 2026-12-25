# EasyBlog

把 UTF-8 编码的 `.md` 文件直接放到 `posts/`，无需文件头。文件名去掉后缀就是目录名，数字按自然顺序排列。正文可用一级标题另取标题。没有一级标题开头时会补上文件名。两篇示例可直接替换。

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
