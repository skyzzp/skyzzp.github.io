# 陈同学的博客

一个**零依赖**的静态博客：用 Markdown 写文章，`node build.mjs` 生成静态页面，推送到 GitHub 后由 GitHub Actions 自动发布到 GitHub Pages。

没有框架、没有 `node_modules`、不需要数据库和服务器；所有页面在构建时就已经是最终的 HTML。

![首页预览](docs/preview.png)

## 特点

- **零依赖**：只用 Node.js 内置模块，`git clone` 后直接就能构建
- **全静态**：首页 / 文章 / 归档 / 标签 / 关于 / 404 / RSS / sitemap / robots 全部预渲染
- **能读也能搜**：自带全文搜索（`search.json` + 前端模糊匹配，支持标题、标签、正文）
- **中文排版友好**：衬线标题、合适的中文行高、代码高亮，暗色主题跟着系统走并可手动切换
- **文章体验**：目录（TOC）、阅读进度条、阅读时长、上一篇 / 下一篇、代码块一键复制
- **部署即推送**：`main` 分支每次 push，GitHub Actions 自动构建并发布

## 快速开始

需要 Node.js 18 或更高版本（不需要 `npm install`）。

```bash
node serve.mjs                      # 本地预览 http://127.0.0.1:4000
node serve.mjs --watch              # 改 content/、assets/ 自动重建
node build.mjs                      # 只构建，输出到 dist/
node check.mjs                      # 自检：坏链接、未闭合标签、残留模板变量
node new-post.mjs "文章标题" --tags 前端,工具   # 新建一篇草稿
```

## 第一次使用，改这几处

1. **`blog.config.json`**：站点标题、副标题、作者、`githubUsername`、`repository`、`siteUrl`、首页文案（`hero`）。全部字段见下方说明。
   也可以运行 `node setup.mjs --user 你的用户名 --name 你的名字` 一次性替换占位符（不带参数会进入交互问答）。
2. **`assets/avatar.svg`**：把里面的图形换成你自己的头像（也可以直接替换成 `avatar.png`，再改配置里的 `avatar` 路径）。
3. **`assets/favicon.svg`**：站点图标。
4. **`content/pages/about.md`**：关于页正文。
5. 删掉 `content/posts/` 里的示例文章，换成你自己的。

## 目录结构

```
my-blog/
├─ blog.config.json          # 站点配置（标题、作者、导航、评论…）
├─ build.mjs                 # 构建入口：读取内容 → 渲染 → 输出 dist/
├─ serve.mjs                 # 本地预览服务器
├─ check.mjs                 # 构建产物自检
├─ new-post.mjs              # 新建文章
├─ lib/
│  ├─ markdown.mjs           # 自己实现的 Markdown 渲染器（GFM 表格、任务列表、代码块…）
│  ├─ highlight.mjs          # 轻量代码高亮
│  └─ templates.mjs          # 页面模板（首页、文章、归档、标签、关于、404）
├─ content/
│  ├─ posts/                 # 文章，一篇一个 .md
│  └─ pages/about.md         # 关于页
├─ assets/                   # 样式、脚本、头像、图标（会原样复制到 dist/assets/）
├─ .github/workflows/deploy.yml  # GitHub Pages 自动部署
└─ dist/                     # 构建产物（已 gitignore，由 Actions 生成）
```

## 写文章

在 `content/posts/` 下新建 `YYYY-MM-DD-slug.md`，开头是一段 front matter：

```markdown
---
title: 文章标题
date: 2026-12-09 21:30
tags: [前端, 教程]
categories: [技术]
summary: 一句话摘要，会显示在列表页、搜索结果和 RSS 里。
draft: false
---

正文……
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 文章标题 |
| `date` | 否 | `YYYY-MM-DD` 或 `YYYY-MM-DD HH:mm`；不写则从文件名取，再不行用文件修改时间 |
| `tags` | 否 | 标签数组，会生成标签页 |
| `categories` | 否 | 分类，显示在文章页顶部 |
| `summary` | 否 | 摘要；不写会自动截取正文开头 |
| `draft` | 否 | `true` 时不会出现在构建结果里 |
| `slug` | 否 | 自定义 URL，默认取文件名去掉日期部分 |

支持常用的 GFM 语法：表格、任务列表、删除线、脚注风格的引用块、行内 HTML（`<details>` 折叠块等），以及 ` ```js ` 围栏代码块（带行号、语言标签和复制按钮）。

## 配置说明（blog.config.json）

| 字段 | 说明 |
| --- | --- |
| `title` / `subtitle` / `description` | 站点标题、副标题、SEO 描述 |
| `author` | 作者名，显示在页脚和文章页 |
| `githubUsername` | GitHub 用户名，用于自动推导站点地址 |
| `repository` | 仓库名。`<user>.github.io` 表示用户主页仓库；其他名字会作为项目子路径 |
| `siteUrl` | 站点完整地址（含 `https://`）。留空时按 `githubUsername` 推导 |
| `basePath` | 子路径，一般留空；项目仓库会自动推导为 `/<repo>`，CI 里也会自动传 |
| `language` | 页面语言，如 `zh-CN` |
| `avatar` | 头像路径，默认 `assets/avatar.svg` |
| `hero` | 首页文案：`eyebrow`、`title`、`desc`；`title` 里可以直接写 `<br>`、`<span class="accent">` 做强调 |
| `nav` | 顶部导航，数组，每项 `{ name, url }` |
| `socials` | 头部 / 页脚图标，每项 `{ name, url, icon }`，`icon` 支持 `github`、`rss`、`mail` |
| `features` | 开关：`search`、`toc`、`readingProgress`、`readingTime` |
| `giscus` | 评论配置：`enabled`、`repo`、`repoId`、`category`、`categoryId`；`enabled: false` 时不显示评论区 |
| `theme` | 主题色与字体，一般不用改 |

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库：
   - 想用 `https://<用户名>.github.io` 直接访问：仓库名必须是 `<用户名>.github.io`；
   - 想用 `https://<用户名>.github.io/<仓库名>/` 访问：仓库名随意。
2. 把本项目推上去（`main` 分支）：

   ```bash
   git init
   git add .
   git commit -m "init blog"
   git branch -M main
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   git push -u origin main
   ```

3. 打开仓库 **Settings → Pages**，把 **Source** 选为 **GitHub Actions**。
4. 之后每次 `git push`，Actions 会自动构建并发布，通常一分钟左右生效。

> 仓库名不是 `<用户名>.github.io` 时，站点在子路径 `/仓库名/` 下。构建脚本会自动处理（CI 通过 `BLOG_BASE_PATH` 传入），不需要手改配置。
>
> 如果你在 `blog.config.json` 里写的 `repository` 与真实仓库不一致也没关系，CI 会以实际仓库名为准。

## 自定义域名

1. 在 **Settings → Pages → Custom domain** 填入域名，并按 GitHub 的提示配置 DNS（`CNAME` 记录指向 `<用户名>.github.io`）。
2. 把 `blog.config.json` 里的 `siteUrl` 改成 `https://你的域名`，`basePath` 留空。
3. 重新 push 一次即可。

## 评论（giscus，可选）

本站用 [giscus](https://giscus.app/) 做评论，基于 GitHub Discussions，免费且无广告：

1. 在 giscus.app 按提示安装 App、选择仓库和 Discussion 分类，拿到 `repo`、`repoId`、`category`、`categoryId`；
2. 填进 `blog.config.json` 的 `giscus` 字段；
3. 重新构建部署。

留空则文章页不渲染评论区。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `node serve.mjs` | 本地预览（默认 4000 端口，可用 `--port 8080`） |
| `node serve.mjs --watch` | 预览 + 监听内容变化自动重建 |
| `node build.mjs` | 生成 `dist/` |
| `node check.mjs` | 检查产物里的坏链接、标签未闭合、残留占位符 |
| `node new-post.mjs "标题"` | 新建草稿文章 |
| `node setup.mjs` | 一次性替换用户名、仓库、邮箱等占位符 |

## 常见问题

**构建出来是 404 / 样式丢失？**
项目仓库必须部署在 `/<仓库名>/` 子路径下。本地构建时脚本会根据 `repository` 自动推导；如果你改过目录结构，请检查 `blog.config.json` 里的 `basePath`。

**中文标题的 URL 很长？**
默认用文件名做 slug（中文会保留）。想要英文 URL，把文件重命名为 `2026-12-09-my-post.md`，或在 front matter 里写 `slug: my-post`。

**草稿不想发布？**
front matter 里保持 `draft: true`，或用 `new-post.mjs` 生成的文章默认就是草稿；改成 `false` 再推送。

**想加图片？**
把图片放进 `content/posts/<文章文件名>.assets/`，正文里写 `![说明](图片名.png)` 即可，构建时会复制到文章目录下。

## 许可

构建脚本、样式与模板可自由使用和修改；`content/` 下的文章版权归作者所有。
