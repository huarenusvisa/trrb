'use strict';

// Only the article and its server-side publication receipt may establish a date.
// Browser-supplied timestamps are deliberately not accepted.
async function firstPublication(article, rest, now = new Date().toISOString()) {
  const created = Date.parse(article.created_at || '') || 0;
  const ceiling = Date.parse(now);
  const valid = value => value && Number.isFinite(Date.parse(value)) && Date.parse(value) >= created && Date.parse(value) <= ceiling;
  const values = [article.published_at, article.metadata?.first_published_at].filter(valid);
  if (article.automation_source === 'china-hot-li-teacher-v2') {
    try {
      const receipts = await rest('news_candidates', {query: {
        article_id: 'eq.' + article.id, pipeline: 'eq.china-hot-li-teacher-v2',
        decision: 'eq.published', select: 'processed_at', order: 'processed_at.asc', limit: '1'
      }, timeoutMs: 5000});
      const receipt = receipts?.[0]?.processed_at;
      if (valid(receipt)) values.push(new Date(receipt).toISOString());
    } catch {
      // A receipt read failure cannot move an already known first publication.
      console.warn('first-publication-receipt-unavailable', article.id);
    }
  }
  return values.sort((a,b) => Date.parse(a)-Date.parse(b))[0] || now;
}

module.exports = {firstPublication};
