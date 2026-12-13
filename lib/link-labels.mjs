import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP, BlockList } from 'node:net';
import { createGunzip, createBrotliDecompress, createInflate } from 'node:zlib';
import { renderMarkdown } from './markdown.mjs';

const blocked = new BlockList();
// IPv4 only: do not connect to local, special-use, link-local or multicast ranges.
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
]) blocked.addSubnet(address, bits, 'ipv4');

const cache = new Map();
const maxPageLinks = 8;
const maxRead = 64 * 1024;
const timeoutMs = 3600;

function webUrl(raw) {
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    return url;
  } catch { return null; }
}

export function profileLabel(url) {
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const p = url.pathname.split('/').filter(Boolean);
  const handle = /^[\w.-]{1,80}$/u;
  if (host === 'github.com' && p.length === 1 && /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(p[0])
      && !/^(about|apps|collections|contact|copilot|customer-stories|enterprise|events|explore|features|issues|login|marketplace|new|notifications|organizations|orgs|pricing|pulls|search|security|settings|signup|sponsors|topics|trending)$/i.test(p[0])) return '@' + p[0];
  if (['x.com', 'twitter.com'].includes(host) && p.length === 1 && /^[a-z\d_]{1,15}$/i.test(p[0])
      && !/^(home|explore|search|login|settings|compose|i|messages|notifications|tos|privacy|about|share|intent|signup|hashtag)$/i.test(p[0])) return '@' + p[0];
  if (host === 'youtube.com' && p.length === 1 && /^@[\p{L}\p{N}_.-]{1,80}$/u.test(decodePath(p[0]))) return decodePath(p[0]);
  if (host === 'space.bilibili.com' && p.length === 1 && /^\d{1,20}$/.test(p[0])) return 'B站 UID ' + p[0];
  if (host === 'zhihu.com' && p.length === 2 && p[0] === 'people' && handle.test(p[1])) return '@' + p[1];
  if (host === 'xiaohongshu.com' && p.length === 3 && p[0] === 'user' && p[1] === 'profile' && /^[a-f\d]{24}$/i.test(p[2])) return '小红书 ID ' + p[2];
  return '';
}

function decodePath(v) {
  try { return decodeURIComponent(v); } catch { return v; }
}

const videoHosts = new Set(['bilibili.com', 'www.bilibili.com', 'm.bilibili.com']);
const shareHosts = new Set(['b23.tv', 'www.b23.tv']);

function videoId(url) {
  if (!videoHosts.has(url.hostname) || url.port) return '';
  const matched = /^\/video\/(BV[A-Za-z\d]{10}|av\d{1,20})\/?$/i.exec(url.pathname);
  if (!matched) return '';
  const id = matched[1];
  return (/^bv/i.test(id) ? 'BV' : 'av') + id.slice(2);
}

function isBiliShare(url) {
  return !url.port && shareHosts.has(url.hostname) && /^\/[A-Za-z\d_-]{1,40}\/?$/.test(url.pathname);
}

function fallback(url) {
  const id = videoId(url);
  return profileLabel(url) || (id && 'B站视频 ' + id) || (isBiliShare(url) && 'B站分享链接') || url.hostname.replace(/^www\./, '');
}

// Never send cookies, credentials, query strings, fragments, local addresses, or custom ports.
export function lookupUrl(raw) {
  const url = webUrl(raw);
  if (!url || url.port) return null;
  // For recognised public video routes only, strip share/tracking data before lookup.
  const id = videoId(url);
  if (id) return new URL('https://www.bilibili.com/video/' + id + '/');
  if (isBiliShare(url)) return new URL('https://b23.tv' + url.pathname.replace(/\/$/, ''));
  if (url.search || isIP(url.hostname) || !url.hostname.includes('.')
      || /\.(?:localhost|local|test|invalid|internal|lan|onion|home\.arpa)\.?$/i.test(url.hostname)
      || /(?:^|\/)(?:login|logout|auth|oauth|invite|invitations?|share|token|reset|password|verify)(?:\/|$)/i.test(url.pathname)) return null;
  url.hash = '';
  return url;
}

const entity = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', middot: '·', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
};
function cleanTitle(text) {
  return String(text || '').replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, key) => {
      if (key[0] !== '#') return Object.hasOwn(entity, key.toLowerCase()) ? entity[key.toLowerCase()] : all;
      const hex = /^#x/i.test(key);
      const code = parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
    })
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function extractTitle(html) {
  const head = html.split(/<\/head\s*>/i, 1)[0]
    .replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  let openGraph = '', social = '';
  for (const tag of head.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const attrs = new Map();
    for (const a of tag[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/g)) {
      attrs.set(a[1].toLowerCase(), a[2] ?? a[3] ?? a[4]);
    }
    const key = (attrs.get('property') || attrs.get('name') || '').toLowerCase();
    if (key === 'og:title' && !openGraph) openGraph = cleanTitle(attrs.get('content'));
    if (key === 'twitter:title' && !social) social = cleanTitle(attrs.get('content'));
  }
  return openGraph || social || cleanTitle(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(head)?.[1]);
}

async function requestHead(url, signal) {
  // Only the two fixed Bilibili HTTPS endpoints use normal system routing; this
  // lets desktop DNS proxies route the site normally. Arbitrary hosts stay pinned.
  const biliEndpoint = url.protocol === 'https:' &&
    ((url.hostname === 'www.bilibili.com' && videoId(url)) || (url.hostname === 'b23.tv' && isBiliShare(url)));
  let address;
  if (!biliEndpoint) {
    let answers = await dns.resolve4(url.hostname);
    // Some desktop DNS proxies return synthetic 198.18/15 addresses. Resolve just the
    // hostname over public DNS in that case, then pin a verified public IP below.
    if (answers.length && answers.every((ip) => /^198\.(?:18|19)\./.test(ip))) {
      const resolver = new URL('https://cloudflare-dns.com/dns-query');
      resolver.searchParams.set('name', url.hostname);
      resolver.searchParams.set('type', 'A');
      const result = await fetch(resolver, { signal, redirect: 'error', headers: { Accept: 'application/dns-json' } });
      if (!result.ok) return null;
      const data = await result.json();
      answers = Array.isArray(data.Answer) ? data.Answer.filter((a) => a.type === 1).map((a) => a.data) : [];
    }
    address = answers.find((ip) => isIP(ip) === 4 && !blocked.check(ip, 'ipv4'));
    if (!address) return null;
  }
  if (signal.aborted) return null;
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(url, {
      agent: false, signal,
      ...(address && {
        family: 4,
        lookup: (_host, opts, cb) => opts.all ? cb(null, [{ address, family: 4 }]) : cb(null, address, 4),
      }),
      headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Encoding': 'identity', 'User-Agent': 'BlogLinkTitle/1.0' },
    }, (res) => {
      res.on('error', reject);
      if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
        resolve({ location: res.headers.location });
        res.destroy();
        return;
      }
      if (res.statusCode !== 200 || !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(res.headers['content-type'] || '')) {
        resolve(null);
        res.destroy();
        return;
      }
      let body = res;
      const encoding = (res.headers['content-encoding'] || 'identity').trim().toLowerCase();
      if (encoding === 'gzip' || encoding === 'x-gzip') body = res.pipe(createGunzip());
      else if (encoding === 'br') body = res.pipe(createBrotliDecompress());
      else if (encoding === 'deflate') body = res.pipe(createInflate());
      else if (encoding !== 'identity') { resolve(null); res.destroy(); return; }
      if (body !== res) body.on('error', (err) => { reject(err); res.destroy(); });
      let length = 0;
      const parts = [];
      const finish = () => {
        const buffer = Buffer.concat(parts);
        const type = res.headers['content-type'];
        const charset = (/\bcharset\s*=\s*["']?([\w-]+)/i.exec(type)?.[1]
          || /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(buffer.toString('latin1'))?.[1] || 'utf-8');
        try { resolve({ title: extractTitle(new TextDecoder(charset).decode(buffer)) }); }
        catch { resolve({ title: extractTitle(buffer.toString('utf8')) }); }
      };
      body.on('data', (chunk) => {
        const part = chunk.subarray(0, maxRead - length);
        parts.push(part);
        length += part.length;
        if (length >= maxRead || /<\/head\s*>/i.test(Buffer.concat(parts).toString('latin1'))) {
          finish(); if (body !== res) body.destroy(); res.destroy();
        }
      });
      body.on('end', finish);
    });
    req.on('error', reject);
  });
}

async function fetchTitle(start) {
  const controller = new AbortController();
  const bili = Boolean(videoId(start) || isBiliShare(start));
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => { controller.abort(); resolve(''); }, bili ? 5600 : timeoutMs);
  });
  const request = (async () => {
    let url = start;
    for (let hop = 0; hop <= 2; hop++) {
      const result = await requestHead(url, controller.signal);
      if (result?.title) return bili && !videoId(url) ? '' : result.title;
      if (!result?.location) return '';
      const redirected = lookupUrl(new URL(result.location, url).href);
      if (!redirected || (url.protocol === 'https:' && redirected.protocol !== 'https:')) return '';
      if (bili && !videoId(redirected) && !isBiliShare(redirected)) return '';
      url = redirected;
    }
    return '';
  })().catch(() => '');
  try { return await Promise.race([request, timeout]); } finally { clearTimeout(timer); }
}

function getTitle(url) {
  const key = url.href;
  const saved = cache.get(key);
  if (saved && saved.until > Date.now()) return saved.pending;
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  const entry = { until: Date.now() + 600_000 };
  entry.pending = fetchTitle(url).then((title) => {
    if (!title) entry.until = Date.now() + 60_000;
    return title;
  });
  cache.set(key, entry);
  return entry.pending;
}

function shortLabel(text) {
  const chars = [...text];
  return chars.length > 100 ? chars.slice(0, 99).join('') + '…' : text;
}

export async function renderLabeledMarkdown(src, { network = false, titleFor = getTitle, ...options } = {}) {
  const labels = new Map();
  const candidates = new Map();
  const first = renderMarkdown(src, {
    ...options,
    bareLabel(raw) {
      const parsed = webUrl(raw);
      if (!parsed) return raw;
      const label = fallback(parsed);
      if (network && !profileLabel(parsed) && candidates.size < maxPageLinks) {
        const candidate = lookupUrl(raw);
        if (candidate) candidates.set(raw, candidate);
      }
      return label;
    },
  });
  if (!candidates.size) return first;
  await Promise.all([...candidates].map(async ([raw, url]) => {
    try {
      let title = String(await titleFor(url) || '').trim();
      if (/^(?:(?:403|404|429)(?:\s|$)|access denied|just a moment|attention required|verify (?:you|that)|forbidden|not found)/i.test(title)) title = '';
      if (videoId(url) || isBiliShare(url)) {
        title = title.replace(/(?:\s*[_|｜–-]\s*哔哩哔哩(?:\s*[_|｜–-]\s*bilibili)?|\s*[_|｜–-]\s*bilibili)\s*$/i, '').trim();
        if (/^(?:哔哩哔哩|bilibili|安全验证|访问受限|出错啦)(?:$|[，。！!\s])/i.test(title)) title = '';
      }
      if (title) labels.set(raw, shortLabel(title));
    } catch { /* Ignore unavailable titles. */ }
  }));
  return labels.size
    ? renderMarkdown(src, { ...options, bareLabel: (raw) => labels.get(raw) || fallback(webUrl(raw) || new URL(raw)) })
    : first;
}
