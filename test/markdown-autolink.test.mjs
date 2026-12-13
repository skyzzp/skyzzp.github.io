import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../lib/markdown.mjs';

const html = (s) => renderMarkdown(s).html;
const hrefs = (s) => [...html(s).matchAll(/<a[^>]* href="([^"]*)"/g)].map((m) => m[1]);

test('pasted URLs, including Chinese prose, queries and parentheses', () => {
  assert.deepEqual(hrefs('见https://example.org/a_(b)?x=1&y=2，或（http://example.net/）'), [
    'https://example.org/a_(b)?x=1&amp;y=2', 'http://example.net/',
  ]);
  assert.deepEqual(hrefs('链接：https://example.org/文章。 https://example.org/?x=1&'), [
    'https://example.org/文章', 'https://example.org/?x=1&amp;',
  ]);
  assert.deepEqual(hrefs('(https://example.org/wiki/Foo_(bar)). https://[::1]:4000/a!'), [
    'https://example.org/wiki/Foo_(bar)', 'https://[::1]:4000/a',
  ]);
});
test('existing Markdown and HTML links do not become nested', () => {
  assert.deepEqual(hrefs('https://example.org/ [https://text.net/](https://target.net/) <https://explicit.net/> <a href="/about">https://literal.net</a>'), [
    'https://example.org/', 'https://target.net/', 'https://explicit.net/', '/about',
  ]);
});
test('code, incomplete URLs and non-web schemes stay plain', () => {
  assert.deepEqual(hrefs('\x60https://example.org/code\x60 <code>https://example.org/code</code>\n\n\x60\x60\x60text\nhttps://example.org/code\n\x60\x60\x60\n\nhttps:// ftp://example.org http://@'), []);
});
test('pasted URLs preserve escaping and emphasis outside the link', () => {
  assert.match(html('**https://example.org/?a=1&b=2**，结尾'), /<strong><a class="external bare-link" href="https:\/\/example\.org\/\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">https:\/\/example\.org\/\?a=1&amp;b=2<\/a><\/strong>，结尾/);
  assert.deepEqual(hrefs('https://example.org/a" 后文'), ['https://example.org/a']);
});

