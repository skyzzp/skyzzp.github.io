---
title: 用 GitHub Pages 搭一个自己的博客
date: 2026-12-09 21:30
tags: [GitHub Pages, 前端, 教程]
categories: [技术]
cover: /assets/github-pages-blog-cover.jpg
summary: 不租服务器、不买域名、零成本，把 Markdown 变成一个有归档、有标签、能全文搜索的静态博客。
---

一直想有个自己的角落，不用被平台的排版和算法推着走。折腾了一个周末，最后落地的方案比想象中简单：**GitHub Pages + 一个自己写的静态生成器**。

## 为什么是静态站点

动态博客需要服务器、数据库、备份和补丁。而博客这种东西，大部分页面在发布之后就再也不会变了——它天生适合预渲染成静态文件。

> 静态站点不是"没有后端"，而是把后端提前在构建时跑完，然后把结果直接交给 CDN。

好处很直接：

- 打开速度快，首屏几乎没有白屏时间
- 没有数据库，也就没有备份和注入攻击
- 托管免费，GitHub Pages 自带 HTTPS
- 整个站点的历史就是 Git 提交记录，随时可以回到任意一版

代价是评论、点赞这类交互要另想办法。我选择先不装评论，把写作这件事变得足够轻。

## 目录结构

一个能用的博客，其实只需要这些东西：

```
my-blog/
├── blog.config.json      # 站点配置
├── build.mjs             # 构建入口
├── lib/
│   ├── markdown.mjs      # Markdown -> HTML
│   ├── highlight.mjs     # 代码高亮
│   └── templates.mjs     # 页面模板
├── content/
│   ├── posts/            # 文章，一篇一个 .md
│   └── pages/about.md    # 关于页
└── assets/               # 样式、脚本、图片
```

构建脚本把所有 `content/posts/*.md` 读进来，解析开头的 front matter，渲染成 HTML，再套上统一的页面模板，输出到 `dist/`。

## Front matter 怎么写

每篇文章开头用两行 `---` 包住一段 YAML：

```yaml
---
title: 文章标题
date: 2026-12-09 21:30
tags: [前端, 教程]
categories: [技术]
summary: 一句话摘要，会显示在列表和搜索结果里。
draft: false
---
```

只有 `title` 是必填的。日期不写会从文件名 `2026-12-09-xxx.md` 里猜，再猜不到就用文件的修改时间，所以不会出现"没日期就报错"的情况。

## 部署只需要一个 workflow

关键的一步是让 GitHub Actions 在每次 push 之后自动构建并发布：

```yaml title=".github/workflows/deploy.yml"
name: Deploy

on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: node build.mjs
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
```

然后在仓库的 **Settings → Pages** 里把 Source 选成 **GitHub Actions**。之后每次 `git push`，一分钟左右新文章就上线了。

| 方案 | 成本 | 维护 | 适合 |
| --- | --- | --- | --- |
| 静态博客 | 免费 | 几乎为零 | 写作、笔记、作品集 |
| 云服务器 + 动态博客 | 几十元/月 | 需要持续打补丁 | 需要评论、会员 |
| 博客平台 | 免费 | 平台说了算 | 只想写、不想折腾 |

## 顺手的细节

<details>
<summary>为什么不用现成的框架？</summary>

Hexo、Hugo、Astro 都很好。但我想搞清楚"一篇文章从 Markdown 到 HTML 到底经过了什么"，而且零依赖的项目在 CI 里永远不会因为依赖装不上而挂掉。

</details>

<details>
<summary>中文排版要注意什么？</summary>

正文用 1.9 的行高、段间距略大于行距、标题用衬线体、正文用无衬线体。这些细节比配色更能决定"读起来累不累"。

</details>

写博客最难的部分从来不是搭站，而是**持续地写**。工具越简单，开始写的那一刻阻力就越小。
