/**
 * 页面模板：把数据拼成 HTML 字符串。
 * 只做拼装与转义，不做 IO，方便单独调整版式。
 */

import { escapeHtml } from './highlight.mjs';

const e = escapeHtml;

/* ------------------------------ 图标 ------------------------------ */
const ICONS = {
  github:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.73.5.99 5.24.99 11.5c0 4.86 3.15 8.98 7.52 10.44.55.1.75-.24.75-.53v-1.86c-3.06.66-3.71-1.3-3.71-1.3-.5-1.28-1.23-1.62-1.23-1.62-1-.69.08-.68.08-.68 1.11.08 1.69 1.15 1.69 1.15.98 1.69 2.58 1.2 3.21.92.1-.72.39-1.2.7-1.48-2.44-.28-5.01-1.23-5.01-5.47 0-1.21.43-2.2 1.14-2.97-.11-.28-.49-1.41.11-2.94 0 0 .93-.3 3.05 1.14a10.5 10.5 0 0 1 5.56 0c2.12-1.44 3.05-1.14 3.05-1.14.6 1.53.22 2.66.11 2.94.71.77 1.14 1.76 1.14 2.97 0 4.25-2.58 5.18-5.03 5.46.4.34.75 1.01.75 2.04v3.02c0 .3.2.64.76.53A11 11 0 0 0 23 11.5C23 5.24 18.27.5 12 .5z"/></svg>',
  rss:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.4" fill="currentColor" stroke="none"/></svg>',
  mail:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
  moon:
    '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun:
    '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  menu:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  arrowUp:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  copy:
    '<svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  check:
    '<svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
};

const socialIcon = (icon) => ICONS[icon] || '';

/* 窗口标题栏：终端风格装饰 */
const windowBar = (label) =>
  `<div class="window-bar" aria-hidden="true"><span class="window-dots"><i></i><i></i><i></i></span><span class="window-title">${e(
    label
  )}</span></div>`;

/* ------------------------------ 骨架 ------------------------------ */

function head(site, opts) {
  const { config } = site;
  const title = opts.title ? `${opts.title} · ${config.title}` : `${config.title} · ${config.subtitle}`;
  const desc = opts.description || config.description;
  const canonical = opts.canonical || site.abs(opts.path || '/');
  const ogType = opts.ogType || 'website';
  const theme = config.theme || {};

  const vars = [];
  if (theme.accent) vars.push(`--accent:${theme.accent}`);
  if (theme.accentDark) vars.push(`--accent-dark:${theme.accentDark}`);
  if (theme.fontSans) vars.push(`--font-sans:${theme.fontSans}`);
  if (theme.fontSerif) vars.push(`--font-serif:${theme.fontSerif}`);
  if (theme.fontMono) vars.push(`--font-mono:${theme.fontMono}`);
  const styleOverride = vars.length
    ? `<style>:root{${vars.join(';')}}html[data-theme="dark"]{${
        theme.accentDark ? `--accent:${theme.accentDark}` : ''
      }}</style>`
    : '';

  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)}</title>
<meta name="description" content="${e(desc)}">
<meta name="author" content="${e(config.author)}">
<link rel="canonical" href="${e(canonical)}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${e(opts.title || config.title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(canonical)}">
<meta property="og:site_name" content="${e(config.title)}">
<meta property="og:locale" content="${config.language.replace('-', '_')}">
${opts.ogImage ? `<meta property="og:image" content="${e(site.abs(opts.ogImage))}">` : ''}
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#fbfbfb">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="${site.url('/assets/favicon.svg')}" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${e(config.title)}" href="${site.url('/feed.xml')}">
<script>(function(){try{var s=localStorage.getItem('blog-theme');var p=(s==='dark'||s==='system')?s:'light';var d=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p;document.documentElement.dataset.theme=d;document.documentElement.dataset.themePref=p;}catch(e){document.documentElement.dataset.theme='light';document.documentElement.dataset.themePref='light';}})();</script>
<link rel="stylesheet" href="${site.url('/assets/style.css')}?v=${site.buildId}">
${styleOverride}
${opts.head || ''}
</head>`;
}

function header(site, active) {
  const { config } = site;
  const nav = (config.nav || [])
    .map((item) => {
      const key = navKey(item.url);
      const cls = key === active ? ' class="is-active"' : '';
      const aria = key === active ? ' aria-current="page"' : '';
      return `<a href="${site.url(item.url)}"${cls}${aria}>${e(item.name)}</a>`;
    })
    .join('');

  const socials = (config.socials || [])
    .map(
      (s) =>
        `<a href="${/^mailto:|^https?:/.test(s.url) ? e(s.url) : site.url(s.url)}" title="${e(s.name)}" aria-label="${e(
          s.name
        )}"${/^https?:/.test(s.url) ? ' target="_blank" rel="noopener"' : ''}>${socialIcon(s.icon)}</a>`
    )
    .join('');

  return `<header class="site-header">
  <div class="header-inner wrap">
    <a class="brand" href="${site.url('/')}">
      <span class="brand-mark" aria-hidden="true">&gt;_</span>
      <span class="brand-text"><span class="brand-name">${e(config.title)}</span><small class="brand-sub">${e(config.subtitle)}</small></span>
    </a>
    <nav class="nav" id="nav" aria-label="主导航">${nav}</nav>
    <div class="header-actions">
      <p class="side-status" aria-hidden="true"><i></i>All systems operational</p>
      ${socials ? `<div class="socials" aria-label="社交链接">${socials}</div>` : ''}
      ${config.features.search ? `<button class="search-trigger" id="search-open" type="button" aria-label="搜索文章">${ICONS.search}<span class="search-trigger-label">搜索</span></button>` : ''}
      <button class="icon-btn" id="theme-toggle" type="button" aria-label="切换主题" aria-pressed="false"><span id="theme-label">◐ Theme · Light</span>${ICONS.moon}${ICONS.sun}</button>
      <button class="icon-btn menu-toggle" id="menu-toggle" type="button" aria-label="菜单" aria-expanded="false">${ICONS.menu}</button>
    </div>
  </div>
</header>`;
}

function footer(site) {
  const { config } = site;
  const year = new Date().getFullYear();
  const buildDate = site.buildDate || new Date().toISOString().slice(0, 10);
  const socials = (config.socials || [])
    .map(
      (s) =>
        `<a href="${/^mailto:|^https?:/.test(s.url) ? e(s.url) : site.url(s.url)}"${
          /^https?:/.test(s.url) ? ' target="_blank" rel="noopener"' : ''
        }>${socialIcon(s.icon)}<span>${e(s.name)}</span></a>`
    )
    .join('');

  return `<footer class="site-footer">
  <div class="footer-wordmark wrap" id="wordmark" aria-hidden="true"><span>B</span><span>L</span><span>O</span><span>G</span></div>
  <div class="footer-inner wrap">
    <div class="footer-copy">
      <p>© ${year} ${e(config.author)} · 用 Markdown 写字</p>
      <p class="footer-meta">构建于 ${e(buildDate)} · ${e(config.footerNote || '零依赖静态生成')}</p>
    </div>
    <div class="footer-links">${socials}</div>
  </div>
</footer>`;
}

function searchModal(site) {
  if (!site.config.features.search) return '';
  return `<div class="search" id="search" hidden>
  <div class="search-backdrop" data-close></div>
  <div class="search-panel" role="dialog" aria-modal="true" aria-label="搜索文章">
    <div class="search-box">
      ${ICONS.search}
      <input id="search-input" type="search" placeholder="搜索标题、标签或正文…" autocomplete="off" spellcheck="false">
      <kbd>Esc</kbd>
    </div>
    <ul class="search-results" id="search-results"></ul>
    <p class="search-hint"><span>↑↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span></p>
  </div>
</div>`;
}

function layout(site, opts) {
  const { config } = site;
  return `<!doctype html>
<html lang="${e(config.language)}">
${head(site, opts)}
<body class="${opts.bodyClass || ''}" data-base="${e(site.base)}">
${opts.beforeMain || ''}
${header(site, opts.active)}
<main class="site-main" id="main">
${opts.content}
</main>
${footer(site)}
<button class="to-top" id="to-top" type="button" aria-label="回到顶部">${ICONS.arrowUp}</button>
${searchModal(site)}
<script src="${site.url('/assets/main.js')}?v=${site.buildId}" defer></script>
</body>
</html>`;
}

/* ------------------------------ 组件 ------------------------------ */

function tagLinks(site, tags, limit) {
  return (tags || [])
    .slice(0, limit || 99)
    .map((t) => `<a href="${site.url(`/tags/${site.tagSlug(t)}/`)}">${e(t)}</a>`)
    .join('');
}

function postCard(site, post, index) {
  const cover = post.cover
    ? `<span class="post-card-thumb" aria-hidden="true"><img src="${site.url(post.cover)}" alt="" loading="lazy" width="200" height="125"></span>`
    : '';
  return `<article class="post-card${post.cover ? ' has-cover' : ''} fade-up" style="--i:${index + 1}">
  <a class="post-card-link" href="${site.url(post.url)}">
    <time class="post-card-date" datetime="${post.displayTime || post.isoDate}">
      <span class="sr-only">${post.dateLabel}</span>
      <span aria-hidden="true">${post.dateShort}</span>
    </time>
    <div class="post-card-main">
      <h3 class="post-card-title">${e(post.title)}</h3>
      ${post.summary ? `<p class="post-card-summary">${e(post.summary)}</p>` : ''}
      <div class="post-card-tags">${(post.tags || [])
        .slice(0, 4)
        .map((t) => `<span>${e(t)}</span>`)
        .join('')}</div>
    </div>
    ${cover}
    <span class="post-card-arrow" aria-hidden="true">→</span>
  </a>
</article>`;
}

/* ------------------------------ 首页 ------------------------------ */

export function renderHome(site, posts) {
  const { config } = site;
  const hero = config.hero || {};
  const latest = posts[0];
  const categoryOf = (post) => (post.categories && post.categories[0]) || config.defaultCategory || '随笔';

  let feed = '';
  if (!posts.length) {
    feed = '<p class="empty-state">还没有文章。运行 <code>node new-post.mjs "标题"</code> 写下第一篇吧。</p>';
  } else {
    let currentYear = '';
    posts.forEach((post, i) => {
      const year = post.isoDate.slice(0, 4);
      if (year !== currentYear) {
        feed += `<h2 class="year-label">${year}</h2>`;
        currentYear = year;
      }
      feed += postCard(site, post, i);
    });
  }

  const feature = latest
    ? `<a class="hero-feature fade-up" style="--i:2" href="${site.url(latest.url)}">
      <div class="hero-feature-bar" aria-hidden="true">
        <span class="window-dots"><i></i><i></i><i></i></span>
        <span class="window-title">latest.md</span>
        <span class="hero-badge"><img src="${site.url(config.avatar)}" alt="" width="22" height="22"><span>最新一篇</span></span>
      </div>
      <div class="hero-feature-media${latest.cover ? ' has-image' : ''}" aria-hidden="true">
        ${
          latest.cover
            ? `<img src="${site.url(latest.cover)}" alt="" loading="lazy" width="640" height="400">`
            : `<span class="hero-feature-cat">${e(categoryOf(latest))}</span>`
        }
      </div>
      <div class="hero-feature-body">
        <p class="hero-feature-meta"><span>${e(categoryOf(latest))}</span><span class="dot"></span><time datetime="${latest.displayTime || latest.isoDate}">${latest.dateShort}</time><span class="dot"></span><span>约 ${latest.readingTime} 分钟</span></p>
        <h2 class="hero-feature-title">${e(latest.title)}</h2>
        <p class="hero-feature-foot"><span>继续阅读</span><span class="arrow" aria-hidden="true">→</span></p>
      </div>
    </a>`
    : `<div class="hero-avatar fade-up" style="--i:2">
      <img src="${site.url(config.avatar)}" alt="${e(config.author)}" width="148" height="148">
    </div>`;

  const content = `<div class="wrap">
  <section class="hero">
    <canvas id="dither" aria-hidden="true"></canvas>
    <div class="hero-text fade-up">
      <p class="hero-eyebrow"><span class="pulse"></span>${e(hero.eyebrow || '最近在写')}</p>
      <h1 class="hero-title">${hero.title || e(config.title)}</h1>
      ${(hero.desc ?? config.description) ? `<p class="hero-desc">${e(hero.desc ?? config.description)}</p>` : ""}
      <div class="hero-meta">
        <span><strong>${site.stats.posts}</strong>篇文章</span>
        <span class="dot"></span>
        <span><strong>${site.stats.tags}</strong>个标签</span>
        ${latest ? `<span class="dot"></span><span>最近更新 <time datetime="${latest.displayTime || latest.isoDate}">${latest.dateShort}</time></span>` : ''}
      </div>
    </div>
    ${feature}
  </section>

  <section class="term-widget" id="blog-term" aria-label="博客终端演示">
    <div class="term-head" aria-hidden="true"><span class="term-tab on">blog</span><span class="term-tab">zsh</span><span class="term-head-hint">Ctrl K 搜索文章</span></div>
    <div class="term-body" id="termBody" aria-live="polite"></div>
    <form class="term-input" id="termForm">
      <span class="prompt" aria-hidden="true">›</span>
      <label class="sr-only" for="termInput">终端输入</label>
      <input id="termInput" type="text" placeholder="输入 help 查看命令，或直接打字试试" autocomplete="off" spellcheck="false">
    </form>
    <p class="term-hint">试试 <b>help</b> · <b>theme</b> · <b>posts</b> · <b>status</b> · <b>clear</b></p>
  </section>

  <section class="feed">
    <div class="feed-head">
      <h2>文章</h2>
      <a href="${site.url('/archive/')}">归档 →</a>
    </div>
    ${feed}
  </section>
</div>`;

  return layout(site, {
    title: '',
    path: '/',
    active: 'home',
    bodyClass: 'page-home',
    content,
  });
}

/* ------------------------------ 文章页 ------------------------------ */

export function renderPost(site, post, prev, next) {
  const { config } = site;
  const showToc = config.features.toc && post.toc;
  const cat = (post.categories && post.categories[0]) || config.defaultCategory || '随笔';

  const navItem = (item, dir) => {
    if (!item) return `<span class="empty" aria-hidden="true"></span>`;
    return `<a href="${site.url(item.url)}" class="${dir}">
      <span class="nav-label">${dir === 'prev' ? '上一篇' : '下一篇'}</span>
      <span class="nav-title">${e(item.title)}</span>
    </a>`;
  };

  const giscus = config.giscus && config.giscus.enabled && config.giscus.repoId
    ? `<div class="comments" id="comments" style="margin-top:48px">
  <script src="https://giscus.app/client.js" data-repo="${e(config.giscus.repo)}" data-repo-id="${e(config.giscus.repoId)}"
    data-category="${e(config.giscus.category)}" data-category-id="${e(config.giscus.categoryId)}"
    data-mapping="${e(config.giscus.mapping)}" data-strict="0" data-reactions-enabled="1" data-emit-metadata="0"
    data-input-position="top" data-theme="${e(config.giscus.theme || 'preferred_color_scheme')}" data-lang="zh-CN"
    data-loading="lazy" crossorigin="anonymous" async></script>
</div>`
    : '';

  const postUrl = site.abs(post.url);
  const postFile = `posts/${post.slug}.md`;
  const postMark = post.cover
    ? `<figure class="post-cover">${windowBar('cover.png')}<img src="${site.url(post.cover)}" alt="" loading="lazy" width="1200" height="630"></figure>`
    : `<div class="post-decor" aria-hidden="true">${windowBar(postFile)}<div class="post-decor-body"><span class="prompt">$</span><span>cat ${e(post.slug)}.md</span><span class="caret"></span></div></div>`;

  const content = `<div class="wrap post-layout">
  <div class="post-main">
    <article class="post fade-up">
      <header class="post-head">
        ${postMark}
        <div class="post-kicker">
          <a href="${site.url('/archive/')}">${post.isoDate.slice(0, 4)}</a>
          <span class="sep">·</span>
          <span>${e(cat)}</span>
          ${post.draft ? '<span class="sep">·</span><span>草稿</span>' : ''}
        </div>
        <h1 class="post-title">${e(post.title)}</h1>
        <div class="post-meta">
          <time datetime="${post.displayTime || post.isoDate}">${post.dateLabel}</time>
          ${config.features.readingTime ? `<span class="sep"></span><span>约 ${post.readingTime} 分钟</span>` : ''}
          ${post.wordCount ? `<span class="sep"></span><span>约 ${post.wordCount} 字</span>` : ''}
        </div>
        ${post.tags && post.tags.length ? `<div class="post-tags">${tagLinks(site, post.tags)}</div>` : ''}
        <span class="post-head-rule" aria-hidden="true"></span>
      </header>
      <div class="post-body prose">${post.html}</div>
      <div class="post-end">
        <span class="post-end-line" aria-hidden="true"></span>
        <span class="post-end-text">// EOF · 感谢读完</span>
        <span class="post-end-line" aria-hidden="true"></span>
      </div>
      <aside class="post-copyright" aria-label="版权声明">
        <p>本文首发于 <a href="${site.url('/')}">${e(config.title)}</a>。</p>
        <p class="post-copyright-link">链接：<a href="${e(postUrl)}">${e(postUrl)}</a>
          <button class="copy-link" type="button" data-copy="${e(postUrl)}" aria-label="复制链接">${ICONS.copy}${ICONS.check}<span class="copy-label">复制链接</span></button>
        </p>
        <p>欢迎转载，注明出处即可。</p>
      </aside>
      ${giscus}
      <nav class="post-nav" aria-label="文章导航">
        ${navItem(prev, 'prev')}
        ${navItem(next, 'next')}
      </nav>
    </article>
  </div>
  ${showToc ? `<aside class="toc-col">${post.toc}</aside>` : ''}
</div>`;

  return layout(site, {
    title: post.title,
    description: post.summary || config.description,
    path: post.url,
    ogType: 'article',
    active: 'home',
    bodyClass: 'page-post',
    beforeMain: config.features.readingProgress ? '<div class="progress-bar" id="progress"></div>' : '',
    head: `<meta property="article:published_time" content="${post.publishedAt || post.isoDate}">${post.displayTime ? `<meta property="article:modified_time" content="${post.displayTime}">` : ''}${
      (post.tags || []).map((t) => `<meta property="article:tag" content="${e(t)}">`).join('')
    }`,
    content,
  });
}

/* ------------------------------ 归档 ------------------------------ */

export function renderArchive(site) {
  const byYear = new Map();
  site.posts.forEach((post) => {
    const y = post.isoDate.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(post);
  });

  let body = '';
  Array.from(byYear.keys())
    .sort((a, b) => b.localeCompare(a))
    .forEach((year) => {
      const items = byYear
        .get(year)
        .map(
          (post) => `<li><a href="${site.url(post.url)}">
      <time datetime="${post.displayTime || post.isoDate}">${post.dateShort}</time>
      <span class="title">${e(post.title)}</span>
      <span class="count">${post.readingTime} 分钟</span>
    </a></li>`
        )
        .join('');
      body += `<section class="archive-year">
    <h2><span class="archive-year-num">${year}</span><span class="archive-year-count">${byYear.get(year).length} 篇</span></h2>
    <ul class="archive-list">${items}</ul>
  </section>`;
    });

  const content = `<div class="wrap">
  <header class="page-head">
    <h1>归档</h1>
    <p>共 ${site.stats.posts} 篇文章，按年份排列。</p>
  </header>
  ${body || '<p class="empty-state">还没有文章。</p>'}
</div>`;

  return layout(site, {
    title: '归档',
    description: `${site.config.title}的全部文章归档`,
    path: '/archive/',
    active: 'archive',
    bodyClass: 'page-archive',
    content,
  });
}

/* ------------------------------ 标签 ------------------------------ */

export function renderTags(site) {
  const chips = site.tags
    .map((t) => {
      const size = t.count >= 4 ? 'tag-chip--lg' : t.count >= 2 ? 'tag-chip--md' : 'tag-chip--sm';
      return `<a class="tag-chip ${size}" href="${site.url(`/tags/${t.slug}/`)}">${e(t.name)}<span class="n">${t.count}</span></a>`;
    })
    .join('');

  const content = `<div class="wrap">
  <header class="page-head">
    <h1>标签</h1>
    <p>${site.tags.length} 个标签，${site.stats.posts} 篇文章。</p>
  </header>
  <div class="tag-cloud">${chips || '<p class="empty-state">还没有标签。</p>'}</div>
</div>`;

  return layout(site, {
    title: '标签',
    description: `${site.config.title}的全部标签`,
    path: '/tags/',
    active: 'tags',
    bodyClass: 'page-tags',
    content,
  });
}

export function renderTag(site, tag, posts) {
  const list = posts
    .map(
      (post) => `<li><a href="${site.url(post.url)}">
      <time datetime="${post.displayTime || post.isoDate}">${post.dateShort}</time>
      <span class="title">${e(post.title)}</span>
      <span class="count">${post.readingTime} 分钟</span>
    </a></li>`
    )
    .join('');

  const content = `<div class="wrap">
  <header class="page-head">
    <h1>#${e(tag.name)}</h1>
    <p>${tag.count} 篇文章 · <a href="${site.url('/tags/')}" style="text-decoration:underline;text-underline-offset:3px">全部标签</a></p>
  </header>
  <section class="tag-posts"><ul class="archive-list">${list}</ul></section>
</div>`;

  return layout(site, {
    title: `#${tag.name}`,
    description: `${site.config.title}中标签为「${tag.name}」的文章`,
    path: `/tags/${tag.slug}/`,
    active: 'tags',
    bodyClass: 'page-tag',
    content,
  });
}

/* ------------------------------ 关于 ------------------------------ */

export function renderAbout(site, page) {
  const { config } = site;
  const about = config.about || {};
  const aboutTags = Array.isArray(about.tags) ? about.tags.filter(Boolean) : [];
  const socials = (config.socials || [])
    .map(
      (s) =>
        `<a class="btn btn-social" href="${/^mailto:|^https?:/.test(s.url) ? e(s.url) : site.url(s.url)}"${
          /^https?:/.test(s.url) ? ' target="_blank" rel="noopener"' : ''
        }>${socialIcon(s.icon)}<span>${e(s.name)}</span></a>`
    )
    .join('');

  const content = `<div class="wrap" style="max-width:760px">
  <header class="page-head">
    <h1>${e(page.title || '关于')}</h1>
    <p>${e(page.subtitle || config.subtitle)}</p>
  </header>
  <div class="about-card">
    <img src="${site.url(config.avatar)}" alt="${e(config.author)}" width="72" height="72">
    <div class="about-card-body">
      <p><strong style="color:var(--text);font-size:1.05rem">${e(config.author)}</strong><br>${e(config.description)}</p>
      <div class="about-actions">${socials}</div>
    </div>
  </div>
  ${aboutTags.length ? `<div class="about-tags">${aboutTags.map((t) => `<span>${e(t)}</span>`).join('')}</div>` : ''}
  <div class="prose">${page.html}</div>
</div>`;

  return layout(site, {
    title: page.title || '关于',
    description: page.summary || config.description,
    path: '/about/',
    active: 'about',
    bodyClass: 'page-about',
    content,
  });
}


export function renderRss(site) {
  const feedUrl = e(site.abs('/feed.xml'));
  const content = `<div class="wrap" style="max-width:760px">
  <header class="page-head">
    <h1>RSS 订阅</h1>
    <p>用 RSS 阅读器接收这个博客的新文章。</p>
  </header>
  <div class="prose">
    <ol>
      <li>复制下方的订阅地址。</li>
      <li>打开你常用的 RSS 阅读器，找到「添加订阅」或「添加订阅源」。</li>
      <li>粘贴地址并确认，之后就能在阅读器里看到博客更新。</li>
    </ol>
    <p><a href="${feedUrl}">${feedUrl}</a>
      <button class="copy-link" type="button" data-copy="${feedUrl}" aria-label="复制订阅地址">${ICONS.copy}${ICONS.check}<span class="copy-label">复制订阅地址</span></button>
    </p>
    <p>直接打开订阅地址时，浏览器可能会显示 XML 或下载文件，这是正常的。</p>
  </div>
</div>`;

  return layout(site, {
    title: 'RSS 订阅',
    description: '如何订阅这个博客的新文章。',
    path: '/rss/',
    content,
  });
}


/* ------------------------------ 404 ------------------------------ */

export function render404(site) {
  const content = `<div class="wrap">
  <div class="error-page">
    <div class="error-code" aria-hidden="true">404</div>
    <h1 style="font-size:1.4rem">这一页走丢了</h1>
    <p class="error-quip">segmentation fault (core dumped)</p>
    <p>链接可能失效，或者文章已经被移动。</p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px">
      <a class="btn" href="${site.url('/')}">回到首页</a>
      ${site.config.features.search ? '<button class="btn" type="button" data-open-search>搜索文章</button>' : ''}
    </div>
  </div>
</div>`;

  return layout(site, {
    title: '404',
    path: '/404.html',
    bodyClass: 'page-404',
    content,
  });
}

/* ------------------------------ 工具 ------------------------------ */

export function navKey(url) {
  if (!url || url === '/') return 'home';
  if (url.startsWith('/archive')) return 'archive';
  if (url.startsWith('/tags')) return 'tags';
  if (url.startsWith('/about')) return 'about';
  return '';
}
