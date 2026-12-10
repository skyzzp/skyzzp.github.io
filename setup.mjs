#!/usr/bin/env node
/**
 * 一键把占位符换成你自己的信息。
 *
 *   node setup.mjs --user yourname --name "张三" --email hi@example.com
 *   node setup.mjs --user yourname --repo blog     # 项目仓库（地址是 /blog/ 子路径）
 *
 * 不带参数直接运行会进入交互式问答。
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = path.join(ROOT, 'blog.config.json');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

async function ask(question, fallback) {
  const rl = readline.createInterface({ input, output });
  try {
    const answer = (await rl.question(question)).trim();
    return answer || fallback;
  } finally {
    rl.close();
  }
}

async function main() {
  const raw = await fs.readFile(CONFIG, 'utf8');
  const config = JSON.parse(raw);
  const oldAuthor = config.author;

  let user = args.user;
  let name = args.name;
  let email = args.email;
  let repo = args.repo;

  if (!user) {
    console.log('\n  初始化博客配置（直接回车使用括号里的默认值）\n');
    user = await ask('  GitHub 用户名：', 'yourname');
    name = name || (await ask('  显示的名字：', config.author));
    email = email || (await ask('  邮箱（可留空）：', config.email || ''));
    repo = repo || (await ask('  仓库名（用户主页仓库直接回车）：', `${user}.github.io`));
  }

  name = name || config.author;
  email = email || '';
  repo = repo || `${user}.github.io`;

  const isUserSite = repo.toLowerCase() === `${user.toLowerCase()}.github.io`;
  const basePath = isUserSite ? '' : `/${repo}`;
  const siteUrl = isUserSite ? `https://${user}.github.io` : `https://${user}.github.io/${repo}`;

  config.author = name;
  config.email = email;
  config.githubUsername = user;
  config.repository = repo;
  config.siteUrl = siteUrl;
  config.basePath = basePath;
  if (args.title) config.title = args.title;
  else if (!config.title || config.title === '陈同学的博客') config.title = `${name}的博客`;

  config.socials = (config.socials || []).map((s) => {
    if (s.icon === 'github') return { ...s, url: `https://github.com/${user}` };
    if (s.icon === 'mail') return { ...s, url: email ? `mailto:${email}` : 'mailto:you@example.com' };
    return s;
  });

  config.giscus = {
    ...config.giscus,
    repo: `${user}/${repo}`,
  };

  await fs.writeFile(CONFIG, `${JSON.stringify(config, null, 2)}\n`);

  /* 顺手把「关于」页里的署名换掉 */
  const aboutFile = path.join(ROOT, 'content', 'pages', 'about.md');
  try {
    const about = await fs.readFile(aboutFile, 'utf8');
    if (oldAuthor && about.includes(oldAuthor) && oldAuthor !== name) {
      await fs.writeFile(aboutFile, about.split(oldAuthor).join(name));
      console.log(`  已更新 content/pages/about.md 里的署名`);
    }
  } catch {
    /* 关于页还没写就算了 */
  }

  console.log('\n  配置已保存到 blog.config.json');
  console.log(`  作者     ${name}`);
  console.log(`  GitHub   https://github.com/${user}`);
  console.log(`  仓库     ${repo}${isUserSite ? '（用户主页仓库）' : '（项目仓库）'}`);
  console.log(`  网址     ${siteUrl}`);
  console.log(`  子路径   ${basePath || '（无）'}`);
  console.log('\n  下一步：');
  console.log('    1. node build.mjs && node serve.mjs   本地看看效果');
  console.log('    2. 在 GitHub 新建同名仓库并推送 main 分支');
  console.log('    3. 仓库 Settings → Pages → Source 选择 GitHub Actions\n');
}

main().catch((err) => {
  console.error('初始化失败：', err.message);
  process.exit(1);
});
