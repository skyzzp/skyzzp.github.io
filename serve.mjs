#!/usr/bin/env node
/**
 * 本地预览服务器（零依赖）。
 *
 *   node serve.mjs            # http://localhost:4000
 *   node serve.mjs --port 8080
 *   node serve.mjs --watch    # 改动 content/ 或 assets/ 时自动重新构建
 */

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const WATCH = process.argv.includes('--watch');

const argPort = process.argv.indexOf('--port');
const startPort = argPort > -1 ? Number(process.argv[argPort + 1]) || 4000 : 4000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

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

let BASE = detectBase();

function build() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'build.mjs')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    child.on('exit', (code) => {
      if (code === 0) BASE = detectBase();
      resolve(code === 0);
    });
  });
}

async function send(res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function handle(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return send(res, 400, 'Bad Request');
  }

  /* 部署在子路径时，本地预览也要能通过 /<repo>/... 访问 */
  if (BASE) pathname = pathname === BASE ? '/' : pathname.startsWith(`${BASE}/`) ? pathname.slice(BASE.length) : '/404.html';

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(DIST, safePath);

  if (!file.startsWith(DIST)) return send(res, 403, 'Forbidden');

  const tryFile = async (candidate) => {
    try {
      const stat = await fsp.stat(candidate);
      if (stat.isFile()) return candidate;
      if (stat.isDirectory()) {
        const index = path.join(candidate, 'index.html');
        if (fs.existsSync(index)) return index;
      }
    } catch {
      /* ignore */
    }
    return null;
  };

  let found = await tryFile(file);
  if (!found && !path.extname(file)) found = await tryFile(path.join(file, 'index.html'));

  if (!found || pathname === '/404.html') {
    const notFound = path.join(DIST, '404.html');
    const body = fs.existsSync(notFound) ? await fsp.readFile(notFound) : '404 Not Found';
    return send(res, 404, body, 'text/html; charset=utf-8');
  }

  const body = await fsp.readFile(found);
  const type = MIME[path.extname(found).toLowerCase()] || 'application/octet-stream';
  return send(res, 200, body, type);
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.log('  dist/ 不存在，先构建一次…');
    await build();
  }

  let port = startPort;
  const server = http.createServer(handle);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < startPort + 20) {
      port += 1;
      setTimeout(() => server.listen(port, '127.0.0.1'), 60);
    } else {
      console.error('启动失败：', err.message);
      process.exit(1);
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`\n  预览地址  http://127.0.0.1:${port}\n  按 Ctrl+C 停止\n`);
    if (WATCH) console.log('  监听中：content/ 与 assets/ 的改动会自动重建\n');
  });

  if (WATCH) {
    let timer = null;
    const trigger = (dir) => {
      fs.watch(dir, { recursive: true }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => build(), 120);
      });
    };
    ['content', 'assets', 'lib'].forEach((dir) => {
      const full = path.join(ROOT, dir);
      if (fs.existsSync(full)) {
        try {
          trigger(full);
        } catch {
          console.log(`  （${dir}/ 不支持递归监听，修改后可手动重启）`);
        }
      }
    });
    fs.watch(path.join(ROOT, 'blog.config.json'), () => {
      clearTimeout(timer);
      timer = setTimeout(() => build(), 120);
    });
  }
}

main();
