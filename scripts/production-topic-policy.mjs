// The checked-in homepage is the topic contract. Retiring a card there must
// also retire its mandatory monitor requests without deleting archived news.
const decode = (value = '') => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const attribute = (tag, name) => decode(tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] || '');

export function homepageTopicCards(html) {
  const cards = [];
  for (const [, tag, content] of String(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    if (!attribute(tag, 'class').split(/\s+/).includes('topic-focus-card')) continue;
    const image = content.match(/<img\b[^>]*>/i)?.[0] || '';
    cards.push({id: attribute(tag, 'data-topic'), href: attribute(tag, 'href'), image: attribute(image, 'src')});
  }
  return cards;
}

export function currentTopicChecks(sourceHtml, liveHtml) {
  const expected = homepageTopicCards(sourceHtml);
  const actual = homepageTopicCards(liveHtml);
  const failures = [];
  if (!expected.length || new Set(expected.map(card => card.id)).size !== expected.length
      || expected.some(card => !card.id || !card.href.startsWith('/') || card.href.startsWith('//') || !card.image)) {
    throw new Error('仓库首页专题配置为空或无效，不能判为通过');
  }
  if (expected.map(card => card.id).join(',') !== actual.map(card => card.id).join(',')) {
    failures.push('首页专题与当前配置不一致：期望 '+expected.map(card => card.id).join(' → ')+'；实际 '+(actual.map(card => card.id).join(' → ') || '无'));
  }
  for (const card of expected) {
    const live = actual.find(item => item.id === card.id);
    if (live && (live.href !== card.href || live.image !== card.image)) {
      failures.push('首页专题入口或封面与当前配置不一致：'+card.id);
    }
  }
  return {cards: expected, failures};
}

export function hasTopicDocument(html, url) {
  const canonicalTag = [...String(html).matchAll(/<link\b[^>]*>/gi)]
    .map(match => match[0]).find(tag => attribute(tag, 'rel') === 'canonical');
  const canonical = canonicalTag && attribute(canonicalTag, 'href');
  const normalize = value => new URL(value, url).href.replace(/\/$/, '');
  try {
    return /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html) && Boolean(canonical)
      && normalize(canonical) === normalize(url);
  } catch { return false; }
}
