// Used as a classic script in the browser and as CommonJS in Netlify Functions.
(function () {
  'use strict';

  const MAX_ARTICLE_TAGS = 5;

  function articleTags(value) {
    const items = Array.isArray(value) ? value : [value];
    const seen = new Set();
    return items.flatMap(item => String(item ?? '').split(/[,，、;；\r\n]/)).map(tag => tag.trim()).filter(tag => {
      const key = tag.toLowerCase();
      if (!tag || tag.length > 40 || /[\x00-\x1f\x7f]/.test(tag) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  const tags = { articleTags, MAX_ARTICLE_TAGS };
  globalThis.TrrbArticleTagValues = tags;
  if (typeof module !== 'undefined' && module.exports) module.exports = tags;
})();
