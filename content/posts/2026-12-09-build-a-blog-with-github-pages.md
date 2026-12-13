---
title: 用 GitHub Pages 搭一个自己的博客
date: 2026-12-11 20:03
publishedAt: 2026-12-10T22:48:05+08:00
lastPushedAt: 2026-12-11T20:04:02+08:00
tags: [GitHub Pages, 前端, 教程]
categories: [技术]
cover: /assets/github-pages-blog-cover.jpg
summary: 不租服务器、不买域名、低成本，把 Markdown 变成一个有归档、有标签、能全文搜索的静态博客。
draft: false
---

一直想有个自己的角落，于是询问ai，**GitHub Pages + 一个自己写的静态生成器**的方案引入眼帘。整篇教程就是按我实际走过的路写的，从新建仓库到文章上线，不需要租服务器，不需要买域名。

## 为什么选静态博客

动态博客要维护服务器、数据库、备份和安全补丁。博客这种东西，发布之后大部分内容就不会再变了——天生适合"构建时渲染，运行时直接发 HTML"的模式。

> 静态站点不是"没有后端"，而是把后端提前在构建时跑完，把结果直接交给 CDN。

这么做有几个直接好处：

- **快**：首屏几乎没有白屏，没有数据库查询
- **安全**：没有数据库，注入攻击没有落点
- **免费**：GitHub Pages 自带 HTTPS，完全不用花钱
- **可回溯**：整个站点的历史就是 Git 提交记录


## 准备工作

需要提前装好两样东西：

1. **Git**：[git-scm.com](https://git-scm.com) 下载安装，一路默认就行
2. **Node.js**：去 [nodejs.org](https://nodejs.org) 下载 LTS 版，构建脚本用 `node` 运行

然后去 GitHub 注册一个账号（没有的话），仓库名建议直接用 `my-blog` 或者任何你喜欢的名字。

## 目录结构

一个能用的博客，其实只需要这些文件：

```
my-blog/
├── blog.config.json      # 站点配置（标题、作者、描述）
├── build.mjs             # 构建入口，一行命令出静态文件
├── serve.mjs             # 本地预览 + 实时刷新
├── new-post.mjs          # 新建文章草稿
├── publish.mjs           # 把草稿升级成正式发布
├── lib/
│   ├── markdown.mjs      # Markdown → HTML（零依赖）
│   ├── highlight.mjs     # 代码高亮
│   ├── templates.mjs     # 页面模板
│   └── frontmatter.mjs   # 解析和修改文章元信息
├── content/
│   ├── posts/            # 文章，一篇一个 .md 文件
│   └── pages/
│       └── about.md      # 关于页
└── assets/               # 样式、图片、全局脚本
```

整个项目没有 `node_modules`，没有 `npm install`。除了 Node.js 本身，零外部依赖。

## 新建仓库并克隆

在 GitHub 上新建一个空仓库（不要勾选"Initialize this repository"），然后把代码克隆下来：

```bash
git clone https://github.com/你的用户名/my-blog.git
cd my-blog
```

把项目文件全部放进这个目录，然后运行初始化脚本：

```bash
node setup.mjs
```

这一步会让你填博客标题、个人简介、GitHub 用户名等基本信息，写入 `blog.config.json`。

## 配置文件长什么样

`blog.config.json` 管着所有站点级别的配置：

```json
{
  "title": "我的博客",
  "author": "skyzzp",
  "description": "记录技术和生活",
  "baseUrl": "https://skyzzp.github.io/my-blog",
  "postsPerPage": 10,
  "nav": [
    { "label": "文章", "href": "/" },
    { "label": "关于", "href": "/about" }
  ]
}
```

`baseUrl` 要填你实际的 GitHub Pages 地址，格式是 `https://用户名.github.io/仓库名`。如果仓库名就是 `用户名.github.io`，则直接写 `https://用户名.github.io`。

## 写第一篇文章

运行这个命令新建一篇草稿：

```bash
node new-post.mjs
```

它会提示你输入标题，然后在 `content/posts/` 下生成一个带日期前缀的 `.md` 文件，比如 `2026-12-09-my-first-post.md`，并在开头自动填好 front matter：

```yaml
---
title: 我的第一篇文章
date: 2026-12-09 21:30
tags: []
categories: []
summary: ""
draft: true
---
```

`draft: true` 表示草稿——本地预览能看到，构建发布时会跳过。写好之后把这行删掉（或改成 `false`），就会进入正式构建。

如果不想用命令行，也可以运行 `node serve.mjs --watch`，然后打开 `http://127.0.0.1:4000/write` 在浏览器里写——实时预览、图片直接粘贴。

## Front matter 字段说明

front matter 就是每篇文章开头用 `---` 包住的元信息，支持这些字段：

| 字段 | 必填 | 说明 |
|------|------|------|
| `title` | 是 | 文章标题 |
| `date` | 否 | 格式 `YYYY-MM-DD HH:mm`，不填则从文件名猜 |
| `tags` | 否 | 标签列表，格式 `[标签1, 标签2]` |
| `categories` | 否 | 分类列表 |
| `summary` | 否 | 摘要，显示在首页列表和搜索结果 |
| `cover` | 否 | 封面图路径，格式 `/assets/xxx.jpg` |
| `draft` | 否 | `true` 则跳过发布构建 |

只有 `title` 是必填的，其余全部有合理默认值。

## 本地预览

```bash
node serve.mjs --watch
```

启动之后会打印两个地址：

```
预览  →  http://127.0.0.1:4000
写作台 →  http://127.0.0.1:4000/write
```

`--watch` 会监听文件变动，每次保存都自动重新构建并刷新浏览器，不用手动刷页面。草稿在本地也能看到，只有推送到 GitHub 时才会被排除。

## 配置 GitHub Pages

打开 GitHub 仓库页面，进入 **Settings → Pages**，把 Source 选成 **GitHub Actions**，然后在仓库根目录新建 `.github/workflows/deploy.yml`：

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
    environment:
      name: github-pages
      url: ${{ steps.deploy.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: node build.mjs
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - id: deploy
        uses: actions/deploy-pages@v4
```

这个 workflow 在每次推送 `main` 分支时自动触发：拉代码 → 运行 `node build.mjs` → 把 `dist/` 目录发布到 Pages。整个过程大概 1 分钟。

## 发布流程

写完文章之后，标准的发布流程是这样的：

```bash
# 1. 把草稿升级为正式文章
node publish.mjs

# 2. 提交并推送
git add .
git commit -m "新文章：我的第一篇文章"
git push
```

`publish.mjs` 会列出所有草稿，让你选一篇，然后去掉 `draft: true`，自动填入发布时间。

推送之后去 GitHub 的 **Actions** 标签页能看到构建进度。绿色 ✓ 就说明上线了。

---

## 设计风格

搭完架子之后，花时间最多的反而是样式。我想要一个看起来像终端的博客，但不要那种用力过猛的"黑客"风，边上网找找灵感——瞥见了一个Agent：**OpenCode**的官网，眼前一亮，就它了。于是让muse写了当前这版前端。
muse还是很聪明的，有几个小巧思做的挺不错：
- 首页的点状类LED的装饰会随着鼠标的移动而移动
- 首页下拉模拟终端
- 页尾的BLOG四个字母可以拖动转换顺序
- 搜索的背景模糊
> 其实我啥也不会，但是生在好时代了hh，ai的迅猛发展基本上个人软件自由了（）

## 文章撰写
我还让claude帮我跑了一个本地的博客撰写页面方便我来写作。小克的审美真的没得说，就是花钱也是如流水，简直就是一个吞金兽。（但是小克那么可爱，就原谅他吧）

![pasted 20261211T09062](/posts/build-a-blog-with-github-pages/assets/pasted-20261211T09062.png)



---

写博客最难的部分从来不是搭站，而是**持续地写**。工具越简单，坐下来开始写的那一刻阻力就越小。这套流程我自己用着挺顺手的，如果你也在找一个轻量又能完全掌控的方案，可以直接拿去用。
