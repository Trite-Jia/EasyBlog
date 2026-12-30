# EasyBlog · 技术手记

新版是独立的 Astro 静态站。现有 Python 博客继续发布在 [原站](https://trite-jia.github.io/EasyBlog/)，首页提供 [新版](https://trite-jia.github.io/EasyBlog/my-blog/) 入口。两站共用仓库根目录的 `posts/`，新版另外读取 `my-blog/src/writing/`。无需数据库，也无需在 GitHub 上运行常驻服务。

## 本地运行

使用 Node.js 24 和 package.json 指定的 pnpm 11。从仓库根目录进入项目。

```powershell
Set-Location my-blog
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 4322
```

浏览器打开 http://127.0.0.1:4322/ 。文章列表在服务启动时扫描。修改笔记或附件后如果没有更新，请重启开发服务。开发模式用本地文本匹配方便即时调试。生产构建使用 Pagefind 中文索引，首次打开搜索才加载索引。在另一个终端进入同一目录可验证生产效果。

```powershell
pnpm check
pnpm build
pnpm preview --host 127.0.0.1 --port 4323
```

默认生产预览为 http://127.0.0.1:4323/ 。若要模拟 GitHub 项目路径，在构建和预览前设置 `$env:BASE_PATH='/EasyBlog/my-blog'`，然后访问 http://127.0.0.1:4323/EasyBlog/my-blog/ 。另开终端即可恢复默认值。

## 修改个人资料与风格

- `src/config.ts` 集中维护站名、署名、简介、导航、GitHub、精选文章 ID 和评论配置。
- `src/style.css` 管理暖白、炭黑、翡翠绿、字体、间距和断点。拉丁字母使用本地 Manrope，代码使用 IBM Plex Mono。中文依次匹配苹方、微软雅黑及思源黑体系列。
- `src/reading.css` 管理文章排版。桌面正文 760px、18px 字号、1.92 行高。手机 17px，目录收进正文前的折叠区。
- `src/components/` 放公共布局、列表、技术插图和笔记树。`scripts/art.mjs` 用固定随机种子绘制山景，运行 `node scripts/art.mjs` 可重新生成两套 SVG。更换品牌时同时替换 `public/logo.svg` 和 `public/og.png`。
- `src/pages/` 定义入口、文章、归档、404、附件和订阅源。`src/ui.ts` 处理主题和搜索，`src/read.ts` 处理章节、复制、图片放大、图表和评论。

## 添加文章

阅读页左侧的「阅读目录」显示当前文档库，右侧「文章目录」显示本文的章节。窄屏时两者可在正文上方展开。点击箭头折叠分支，点击名称阅读。切换文章时会定位当前笔记并保留手动展开的分支。上下篇按目录从上到下排列，先读父文，再读子文，跳过没有正文的分组。思源与新版独立文章各自成树。根目录 `note-order.txt` 中每行写一个相对 posts 的路径，省略 .md，例如 `工具/IDEA/Git`。同级已列出的条目优先，其他条目自然排序。新版独立文章的排序路径加 `writing:` 前缀。

**原有思源流程**。直接将导出的 Markdown 和同目录 assets 放进仓库根目录 `posts/`，两站都会更新。保留同名目录关系，文章列表页可展开「思源笔记目录」，按根目录 `note-order.txt` 的相对路径排序。没有同名 Markdown 的目录只用于展开。树与按时间排序的文章列表相互独立。

**只发布在新版**。在 `my-blog/src/writing/` 增加 UTF-8 编码的 .md 文档。可以分目录。没有元数据时自动使用文件名、目录名和正文开头。需要自定义时参考下例。

```markdown
---
title: 调试一次缓存失效
category: 工程实践
tags: [Docker, 构建]
summary: 逐条比对构建输入，解释缓存失效的原因。
---

## 观察现象

正文从这里开始。

> [!NOTE]
> 保留可复现的最小案例。

![实验截图](assets/result.png)
[实验记录](assets/report.pdf)
```

- 标题可直接用中文。文件的相对路径去掉扩展名即文章 ID，原站笔记额外加 `notes/` 前缀。改文件名会变更链接。不要重复使用相同 ID。精选项在 `profile.featured` 中设置。删除示例后记得替换精选项。
- Markdown 支持表格、脚注、引用、NOTE / TIP / WARNING / IMPORTANT / CAUTION、带语言的围栏代码、行内美元符号公式、双美元符号块公式和 mermaid 围栏。代码块不能识别语言时按普通文本显示。图片、动图、视频及 PDF 放在同级 assets，使用相对路径。PDF 以下载链接显示。推荐使用 MP4 或 WebM。原始 HTML 默认转义，思源表格里的缩进段落和行内代码单独转换。数据库、块引用跳转和自定义样式尚未完整复刻。
- MDX 只在 `src/writing/` 使用，交给 Astro 编译，适合嵌入自己编写的组件。MDX 可执行代码，只提交可信内容。思源笔记优先保留 .md。
- 新版会发布两个文章目录内的所有非隐藏文章，assets 目录跳过扫描。草稿请保留在目录外。附件仅复制引用的媒体文件。阅读时间按每分钟约 440 个源文本字符估算。
- GitHub Actions 使用推送事件时间更新本次修改的文章，推送记录保存在 Actions 缓存中。文件移除后再加入会重新计时。没有事件时间、缓存失效或旧文章缺少记录时，退回 Git 最后提交时间。未提交文件使用本地修改时间。页面日期按北京时间显示。

## 操作与评论

按 Ctrl + K 或 ⌘ + K 搜索，方向键选择，回车打开，Esc 关闭。右上角依次切换跟随系统、浅色、深色。偏好保存在当前浏览器。右侧目录随滚动定位。代码复制需要 HTTPS 或 localhost。Mermaid 仅在包含图表的页面加载。

评论默认关闭。仓库启用 Discussions 后，在 [Giscus 配置页](https://giscus.app/zh-CN) 为目标仓库配置应用和讨论分类，把生成的 repo、repoId、category、categoryId 填入 `src/config.ts`。用 pathname 对应讨论。请勿提交个人访问令牌。

## 发布和验证

1. GitHub Pages 的发布来源选 GitHub Actions。根目录工作流 `.github/workflows/pages.yml` 拉取完整历史，构建原站，构建新版并复制到发布目录的 my-blog 子目录，最终只上传一个 Pages 产物。
2. 提交文章和附件，推送到 main。到 [Actions](https://github.com/Trite-Jia/EasyBlog/actions) 查看 Publish EasyBlog。需要重发可手动运行工作流。不要把 dist 提交进仓库。
3. Cloudflare Pages 或 Vercel 可将项目根设为 my-blog，构建命令用 `pnpm build`，产物目录用 `dist`。把 SITE_URL 设为站点源地址（含协议），BASE_PATH 默认为 /。要读取原站文章，请让构建环境包含父目录、posts 和 Git 历史。只复制 my-blog 可单独构建示例站。
4. 构建生成 `rss.xml`、`sitemap.xml`、`robots.txt` 和 `404.html`。GitHub 子路径使用宿主站点的根级错误页和爬虫规则。新版错误页可直接访问 `/EasyBlog/my-blog/404.html`。
5. `pnpm check` 进行 Astro 和 TypeScript 检查。`pnpm build` 生成静态 HTML 和 Pagefind 索引，再由 `scripts/verify.mjs` 检查站内地址、静态资源和文章数。保留原始示例时可额外设置 `$env:TEST_SAMPLES='1'`，检查公式、图表、MDX、图片和提示框标记。性能评测请针对生产预览运行 Lighthouse。

## 插画再设计参考

现有山景使用仓库内的程序绘制，无需外部图像服务。需要重新绘制横幅时可参考以下提示词。

[IMAGE PROMPT START]
An original panoramic Japanese woodblock-inspired Swiss editorial landscape on warm uncoated ivory paper, muted emerald pine ridges receding in six finely serrated layers into silver-green mist, a tiny solitary ink boat on a calm lake, thin broken horizontal reflections, one pale jade disc behind distant peaks, five birds in flight. Leave the left third completely empty for live typography. Feather the horizon naturally into the paper at both edges. Crisp graphic silhouettes, quiet negative space, subtle printed grain, no letters, no border, no mockup, no watermark --ar 16:9 --v 6 --q 2 --stylize 650
[IMAGE PROMPT END]
