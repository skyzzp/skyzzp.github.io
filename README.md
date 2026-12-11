# skyzzp的博客

**Coding、Reading and Life**

记录学习、项目与一些不成熟的想法。

一个**零依赖**的静态博客：用 Markdown 写文章，`node build.mjs` 生成静态页面，推送到 GitHub 后由 GitHub Actions 自动发布到 GitHub Pages。所有页面在构建时就已经是最终的 HTML。

[访问线上博客](https://skyzzp.github.io/)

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
node serve.mjs                      # 本地预览
node serve.mjs --watch              # 预览 + 改完自动刷新（草稿也可见）
node build.mjs                      # 生成 dist/
node check.mjs                      # 检查产物
node new-post.mjs "文章标题" --tags 前端,工具
node publish.mjs                    # 列出草稿，或指定文件发布
node test.mjs                       # 工具函数的自测
```

启动 `--watch` 后打开 **http://127.0.0.1:4000/write** 就是本地写作台：

- 左侧写 Markdown，右侧用和线上完全同一个渲染器实时预览
- 草稿直接可见，不用先改 `draft`
- 图片可以粘贴或拖进来，自动落到这篇文章的资源目录并插入引用
- 自动保存（停止输入约 1 秒），`Ctrl+S` 立即保存，`Ctrl+B` / `Ctrl+I` 加粗斜体
- 点「发布到 GitHub」，会把当前文章和正文引用的文章配图推送到 GitHub 的 main。推送成功才更新草稿状态；GitHub Pages 随后自动部署。写作台只在本地存在，不会进 dist/

## 修改博客内容

- 站点标题、副标题、简介、导航和首页文案在 [blog.config.json](blog.config.json)。
- 博客文章在 [content/posts/](content/posts/)，关于页正文在 [content/pages/about.md](content/pages/about.md)。
- 头像和站点图标分别在 [assets/avatar.svg](assets/avatar.svg) 和 [assets/favicon.svg](assets/favicon.svg)。
- 样式在 [assets/style.css](assets/style.css)，页面模板在 [lib/templates.mjs](lib/templates.mjs)。

## 目录结构

```
my-blog/
├─ blog.config.json          # 站点配置
├─ build.mjs                 # 构建入口：读取内容 → 渲染 → 输出 
├─ serve.mjs                 # 本地预览服务器 + /write 写作台的接口
├─ check.mjs                 # 构建产物自检
├─ test.mjs                  # front matter / 图片等工具函数的自测
├─ new-post.mjs              # 新建草稿
├─ publish.mjs               # 把草稿改为正式文章
├─ lib/
│  ├─ markdown.mjs           # 自己实现的 Markdown 渲染器
│  ├─ highlight.mjs          # 轻量代码高亮
│  ├─ templates.mjs          # 页面模板（首页、文章、归档、标签、关于、404）
│  ├─ frontmatter.mjs        # front matter 解析与局部改写（构建和写作台共用）
│  └─ assets.mjs             # 文章配图的落盘与路径生成
├─ tools/
│  └─ writer.html            # 写作台页面（只由 serve.mjs 提供，不进 dist/）
├─ content/
│  ├─ posts/                 # 文章，一篇一个 .md
│  │  └─ <slug>.assets/      # 这篇文章的配图，构建时复制到 /posts/<slug>/assets/
│  └─ pages/about.md         # 关于页
├─ assets/                   # 样式、脚本、头像、图标（会原样复制到 dist/assets/）
├─ .github/workflows/deploy.yml  # GitHub Pages 自动部署
└─ dist/                     # 构建产物（已 gitignore，由 Actions 生成）
```

## 写文章

两种方式，效果一样：

**用写作台**——`node serve.mjs --watch` 后打开 http://127.0.0.1:4000/write。新建、编辑、插图、预览、发布都在一个页面里完成。

**用编辑器**——在 `content/posts/` 下新建 `YYYY-MM-DD-slug.md`，开头是一段 front matter：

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



## 部署到 GitHub Pages

本仓库的 Pages 发布来源已设为 **GitHub Actions**。推送到 `main` 后，[部署工作流](.github/workflows/deploy.yml) 会构建 `dist/` 并发布到 [线上博客](https://skyzzp.github.io/)。

发布前可以运行 `node build.mjs` 和 `node check.mjs`。提交源文件后运行 `git push`，部署进度可在 [Actions](https://github.com/skyzzp/skyzzp.github.io/actions) 查看。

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
| `node serve.mjs --watch` | 预览 + 内容变化自动重建 + 浏览器自动刷新；写作台在 `/write` |
| `node build.mjs` | 生成 `dist/`（加 `--drafts` 可把草稿也渲染进去） |
| `node check.mjs` | 检查产物里的坏链接、标签未闭合、残留占位符 |
| `node test.mjs` | front matter、图片落盘等工具函数的自测 |
| `node new-post.mjs "标题"` | 新建草稿文章 |
| `node publish.mjs` | 列出待发布草稿；加文件名则发布该篇 |
| `node setup.mjs` | 一次性替换用户名、仓库、邮箱等占位符，并记录 node 路径 |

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
