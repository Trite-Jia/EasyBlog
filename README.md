# EasyBlog

[技术手记](https://trite-jia.github.io/EasyBlog/) 已使用 Astro。发布、预览和配置请看 [新版使用说明](my-blog/README.md)。下文保留旧版 Python 工具与思源排序脚本的用法。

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

## 保留笔记顺序

### 从思源同步

在本机打开对应的思源工作空间，导出笔记到 `posts/` 后运行以下命令。先安装本项目的依赖，安装方法见「本地预览」。

```powershell
.\.venv\Scripts\python.exe sync_order.py --dry-run
.\.venv\Scripts\python.exe sync_order.py
```

第一条只预览，第二条重新生成 `note-order.txt` 并替换之前的清单（包括注释）。在终端提示时输入思源 API Token，输入不会显示。也可设置本机环境变量 `SIYUAN_API_TOKEN` 或使用个人用户目录中的 UTF-8 文件 `.siyuan-api-token`。请勿把令牌放进仓库、命令参数或聊天消息。

脚本默认直连本机 127.0.0.1:6806，端口可用 `--port` 修改。脚本读取打开的笔记本与文档树，沿用每个目录在思源中生效的排序。它按名称匹配顶层笔记本或顶层文档，再逐层匹配子文档，只输出已导出到博客的条目。不同父级之间没有共同顺序，保留各组的原有位置。未匹配项或重名项保留本地位置，完全未匹配或请求失败则不写入。

如果导出时省略了父级，可指定对应关系，左侧为博客目录，右侧为思源笔记本名称或 ID 及其下的文档路径。可多次使用 `--map`。例如：

```powershell
.\.venv\Scripts\python.exe sync_order.py --map "工具=学习笔记/工具" --map "Python=学习笔记/Python" --dry-run
.\.venv\Scripts\python.exe sync_order.py --map "/=学习笔记/博客" --dry-run
```

确认后去掉 `--dry-run` 运行。思源里重新排序后需再次同步。将生成的清单随笔记提交并推送，GitHub Pages 构建时直接使用清单，无需访问本机思源。

### 手动排序

在仓库根目录的 `note-order.txt` 中按顺序填写路径，每行一个，相对于 `posts/`，不写扩展名。以 `# ` 开头的行是注释。

```text
Python
工具
Python/包与模块/包
Python/包与模块/标准库模块
Python/包与模块/第三方包与虚拟环境
```

前两行排列首页顶层条目，后三行只排列「包与模块」下的子笔记。父笔记与同名文件夹只写一次。每层未列出的条目排在已列出的后面，按名称自然排序。清单可随仓库提交，重新导出到 `posts/` 时不必改名。移动或重命名笔记后需要同步更新清单路径。

## 思源 Markdown 兼容

引用首行单独写 `> [!NOTE]`，后续引用行写正文，即可生成提示框。也支持 TIP、IMPORTANT、WARNING 和 CAUTION。

直接使用思源导出的 Markdown。构建时 `siyuan.py` 会处理表格中的缩进段落和行内代码，识别换行、下划线、删除线、高亮、上下标及 Markdown 脚注。普通段落的全角空格缩进保留。示例代码建议放在反引号或代码块中。

仅识别白名单内的格式标签及指定的 `span data-type` 写法。其他原始 HTML 按文本显示。脚注需要导出为 `[^标识]` 及对应的脚注定义，网站不会访问思源数据库解析未导出的块。

## 笔记附件

在笔记旁新建 `assets/`。例如 `posts/工具/IDEA/Git.md` 使用 `posts/工具/IDEA/assets/` 里的文件。同目录的笔记共用这个文件夹。下列写法可直接放在 Markdown 正文里。

```markdown
![操作截图](assets/截图.png)
![操作动图](assets/步骤.gif)
![视频演示](assets/演示.mp4)
[下载手册](assets/使用手册.pdf)
```

图片、GIF 和视频也支持普通链接写法。视频显示播放控件，建议用 MP4（H.264 视频、AAC 音频）或 WebM。PDF 显示带下载标记的链接，由浏览器处理保存。文件名中的空格用 `%20`。

构建时只复制通过上述 Markdown 写法引用的同级附件，保留相对路径。笔记下的 `assets/` 不参与目录生成。项目根目录的 `assets/` 仍用于站点公共资源。公开仓库中的文件即使没有被网页引用也可能被访问，提交前请检查隐私内容。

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
