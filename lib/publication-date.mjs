const beijingOffsetMs = 8 * 60 * 60 * 1000;

export function publishedStamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const epoch = Date.parse(value);
  if (!Number.isFinite(epoch)) return null;
  const clock = new Date(epoch + beijingOffsetMs).toISOString().slice(0, 19);
  return clock + '+08:00';
}

export function publicationParts(value) {
  const iso = publishedStamp(value);
  if (!iso) return null;
  return {
    iso, y: +iso.slice(0, 4), mo: +iso.slice(5, 7), d: +iso.slice(8, 10),
    hh: +iso.slice(11, 13), mm: +iso.slice(14, 16), ss: +iso.slice(17, 19),
  };
}

export function choosePublicationStamp(previous, now = new Date()) {
  if (previous && previous.draft !== true) {
    const recorded = publishedStamp(previous.publishedAt);
    if (recorded) return recorded;
    // Already-public legacy posts must not acquire today's date on ordinary edits.
    const old = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(String(previous.date || '').trim());
    if (old) {
      const [, year, month, day, hour = '00', minute = '00'] = old;
      const p = (n) => n.padStart(2, '0');
      const value = publishedStamp(year + '-' + p(month) + '-' + p(day) + 'T' + p(hour) + ':' + minute + ':00+08:00');
      if (value) return value;
    }
  }
  return publishedStamp(now.toISOString());
}

export function displayPublicationParts(data) {
  return publicationParts(data.lastPushedAt) || publicationParts(data.publishedAt);
}
