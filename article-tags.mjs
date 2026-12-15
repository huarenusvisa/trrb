import "./article-tag-values.js";
const { articleTags, MAX_ARTICLE_TAGS } = globalThis.TrrbArticleTagValues;
export { articleTags, MAX_ARTICLE_TAGS };

export function renderArticleTags(value, escapeHtml) {
  const tags = articleTags(value).slice(0, MAX_ARTICLE_TAGS);
  if (!tags.length) return '';
  return '<nav class="article-tags" aria-label="文章标签">' + tags.map(tag =>
    '<a href="/listing.html?' + escapeHtml(new URLSearchParams({ tag }).toString()) +
    '">' + escapeHtml(tag) + '</a>'
  ).join('') + '</nav>';
}
