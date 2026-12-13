#!/usr/bin/env node
/**
 * 构建脚本：把 content/ 里的 Markdown 编译成 dist/ 里的静态站点。
 * 用法：node build.mjs [--drafts]
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { htmlToText, stripInline } from './lib/markdown.mjs';
import { renderLabeledMarkdown } from './lib/link-labels.mjs';
import { displayPublicationParts, publicationParts } from './lib/publication-date.mjs';
import * as T from './lib/templates.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const CONTENT = path.join(ROOT, 'content');
const RESOLVE_LINK_TITLES = process.env.BLOG_RESOLVE_LINK_TITLES === '1';
const INCLUDE_DRAFTS = process.argv.includes('--drafts');

/* ------------------------------------------------------------------ */
/* 小工具                                                              */
/* ------------------------------------------------------------------ */

const pad = (n) => String(n).padStart(2, '0');
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);

async function readJSON(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function write(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  const entries = await fs.readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) await copyDir(src, dest);
    else await fs.copyFile(src, dest);
  }
}

/* ------------------------------------------------------------------ */
/* Front matter                                                        */
/* ------------------------------------------------------------------ */

function parseScalar(raw) {
  let value = String(raw).trim();
  if (!value) return '';
  if (value.startsWith('"') && value.endsWith('"') && value.length > 1) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1);
  }
  if (value.startsWith('[') && value.endsWith(']')) {
    return value
      .slice(1, -1)
      .split(',')
      .map((s) => parseScalar(s))
      .filter((s) => s !== '');
  }
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  return value;
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: raw };
  const data = {};
  let key = null;
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const item = line.match(/^\s*-\s+(.*)$/);
    if (item && key) {
      if (!Array.isArray(data[key])) data[key] = data[key] ? [data[key]] : [];
      data[key].push(parseScalar(item[1]));
      continue;
    }
    const kv = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    key = kv[1];
    const value = kv[2].trim();
    data[key] = value === '' ? [] : parseScalar(value);
  }
  return { data, body: raw.slice(match[0].length) };
}

function parseDate(value) {
  const text = String(value || '').trim();
  const m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  return {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    hh: Number(m[4] || 0),
    mm: Number(m[5] || 0),
  };
}

/* ------------------------------------------------------------------ */
/* 内容加载                                                            */
/* ------------------------------------------------------------------ */

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g;

function readingTime(text) {
  const cjk = (text.match(CJK_RE) || []).length;
  const latin = text.replace(CJK_RE, ' ').split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
  return Math.max(1, Math.round(cjk / 380 + latin / 220));
}

function tagSlug(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[\\/:*?"<>|#%\s]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tag';
}

async function loadPosts(site) {
  const dir = path.join(CONTENT, 'posts');
  if (!(await exists(dir))) return [];
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.md'));
  const posts = [];

  for (const file of files) {
    const full = path.join(dir, file);
    const raw = await fs.readFile(full, 'utf8');
    const { data, body } = parseFrontMatter(raw);
    if (data.draft === true && !INCLUDE_DRAFTS) continue;

    const stem = file.replace(/\.md$/, '');
    const slug = String(data.slug || stem.replace(/^\d{4}-\d{2}-\d{2}-/, '')).trim();

    const published = publicationParts(data.publishedAt);
    const shown = displayPublicationParts(data);
    let date = shown || parseDate(data.date);
    if (!date) {
      const fromName = stem.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (fromName) date = { y: +fromName[1], mo: +fromName[2], d: +fromName[3], hh: 0, mm: 0 };
    }
    if (!date) {
      const stat = await fs.stat(full);
      const dt = new Date(stat.mtime);
      date = { y: dt.getFullYear(), mo: dt.getMonth() + 1, d: dt.getDate(), hh: 0, mm: 0 };
    }

    const title = String(data.title || slug);
    const tags = (Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : []).map((t) => String(t).trim()).filter(Boolean);
    const categories = Array.isArray(data.categories)
      ? data.categories.map(String)
      : data.categories
        ? [String(data.categories)]
        : [];

    const rendered = await renderLabeledMarkdown(body, {
      network: RESOLVE_LINK_TITLES && data.draft !== true,
      resolveUrl: (u) => site.url(u),
    });

    const visibleTime = shown ? ' ' + pad(shown.hh) + ':' + pad(shown.mm) : '';
    const plain = htmlToText(rendered.html);
    const wordCount = plain.replace(/\s/g, '').length;
    let summary = data.summary ? String(data.summary) : '';
    if (!summary) {
      const firstPara = rendered.html.match(/<p>([\s\S]*?)<\/p>/);
      summary = firstPara ? htmlToText(firstPara[1]) : '';
    }
    if (summary.length > 120) summary = `${summary.slice(0, 118).trim()}…`;

    posts.push({
      title,
      slug,
      url: `/posts/${encodeURIComponent(slug)}/`,
      isoDate: `${date.y}-${pad(date.mo)}-${pad(date.d)}`,
      publishedAt: published?.iso || null,
      displayTime: shown?.iso || null,
      dateLabel: `${date.y} 年 ${date.mo} 月 ${date.d} 日${visibleTime}`,
      dateShort: `${pad(date.mo)}-${pad(date.d)}`,
      sortKey: (date.y * 100000000 + date.mo * 1000000 + date.d * 10000 + date.hh * 100 + date.mm) * 100 + (date.ss || 0),
      tags,
      categories,
      summary: stripInline(summary),
      html: rendered.html,
      toc: rendered.toc,
      headings: rendered.headings,
      plain,
      readingTime: readingTime(plain),
      wordCount,
      draft: data.draft === true,
      cover: data.cover || '',
    });
  }

  posts.sort((a, b) => b.sortKey - a.sortKey || a.title.localeCompare(b.title, 'zh'));
  return posts;
}

async function loadPage(site, name) {
  const file = path.join(CONTENT, 'pages', `${name}.md`);
  if (!(await exists(file))) return null;
  const raw = await fs.readFile(file, 'utf8');
  const { data, body } = parseFrontMatter(raw);
  const rendered = await renderLabeledMarkdown(body, { network: RESOLVE_LINK_TITLES && data.draft !== true, resolveUrl: (u) => site.url(u) });
  return {
    title: data.title ? String(data.title) : name,
    subtitle: data.subtitle ? String(data.subtitle) : '',
    summary: data.summary ? String(data.summary) : '',
    html: rendered.html,
  };
}

/* ------------------------------------------------------------------ */
/* 入口                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  const config = await readJSON(path.join(ROOT, 'blog.config.json'));
  const now = new Date();
  const buildDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  let base = String(config.basePath || '').trim();
  if (base && !base.startsWith('/')) base = `/${base}`;
  base = base.replace(/\/+$/, '');

  /* 项目仓库（非 <user>.github.io）默认挂在 /<repo>/ 子路径下 */
  if (!base && config.repository) {
    const repo = String(config.repository).split('/').pop();
    if (repo && !/\.github\.io$/i.test(repo)) base = `/${repo}`;
  }

  /* 部署到 GitHub Pages 时由 Actions 注入，自动适配「项目仓库」的子路径 */
  if (process.env.BLOG_BASE_PATH !== undefined) {
    base = String(process.env.BLOG_BASE_PATH).trim().replace(/\/+$/, '');
    if (base && !base.startsWith('/')) base = `/${base}`;
  }

  let siteUrl = String(config.siteUrl || '').replace(/\/+$/, '');
  if (process.env.BLOG_SITE_URL) siteUrl = String(process.env.BLOG_SITE_URL).replace(/\/+$/, '');
  if (!siteUrl && config.githubUsername) siteUrl = `https://${config.githubUsername}.github.io`;

  let origin = '';
  if (siteUrl) {
    try {
      origin = new URL(siteUrl).origin;
    } catch {
      origin = '';
    }
  }

  const site = {
    config,
    base,
    buildId: '',
    buildDate,
    posts: [],
    tags: [],
    stats: { posts: 0, tags: 0, words: 0 },
    url(p) {
      let target = p || '/';
      if (/^(?:[a-z]+:)?\/\//i.test(target) || target.startsWith('mailto:')) return target;
      if (!target.startsWith('/')) target = `/${target}`;
      if (!base) return target;
      return target === '/' ? `${base}/` : `${base}${target}`;
    },
    abs(p) {
      const rel = site.url(p);
      if (/^[a-z]+:/i.test(rel)) return rel;
      if (!origin) return rel;
      return `${origin}${rel}`;
    },
    tagSlug,
  };

  site.posts = await loadPosts(site);

  /* 标签汇总 */
  const tagMap = new Map();
  for (const post of site.posts) {
    for (const name of post.tags) {
      const slug = tagSlug(name);
      const item = tagMap.get(slug) || { name, slug, count: 0, posts: [] };
      item.count += 1;
      item.posts.push(post);
      tagMap.set(slug, item);
    }
  }
  site.tags = Array.from(tagMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
  site.stats.posts = site.posts.length;
  site.stats.tags = site.tags.length;
  site.stats.words = site.posts.reduce((sum, p) => sum + p.plain.length, 0);

  /* 构建号：用样式与脚本内容做缓存戳 */
  const css = await fs.readFile(path.join(ROOT, 'assets', 'style.css'), 'utf8');
  const js = await fs.readFile(path.join(ROOT, 'assets', 'main.js'), 'utf8');
  site.buildId = sha1(css + js);

  /* 清理输出目录 */
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  const written = [];

  const emit = async (relPath, html) => {
    const file = path.join(DIST, relPath);
    await write(file, html);
    written.push({ path: relPath, size: Buffer.byteLength(html) });
  };

  /* 页面 */
  await emit('index.html', T.renderHome(site, site.posts));

  site.posts.forEach((post, index) => {
    const prev = site.posts[index + 1] || null; // 更早
    const next = site.posts[index - 1] || null; // 更新
    emit(path.join('posts', post.slug, 'index.html'), T.renderPost(site, post, prev, next));
  });

  await emit(path.join('archive', 'index.html'), T.renderArchive(site));
  await emit(path.join('tags', 'index.html'), T.renderTags(site));

  for (const tag of site.tags) {
    await emit(path.join('tags', tag.slug, 'index.html'), T.renderTag(site, tag, tag.posts));
  }

  const about = await loadPage(site, 'about');
  if (about) await emit(path.join('about', 'index.html'), T.renderAbout(site, about));

  await emit(path.join('rss', 'index.html'), T.renderRss(site));
  await emit('404.html', T.render404(site));

  /* 搜索索引 */
  const search = site.posts.map((p) => ({
    title: p.title,
    url: p.url,
    date: p.dateShort,
    tags: p.tags,
    text: p.plain.slice(0, 600),
  }));
  await emit('search.json', JSON.stringify(search));

  /* RSS */
  const feedItems = site.posts
    .slice(0, 20)
    .map(
      (p) => `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${site.abs(p.url)}</link>
      <guid isPermaLink="true">${site.abs(p.url)}</guid>
      <pubDate>${new Date(p.displayTime || `${p.isoDate}T08:00:00+08:00`).toUTCString()}</pubDate>
      <description>${escapeXml(p.summary)}</description>
    </item>`
    )
    .join('\n');

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(config.title)}</title>
    <link>${site.abs('/')}</link>
    <description>${escapeXml(config.description)}</description>
    <language>${config.language}</language>
    <atom:link href="${site.abs('/feed.xml')}" rel="self" type="application/rss+xml"/>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${feedItems}
  </channel>
</rss>
`;
  await emit('feed.xml', feed);

  /* Sitemap */
  const urls = [`${site.abs('/')}`, `${site.abs('/archive/')}`, `${site.abs('/tags/')}`]
    .concat(site.tags.map((t) => site.abs(`/tags/${t.slug}/`)))
    .concat(site.posts.map((p) => site.abs(p.url)))
    .concat(about ? [site.abs('/about/')] : [])
    .concat(site.abs('/rss/'));

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((u, i) => {
    const post = site.posts.find((p) => site.abs(p.url) === u);
    const lastmod = post ? post.isoDate : new Date().toISOString().slice(0, 10);
    return `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod></url>`;
  })
  .join('\n')}
</urlset>
`;
  await emit('sitemap.xml', sitemap);

  await emit('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.abs('/sitemap.xml')}\n`);

  /* 静态资源与图片 */
  await copyDir(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));

  /* 文章自带的图片目录：content/posts/<slug>.assets/ -> /posts/<slug>/assets/ */
  for (const post of site.posts) {
    const src = path.join(CONTENT, 'posts', `${post.slug}.assets`);
    if (await exists(src)) {
      await copyDir(src, path.join(DIST, 'posts', post.slug, 'assets'));
    }
  }

  await write(path.join(DIST, '.nojekyll'), '');

  /* 输出报告 */
  const total = written.reduce((sum, f) => sum + f.size, 0);
  const ms = Date.now() - started;
  const lines = [
    '',
    `  博客构建完成  ${site.buildId}`,
    `  ----------------------------------------`,
    `  文章      ${site.posts.length}`,
    `  标签      ${site.tags.length}`,
    `  页面文件  ${written.length}`,
    `  输出体积  ${(total / 1024).toFixed(1)} KB`,
    `  耗时      ${ms} ms`,
    `  本地预览  node serve.mjs`,
    '',
  ];
  console.log(lines.join('\n'));

  return site;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

main().catch((err) => {
  console.error('\n构建失败：', err);
  process.exit(1);
});
