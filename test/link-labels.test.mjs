import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLabeledMarkdown, extractTitle, lookupUrl } from '../lib/link-labels.mjs';

test('page title is escaped; author-written names and raw code are preserved', async () => {
  const seen = [];
  const r = await renderLabeledMarkdown('https://example.org/guide 和 [自定名称](https://example.org/other) 与 \x60https://example.org/code\x60', {
    network: true,
    titleFor: (u) => { seen.push(u.href); return '写作 & <笔记>'; },
  });
  assert.deepEqual(seen, ['https://example.org/guide']);
  assert.match(r.html, /href="https:\/\/example\.org\/guide"[^>]*>写作 &amp; &lt;笔记&gt;<\/a>/);
  assert.match(r.html, />自定名称<\/a>/);
  assert.match(r.html, /<code class="inline-code">https:\/\/example\.org\/code<\/code>/);
});

test('profile URLs show IDs without issuing any title request', async () => {
  let requests = 0;
  const r = await renderLabeledMarkdown('https://github.com/skyzzp https://x.com/NASA https://space.bilibili.com/12345 https://www.youtube.com/@OpenAI', {
    network: true, titleFor: () => { requests++; },
  });
  assert.equal(requests, 0);
  for (const label of ['@skyzzp','@NASA','B站 UID 12345','@OpenAI']) assert.ok(r.html.includes('>'+label+'</a>'));
});

test('unavailable and private-link paths fall back without sending credentials or tokens', async () => {
  for (const url of ['http://localhost/','http://127.0.0.1/','http://[::1]/','https://test.internal/','https://example.org:4443/','https://example.org/?token=1','https://example.org/invite/abc','https://user:pwd@example.org/']) assert.equal(lookupUrl(url), null);
  const lookedUp = [];
  const r = await renderLabeledMarkdown('https://example.org/post#chapter https://example.org/?token=1', { network: true, titleFor: (u) => { lookedUp.push(u.href); throw new Error('offline'); } });
  assert.deepEqual(lookedUp, ['https://example.org/post']);
  assert.equal((r.html.match(/>example\.org<\/a>/g) || []).length, 2);
});

test('metadata title takes precedence; falls back to HTML title and ignores scripts', () => {
  assert.equal(extractTitle('<head><script>const t = "<meta property=\\"og:title\\" content=\\"wrong\\">";</script><title>Fallback</title><meta content="博客 &amp; 笔记" property="og:title"></head>'), '博客 & 笔记');
  assert.equal(extractTitle('<head><title> Hello &#x4e16;&#30028; </title></head>'), 'Hello 世界');
});
