/**
 * 零依赖 Markdown 渲染器
 * ------------------------------------------------------------------
 * 块级：围栏代码块、ATX/Setext 标题、段落、引用、有序/无序/任务列表、
 *       表格、分割线、原始 HTML 块（含 <details>）。
 * 行内：粗体、斜体、删除线、高亮、行内代码、图片、链接、自动链接、换行。
 */

import { escapeHtml, highlightCode } from './highlight.mjs';

const CJK = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/;
const PH = /\u0000(\d+)\u0000/g;

const INLINE_TAG_SRC =
  'a|abbr|b|strong|i|em|u|s|del|ins|mark|code|kbd|sub|sup|br|span|small|img|input|label|button|svg|path|g|use|video|audio|source|iframe';

const BLOCK_TAGS = new Set(
  ('address article aside blockquote details dialog div dl fieldset figcaption figure footer form ' +
    'h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tbody td tfoot th thead tr ul ' +
    'video iframe script style canvas template').split(' ')
);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isBlank = (line) => /^\s*$/.test(line);
const indentOf = (line) => line.match(/^ */)[0].length;

/** 生成不重复的标题 id，保留中文 */
export function slugify(text, used = new Set()) {
  let base = String(text)
    .replace(/<[^>]*>/g, '')
    .replace(/[`*_~[\]]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!base) base = 'section';
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

/* ------------------------------------------------------------------ */
/* 行内渲染                                                             */
/* ------------------------------------------------------------------ */

// Bare links are matched on already-escaped HTML; keep entities intact in href and text.
const BARE_URL = /\u0000(\d+)\u0000|(?<![A-Za-z0-9_@/.-])https?:\/\/(?:(?!&(?:lt|gt|quot|#39);)[^\s\u0000\u0001<>"'，。！？；：、（）【】《》〈〉「」『』“”‘’])+/gi;

function splitBareUrl(candidate) {
  const balance = { ')': 0, ']': 0, '}': 0 };
  const closer = { '(': ')', '[': ']', '{': '}' };
  for (const ch of candidate) {
    if (closer[ch]) balance[closer[ch]]++;
    else if (ch in balance) balance[ch]--;
  }
  let end = candidate.length;
  while (end > 0) {
    const ch = candidate[end - 1];
    if (ch in balance && balance[ch] < 0) balance[ch]++;
    else if (!/[.,:;!?*~]/.test(ch) || (ch === ';' && candidate.slice(end - 5, end) === '&amp;')) break;
    end--;
  }
  return [candidate.slice(0, end), candidate.slice(end)];
}

function autolinkBare(s, store, keep, labelFor) {
  const protectedTags = new Set();
  return s.replace(BARE_URL, (match, idx) => {
    if (idx !== undefined) {
      const tag = /^<(\/?)(a|code|kbd)(?=[\s/>])[^>]*>$/i.exec(store[Number(idx)] ?? '');
      if (tag) {
        const name = tag[2].toLowerCase();
        if (tag[1]) protectedTags.delete(name);
        else if (!tag[0].endsWith('/>')) protectedTags.add(name);
      }
      return match;
    }
    if (protectedTags.size) return match;
    const [url, suffix] = splitBareUrl(match);
    try {
      const parsed = new URL(url.replace(/&amp;/g, '&'));
      if (!parsed.hostname || parsed.username || parsed.password) return match;
    } catch {
      return match;
    }
    const label = labelFor ? escapeHtml(labelFor(url.replace(/&amp;/g, '&'))) : url;
    return keep('<a class="external bare-link" href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>') + suffix;
  });
}

function renderInline(input, ctx) {
  const store = [];
  const keep = (html) => `\u0000${store.push(html) - 1}\u0000`;
  const resolve = ctx.resolveUrl;

  let s = String(input).replace(/\u0000/g, '');

  // 1. 反斜杠转义
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!~=>|])/g, (_, ch) => keep(escapeHtml(ch)));

  // 2. 行内代码
  s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, ticks, code) => {
    const cleaned = code.replace(/^ (.*) $/, '$1');
    return keep(`<code class="inline-code">${escapeHtml(cleaned)}</code>`);
  });

  // 3. 自动链接
  s = s.replace(/<((?:https?:\/\/|mailto:)[^<>\s]+)>/g, (_, url) =>
    keep(
      `<a class="external" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
        url.replace(/^mailto:/, '')
      )}</a>`
    )
  );

  // 4. 白名单内的原始行内 HTML
  s = s.replace(new RegExp(`</?(?:${INLINE_TAG_SRC})\\b[^<>]*?/?>`, 'gi'), (tag) => keep(tag));

  // 5. 其余全部转义
  s = escapeHtml(s);

  // 6. 图片
  s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, alt, src, title) => {
    const href = /^(?:https?:)?\/\//.test(src) ? src : resolve(src);
    return keep(
      `<img src="${escapeHtml(href)}" alt="${escapeHtml(alt)}"${
        title ? ` title="${escapeHtml(title)}"` : ''
      } loading="lazy" class="md-img">`
    );
  });

  // 7. 链接
  s = s.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, text, href, title) => {
    const external = /^(?:https?:)?\/\//.test(href);
    const target = external ? href : resolve(href);
    return keep(
      `<a href="${escapeHtml(target)}"${title ? ` title="${escapeHtml(title)}"` : ''}${
        external ? ' class="external" target="_blank" rel="noopener noreferrer"' : ''
      }>${text}</a>`
    );
  });

  // 自动识别裸网址；已有 Markdown 链接和代码已替换为占位符。
  s = autolinkBare(s, store, keep, ctx.bareLabel);

  // 8. 强调
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  s = s.replace(/==(?=\S)([\s\S]*?\S)==/g, '<mark>$1</mark>');
  s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(?<![\w*])\*(?![\s*])([\s\S]*?[^\s*])\*(?![\w*])/g, '<em>$1</em>');
  s = s.replace(/(?<![\w])_(?![\s_])([\s\S]*?[^\s_])_(?![\w])/g, '<em>$1</em>');

  // 9. 硬换行
  s = s.replace(/\u0001/g, '<br>');

  // 10. 还原占位
  s = s.replace(PH, (_, idx) => store[Number(idx)] ?? '');
  return s;
}

/** 去掉行内标记，得到纯文本（用于摘要、搜索、slug） */
export function stripInline(raw) {
  return String(raw)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();
}

/** 把 HTML 压成纯文本 */
export function htmlToText(html) {
  return String(html)
    .replace(/<pre[\s\S]*?<\/pre>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/* 代码块                                                               */
/* ------------------------------------------------------------------ */

const COPY_ICON =
  '<svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
const CHECK_ICON =
  '<svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';

export function renderCodeBlock(code, lang, title) {
  const lines = highlightCode(code, lang);
  const numbered = lines.length >= 4;
  const body = lines.map((line) => `<span class="cl">${line}</span>`).join('');
  const label = title || lang || 'text';
  return (
    `<figure class="code-block" data-lang="${escapeHtml(lang || 'text')}">` +
    `<div class="code-head"><span class="code-lang">${escapeHtml(label)}</span>` +
    `<button class="code-copy" type="button" aria-label="复制代码">${COPY_ICON}${CHECK_ICON}<span class="copy-label">复制</span></button></div>` +
    `<pre class="code-pre${numbered ? ' is-numbered' : ''}"><code>${body}</code></pre>` +
    `</figure>`
  );
}

/* ------------------------------------------------------------------ */
/* 块级解析                                                             */
/* ------------------------------------------------------------------ */

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[ \t]*(.*)$/;
const ATX_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const HR_RE = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const LIST_RE = /^( *)([-+*]|\d{1,9}[.)])( +)(.*)$/;
const TABLE_SEP_RE = /^ {0,3}\|?[ \t]*:?-{1,}:?[ \t]*(?:\|[ \t]*:?-{1,}:?[ \t]*)*\|?[ \t]*$/;

function interruptsParagraph(line) {
  return (
    ATX_RE.test(line) ||
    FENCE_RE.test(line) ||
    HR_RE.test(line) ||
    /^ {0,3}>/.test(line) ||
    /^ {0,3}([-+*]|\d{1,9}[.)])[ \t]+/.test(line) ||
    /^ {0,3}<!--/.test(line) ||
    /^ {0,3}<(?:details|div|table|figure|section|iframe|video|img|p|ul|ol|dl|h[1-6]|script|style)\b/i.test(line)
  );
}

function isTableSeparator(line) {
  return line.includes('-') && TABLE_SEP_RE.test(line);
}

function parseTableRow(row) {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function joinParagraph(parts) {
  let out = '';
  parts.forEach((part, index) => {
    const hard = /(?: {2,}|\\)$/.test(part);
    const text = part.replace(/(?: {2,}|\\)$/, '');
    if (index === 0) {
      out = text;
    } else {
      const prevChar = out.slice(-1);
      const nextChar = text.charAt(0);
      if (prevChar !== '\u0001') {
        out += CJK.test(prevChar) && CJK.test(nextChar) ? '' : ' ';
      }
      out += text;
    }
    if (hard) out += '\u0001';
  });
  return out;
}

function headingHtml(level, rawText, ctx) {
  const id = slugify(rawText, ctx.used);
  const textHtml = renderInline(rawText, ctx);
  ctx.headings.push({ level, id, text: stripInline(rawText), textHtml });
  return `<h${level} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${textHtml}</h${level}>`;
}

function hasBlockStart(body) {
  return body
    .split('\n')
    .some((l) => ATX_RE.test(l) || FENCE_RE.test(l) || /^ *>/.test(l) || /^ *([-+*]|\d+[.)])[ \t]+/.test(l));
}

function parseList(lines, start, ctx) {
  const first = lines[start].match(LIST_RE);
  const baseIndent = first[1].length;
  const ordered = /^\d/.test(first[2]);
  const markerWidth = first[2].length + first[3].length;

  const items = [];
  let loose = false;
  let i = start;

  const sameType = (marker) => /^\d/.test(marker) === ordered;

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      let j = i;
      while (j < lines.length && isBlank(lines[j])) j += 1;
      if (j >= lines.length) {
        i = j;
        break;
      }
      const next = lines[j];
      const indent = indentOf(next);
      const nextMatch = next.match(LIST_RE);
      const isItem = nextMatch && indent === baseIndent;
      if (isItem && !sameType(nextMatch[2])) break; // 换了标记类型，属于新列表
      if (isItem) {
        loose = true;
        i = j;
        continue;
      }
      if (indent > baseIndent && items.length) {
        items[items.length - 1].lines.push('');
        loose = true;
        i = j;
        continue;
      }
      break;
    }

    const m = line.match(LIST_RE);
    if (m && m[1].length === baseIndent) {
      if (!sameType(m[2])) break;
      items.push({ lines: [m[4]] });
      i += 1;
      continue;
    }

    const indent = indentOf(line);
    if (indent > baseIndent && items.length) {
      const cut = Math.min(indent, baseIndent + markerWidth);
      items[items.length - 1].lines.push(line.slice(cut));
      i += 1;
      continue;
    }
    break;
  }

  const rendered = items.map((item) => {
    let body = item.lines.join('\n');
    let prefix = '';
    let cls = '';
    const task = body.match(/^\[([ xX])\][ \t]+/);
    if (task) {
      prefix = `<input type="checkbox" class="task-check" disabled${
        task[1].toLowerCase() === 'x' ? ' checked' : ''
      }> `;
      body = body.slice(task[0].length);
      cls = ' class="task-item"';
    }
    let inner;
    if (!loose && !/\n[ \t]*\n/.test(body) && !hasBlockStart(body)) {
      inner = renderInline(body.replace(/\n/g, ' '), ctx);
    } else {
      inner = parseBlocks(body.split('\n'), ctx);
      // 紧凑列表里，首段不需要 <p> 包裹
      if (!loose) inner = inner.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
    }
    return `<li${cls}>${prefix}${inner}</li>`;
  });

  const tag = ordered ? 'ol' : 'ul';
  return { html: `<${tag} class="md-list">${rendered.join('')}</${tag}>`, next: i };
}

function parseBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i += 1;
      continue;
    }

    /* 围栏代码块 */
    const fence = line.match(FENCE_RE);
    if (fence) {
      const marker = fence[1];
      const lang = fence[2] || '';
      const meta = fence[3] || '';
      const closeRe = new RegExp(`^ {0,3}${escapeRe(marker[0])}{${marker.length},}[ \\t]*$`);
      const body = [];
      i += 1;
      while (i < lines.length && !closeRe.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过收尾围栏
      let title = '';
      const tm = meta.match(/(?:title|file|filename)\s*=\s*"([^"]*)"/i) || meta.match(/^"([^"]*)"$/);
      if (tm) title = tm[1];
      out.push(renderCodeBlock(body.join('\n'), lang, title));
      continue;
    }

    /* HTML 注释 */
    if (/^ {0,3}<!--/.test(line)) {
      const buf = [];
      while (i < lines.length) {
        buf.push(lines[i]);
        const closed = /-->/.test(lines[i]);
        i += 1;
        if (closed) break;
      }
      out.push(buf.join('\n'));
      continue;
    }

    /* <details> 之类的成对标签，整体保留 */
    if (/^ {0,3}<details\b/i.test(line)) {
      const buf = [];
      while (i < lines.length) {
        buf.push(lines[i]);
        const closed = /<\/details>/i.test(lines[i]);
        i += 1;
        if (closed) break;
      }
      out.push(buf.join('\n'));
      continue;
    }

    /* 其他块级原始 HTML */
    const tagMatch = line.match(/^ {0,3}<([a-zA-Z][\w-]*)/);
    if (tagMatch && BLOCK_TAGS.has(tagMatch[1].toLowerCase())) {
      const buf = [];
      while (i < lines.length && !isBlank(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      out.push(buf.join('\n'));
      continue;
    }

    /* 表格 */
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const header = parseTableRow(line);
      const sep = parseTableRow(lines[i + 1]);
      if (header.length === sep.length) {
        const aligns = sep.map((c) => {
          const left = c.startsWith(':');
          const right = c.endsWith(':');
          if (left && right) return ' style="text-align:center"';
          if (right) return ' style="text-align:right"';
          if (left) return ' style="text-align:left"';
          return '';
        });
        i += 2;
        const rows = [];
        while (i < lines.length && !isBlank(lines[i]) && lines[i].includes('|')) {
          rows.push(parseTableRow(lines[i]));
          i += 1;
        }
        const head = header
          .map((cell, idx) => `<th${aligns[idx] || ''}>${renderInline(cell, ctx)}</th>`)
          .join('');
        const body = rows
          .map(
            (row) =>
              `<tr>${header
                .map((_, idx) => `<td${aligns[idx] || ''}>${renderInline(row[idx] || '', ctx)}</td>`)
                .join('')}</tr>`
          )
          .join('');
        out.push(`<div class="table-wrap"><table class="md-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
        continue;
      }
    }

    /* 标题 */
    const atx = line.match(ATX_RE);
    if (atx) {
      out.push(headingHtml(atx[1].length, atx[2].trim(), ctx));
      i += 1;
      continue;
    }

    /* Setext 标题 */
    if (
      i + 1 < lines.length &&
      /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[i + 1]) &&
      !LIST_RE.test(line) &&
      !line.includes('|')
    ) {
      const level = lines[i + 1].includes('=') ? 1 : 2;
      out.push(headingHtml(level, line.trim(), ctx));
      i += 2;
      continue;
    }

    /* 分割线 */
    if (HR_RE.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    /* 引用 */
    if (/^ {0,3}>/.test(line)) {
      const buf = [];
      while (i < lines.length) {
        const cur = lines[i];
        if (/^ {0,3}>/.test(cur)) {
          buf.push(cur.replace(/^ {0,3}>[ \t]?/, ''));
          i += 1;
        } else if (!isBlank(cur) && buf.length && !isBlank(buf[buf.length - 1])) {
          buf.push(cur); // 惰性续行
          i += 1;
        } else {
          break;
        }
      }
      out.push(`<blockquote>${parseBlocks(buf, ctx)}</blockquote>`);
      continue;
    }

    /* 列表 */
    if (LIST_RE.test(line)) {
      const res = parseList(lines, i, ctx);
      out.push(res.html);
      i = res.next;
      continue;
    }

    /* 段落 */
    const parts = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (isBlank(cur)) break;
      if (parts.length && interruptsParagraph(cur)) break;
      if (parts.length && cur.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) break;
      parts.push(cur);
      i += 1;
    }
    out.push(`<p>${renderInline(joinParagraph(parts), ctx)}</p>`);
  }

  return out.join('\n');
}

/* ------------------------------------------------------------------ */
/* 目录                                                                 */
/* ------------------------------------------------------------------ */

export function buildToc(headings) {
  const items = headings.filter((h) => h.level === 2 || h.level === 3);
  if (items.length < 2) return '';
  const tree = [];
  for (const h of items) {
    if (h.level === 2 || tree.length === 0) {
      tree.push({ ...h, kids: [] });
    } else {
      tree[tree.length - 1].kids.push(h);
    }
  }
  const lis = tree
    .map((node) => {
      const kids = node.kids.length
        ? `<ul class="toc-sub">${node.kids
            .map((k) => `<li><a href="#${k.id}">${k.textHtml}</a></li>`)
            .join('')}</ul>`
        : '';
      return `<li><a href="#${node.id}">${node.textHtml}</a>${kids}</li>`;
    })
    .join('');
  return `<nav class="toc" aria-label="文章目录"><p class="toc-title">目录</p><ul class="toc-list">${lis}</ul></nav>`;
}

/* ------------------------------------------------------------------ */
/* 入口                                                                 */
/* ------------------------------------------------------------------ */

/**
 * @param {string} src Markdown 源码
 * @param {{ resolveUrl?: (url: string) => string, usedIds?: Set<string> }} [options]
 * @returns {{ html: string, headings: Array<{level:number,id:string,text:string,textHtml:string}>, toc: string }}
 */
export function renderMarkdown(src, options = {}) {
  const ctx = {
    used: options.usedIds instanceof Set ? options.usedIds : new Set(),
    headings: [],
    bareLabel: typeof options.bareLabel === 'function' ? options.bareLabel : null,
    resolveUrl: typeof options.resolveUrl === 'function' ? options.resolveUrl : (u) => u,
  };
  const normalized = String(src ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ');
  const html = parseBlocks(normalized.split('\n'), ctx);
  return { html, headings: ctx.headings, toc: buildToc(ctx.headings) };
}
