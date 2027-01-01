import type { NewsArticle } from '../api/trrb';

export function globalHomepageEligible(item: NewsArticle, now = Date.now()): boolean {
  const date = Date.parse(item.published_at || item.created_at || '');
  return item.publication_scope !== 'topic_only' && Number.isFinite(date)
    && date <= now && now - date <= 96 * 3600000;
}

export function importantHomepageEligible(item: NewsArticle, now = Date.now()): boolean {
  const pin = item.homepage_pin;
  const started = Date.parse(pin?.pinned_at || '');
  const expires = Date.parse(pin?.expires_at || '');
  const published = Date.parse(item.published_at || item.created_at || '');
  if (pin?.active && started <= now && now < expires && now < started + 48 * 3600000) {
    return item.publication_scope !== 'topic_only' && published <= now
      && item.editorial_policy_version === 'body-cjk-1500-v1' && Number(item.body_character_count) > 0;
  }
  return globalHomepageEligible(item, now)
    && item.editorial_policy_version === 'body-cjk-1500-v1'
    && Number(item.body_character_count) >= 1500;
}

export function homepageSectionMatches(item: NewsArticle, key: string, aliases: readonly string[]): boolean {
  if (key === 'china-politics') return String(item.category_name || '').trim() === '中国政治' || item.editorial_topics?.includes('china-politics') === true;
  if (key === 'us-enforcement' && item.topic_key === 'ice') return true;
  return aliases.includes(String(item.category_name || '').trim());
}

export function categoryStories(rows: readonly NewsArticle[]): NewsArticle[] {
  const time = (r: NewsArticle) => Date.parse(r.published_at || r.created_at || '') || 0;
  const seen = new Set<string>();
  const ordered = [...rows].sort((a,b) => time(b)-time(a)).filter(r => {
    if (seen.has(String(r.id))) return false;
    seen.add(String(r.id));
    return true;
  });
  const usable = (r: NewsArticle) => Boolean(r.cover_image?.trim()) && !/image-placeholder\.svg|\/assets\/category-placeholders\//i.test(r.cover_image || '');
  const lead = ordered.find(r => usable(r) && !r.cover_image?.includes('/article-images/newsroom/')) || ordered.find(usable);
  if (!lead) return ordered.slice(0,7).map(r => ({...r,cover_image:''}));
  return [lead,...ordered.filter(r=>r!==lead).slice(0,6)].map(r=>{
    const uri = usable(r) ? r.cover_image!.trim() : '';
    return {...r,cover_image:uri.startsWith('/') && !uri.startsWith('//') ? 'https://trrb.net'+uri : uri};
  });
}
