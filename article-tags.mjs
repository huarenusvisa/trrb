export const MAX_ARTICLE_TAGS = 5;

export function articleTags(value) {
  const items = Array.isArray(value) ? value : [value];
  const seen = new Set();
  return items.flatMap(item => String(item ?? '').split(/[,，、;；\r\n]/)).map(tag => tag.trim()).filter(tag => {
    const key = tag.toLowerCase();
    if (!tag || tag.length > 40 || /[\x00-\x1f\x7f]/.test(tag) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function renderArticleTags(value, escapeHtml) {
  const tags = articleTags(value).slice(0, MAX_ARTICLE_TAGS);
  if (!tags.length) return '';
  return '<nav class="article-tags" aria-label="文章标签">' + tags.map(tag =>
    '<a href="/listing.html?' + escapeHtml(new URLSearchParams({ tag }).toString()) +
    '">' + escapeHtml(tag) + '</a>'
  ).join('') + '</nav>';
}
