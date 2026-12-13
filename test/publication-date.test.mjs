import test from 'node:test';
import assert from 'node:assert/strict';
import { choosePublicationStamp, displayPublicationParts, publicationParts } from '../lib/publication-date.mjs';

test('an unpublished draft uses the publishing instant in Beijing time, not draft date', () => {
  const now = new Date('2026-12-12T16:04:57Z');
  assert.equal(choosePublicationStamp(null, now), '2026-12-13T00:04:57+08:00');
  assert.equal(choosePublicationStamp({ draft: true, date: '2025-01-01 09:00', publishedAt: '2025-01-01T09:00:00+08:00' }, now), '2026-12-13T00:04:57+08:00');
});

test('republishing obeys the remote first publication time and preserves a public legacy date', () => {
  const now = new Date('2027-01-01T13:00:00Z');
  assert.equal(choosePublicationStamp({ draft: false, publishedAt: '2026-12-13T08:24:04Z', date: '2026-12-13 14:26' }, now), '2026-12-13T16:24:04+08:00');
  assert.equal(choosePublicationStamp({ draft: false, date: '2026-12-13 09:35' }, now), '2026-12-13T09:35:00+08:00');
});

test('display parts are based on timezone and permit day rollover', () => {
  assert.deepEqual(publicationParts('2026-12-12T16:01:07Z'), {
    iso: '2026-12-13T00:01:07+08:00', y: 2026, mo: 12, d: 13, hh: 0, mm: 1, ss: 7,
  });
  assert.equal(publicationParts('2026-12-13'), null);
});

test('display uses most recent push while preserving the first published date as fallback', () => {
  const publishedAt = '2026-12-13T16:24:04+08:00';
  assert.equal(displayPublicationParts({publishedAt,lastPushedAt:'2026-12-14T00:00:03+08:00'}).iso,'2026-12-14T00:00:03+08:00');
  assert.equal(displayPublicationParts({publishedAt,lastPushedAt:'bad value'}).iso,publishedAt);
});
