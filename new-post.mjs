#!/usr/bin/env node
/**
 * 新建一篇文章。
 *
 *   node new-post.mjs "文章标题"
 *   node new-post.mjs "文章标题" --tags 前端,工具 --category 技术
 *
 * 会在 content/posts/ 下生成 YYYY-MM-DD-slug.md 并打印下次该做什么。
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const POSTS = path.join(ROOT, 'content', 'posts');

const pad = (n) => String(n).padStart(2, '0');

function parseArgs(argv) {
  const out = { positional: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      out[arg.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[(i += 1)] : true;
    } else {
      out.positional.push(arg);
    }
  }
  return out;
}

function slugify(title) {
  return (
    String(title)
      .trim()
      .toLowerCase()
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'untitled'
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const title = args.positional.join(' ').trim();

  if (!title) {
    console.error('用法：node new-post.mjs "文章标题" [--tags 前端,工具] [--category 技术]');
    process.exit(1);
  }

  const now = new Date();
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const slug = slugify(title);
  const file = path.join(POSTS, `${date}-${slug}.md`);

  try {
    await fs.access(file);
    console.error(`文件已存在：${path.relative(ROOT, file)}`);
    process.exit(1);
  } catch {
    /* 不存在才继续 */
  }

  const tags = typeof args.tags === 'string' ? args.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const category = typeof args.category === 'string' ? args.category : '';

  const content = `---
title: ${JSON.stringify(title)}
date: ${date} ${time}
tags: [${tags.join(', ')}]
categories: [${category}]
summary: ''
draft: true
---

在这里开始写。

## 小标题

正文。

\`\`\`js
console.log('hello');
\`\`\`
`;

  await fs.mkdir(POSTS, { recursive: true });
  await fs.writeFile(file, content);

  console.log(`\n  已创建  ${path.relative(ROOT, file)}`);
  console.log('  写完把 front matter 里的 draft 改成 false，再执行：');
  console.log('    node build.mjs && node serve.mjs\n');
}

main().catch((err) => {
  console.error('创建失败：', err.message);
  process.exit(1);
});
