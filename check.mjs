#!/usr/bin/env node
/**
 * 构建产物自检：标签配平、内部链接、图片、残留模板变量。
 *
 *   node check.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');

/* 与 build.mjs 保持一致：项目仓库会挂在 /<repo>/ 子路径下 */
function detectBase() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'blog.config.json'), 'utf8'));
    let base = String(cfg.basePath || '').trim();
    if (base && !base.startsWith('/')) base = `/${base}`;
    base = base.replace(/\/+$/, '');
    if (!base && cfg.repository) {
      const repo = String(cfg.repository).split('/').pop();
      if (repo && !/\.github\.io$/i.test(repo)) base = `/${repo}`;
    }
    if (process.env.BLOG_BASE_PATH !== undefined) {
      base = String(process.env.BLOG_BASE_PATH).trim().replace(/\/+$/, '');
      if (base && !base.startsWith('/')) base = `/${base}`;
    }
    return base;
  } catch {
    return '';
  }
}

const BASE = detectBase();

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]
  );
}

function exists(p) {
  return fs.existsSync(p);
}

function resolveDist(href) {
  let clean = href.split('#')[0].split('?')[0];
  if (BASE) {
    if (clean === BASE) clean = '/';
    else if (clean.startsWith(`${BASE}/`)) clean = clean.slice(BASE.length);
  }
  let rel = clean.startsWith('/') ? clean.slice(1) : clean;
  rel = rel.replace(/\.\.\//g, '');
  const target = path.join(DIST, rel);
  if (exists(target)) {
    const stat = fs.statSync(target);
    if (stat.isDirectory()) return exists(path.join(target, 'index.html'));
    return true;
  }
  return false;
}

let failures = 0;
const problems = [];

if (!exists(DIST)) {
  console.error('dist/ 不存在，先运行 node build.mjs');
  process.exit(1);
}

const files = walk(DIST).filter((f) => f.endsWith('.html'));

for (const file of files) {
  const rel = path.relative(DIST, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');
  const fail = (msg) => {
    problems.push(`${rel}: ${msg}`);
    failures += 1;
  };

  if (html.includes('${')) fail('存在未替换的模板变量 ${…}');
  if (/="undefined"/.test(html)) fail('属性里出现了 undefined');
  if (!html.trimEnd().endsWith('</html>')) fail('文件没有以 </html> 结尾');
  if (!/<title>/.test(html)) fail('缺少 <title>');

  /* 标签配平（只查结构标签，忽略文档里出现的代码示例） */
  for (const tag of ['div', 'section', 'article', 'main', 'header', 'footer', 'ul', 'li']) {
    const open = (html.match(new RegExp(`<${tag}\\b`, 'gi')) || []).length;
    const close = (html.match(new RegExp(`</${tag}>`, 'gi')) || []).length;
    if (open !== close) fail(`<${tag}> 开合不匹配（${open}/${close}）`);
  }

  /* 内部链接 */
  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const href of links) {
    if (/^(?:https?:|mailto:|data:|#|javascript:)/i.test(href)) continue;
    if (href.includes('${')) continue;
    if (!resolveDist(href)) fail(`链接指向不存在的文件：${href}`);
  }
}

/* XML 文件能否被解析 */
const xmlRoots = { 'feed.xml': '<rss', 'sitemap.xml': '<urlset' };
for (const [name, root] of Object.entries(xmlRoots)) {
  const file = path.join(DIST, name);
  if (!exists(file)) continue;
  const xml = fs.readFileSync(file, 'utf8');
  if (!xml.includes(root)) problems.push(`${name}: 根节点异常`);
}

if (failures) {
  console.error(`\n  自检失败：${failures} 个问题\n`);
  problems.slice(0, 60).forEach((p) => console.error(`  ✗ ${p}`));
  process.exit(1);
}

console.log(`\n  自检通过：${files.length} 个页面，链接与标签均正常\n`);
