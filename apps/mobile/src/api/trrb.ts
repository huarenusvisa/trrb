export type NewsArticle = {
  id: string | number;
  title: string;
  slug?: string;
  summary?: string;
  content?: string;
  category_name?: string;
  topic_key?: string;
  editorial_topics?: string[];
  publication_scope?: string;
  body_character_count?: number;
  editorial_policy_version?: string;
  homepage_pin?: { active: boolean; pinned_at: string | null; expires_at: string | null };
  cover_image?: string;
  author?: string;
  published_at?: string;
  created_at?: string;
};

export type HomepageFocusArticle = NewsArticle & {
  longform_chars: number;
  homepage_focus_score?: number;
  homepage_focus_source?: string;
};

export type ArticlePage = {
  articles: NewsArticle[];
  offset: number;
  limit: number;
  next_offset: number | null;
  has_more: boolean;
  category?: string | null;
  q?: string | null;
};

export type TrendingSearch = {
  term: string;
  category?: string;
  score: number;
};

export type ArticleNavigation = {
  previous: NewsArticle | null;
  next: NewsArticle | null;
};

export type ArticleTranslation = {
  article_id: string;
  locale: 'en' | 'zh-TW';
  title: string;
  summary?: string | null;
  content: string;
  translation_source: 'reviewed_server_cache' | string;
  reviewed_at: string;
  source_article_updated_at: string;
};

export type ArticleHeadlineTranslation = Pick<ArticleTranslation,
  'article_id' | 'locale' | 'title' | 'translation_source' | 'reviewed_at' | 'source_article_updated_at'
>;

const HOMEPAGE_SUPPLEMENT_RULES = [
  { category: '中国热门头条', minimum: 8, aliases: ['中国热门头条'] },
  { category: '美国时政', minimum: 6, aliases: ['美国时政'] },
  { category: '美国警情', minimum: 6, aliases: ['美国警情'] },
  { category: 'ICE执法动态', minimum: 6, aliases: ['ICE执法动态', 'ICE执法', 'ICE执法追踪', 'ICE新闻', '驱逐快报'] },
] as const;

const API_BASE = 'https://trrb.net/.netlify/functions';
const REQUEST_TIMEOUT_MS = 12000;
const HOMEPAGE_TIMEOUT_MS = 20000;
const MAX_RETRIES = 2;
const inflight = new Map<string, Promise<any>>();

async function readJson(response: Response) {
  const payload = await response.json().catch((error) => {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return null;
  });
  if (!response.ok) throw new Error(payload?.error || `TRRB API ${response.status}`);
  return payload;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executeJsonRequest(url: string): Promise<any> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeoutMs = /\/public-home-(?:bundle|focus)(?:\?|$)/.test(url) ? HOMEPAGE_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response | undefined;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (response.status >= 500 && attempt < MAX_RETRIES) {
        await wait(350 * (attempt + 1));
        continue;
      }
      // Keep the deadline active while decoding the response body as well.
      return await readJson(response);
    } catch (error) {
      if (response && response.status >= 400 && response.status < 500) throw error;
      if (attempt < MAX_RETRIES) {
        await wait(350 * (attempt + 1));
        continue;
      }
      if (error instanceof Error && error.name === 'AbortError') throw new Error('请求超时，请检查网络后重试');
      throw error;
    } finally {
      clearTimeout(timer);
    }


  }
  throw new Error('请求失败，请稍后重试');
}

async function requestJson(url: string): Promise<any> {
  const existing = inflight.get(url);
  if (existing) return existing;

  const task = executeJsonRequest(url);

  inflight.set(url, task);
  try {
    return await task;
  } finally {
    if (inflight.get(url) === task) inflight.delete(url);
  }
}

export async function fetchArticles(options: { category?: string; limit?: number } = {}) {
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(Math.max(options.limit ?? 40, 1), 200)));
  if (options.category) params.set('category', options.category);

  const payload = await requestJson(`${API_BASE}/public-home-articles?${params.toString()}`);
  const articles = Array.isArray(payload?.articles) ? payload.articles : [];
  return articles as NewsArticle[];
}

// Same feed and category supplements as the PC homepage.
export async function fetchHomepageBundle(): Promise<NewsArticle[]> {
  const payload = await requestJson(`${API_BASE}/public-home-bundle?limit=200&per_category=12`);
  if (!Array.isArray(payload?.articles)) throw new Error('首页数据格式异常');
  return payload.articles;
}

export function homepageSupplementGaps(items: NewsArticle[]) {
  return HOMEPAGE_SUPPLEMENT_RULES
    .filter((rule) => items.filter((item) => {
      if (rule.category === 'ICE执法动态' && item.topic_key === 'ice') return true;
      return (rule.aliases as readonly string[]).includes(String(item.category_name || '').trim());
    }).length < rule.minimum)
    .map((rule) => rule.category);
}

export async function fetchHomepageFocus(): Promise<HomepageFocusArticle[]> {
  const payload = await requestJson(`${API_BASE}/public-home-focus`);
  return (Array.isArray(payload?.articles) ? payload.articles : []) as HomepageFocusArticle[];
}

export async function fetchArticlePage(options: { category?: string; q?: string; limit?: number; offset?: number } = {}): Promise<ArticlePage> {
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(Math.max(options.limit ?? 30, 1), 60)));
  params.set('offset', String(Math.max(options.offset ?? 0, 0)));
  if (options.category) params.set('category', options.category);
  if (options.q) params.set('q', options.q.trim());

  if (options.category === '重要新闻') {
    const articles = options.offset ? [] : await fetchHomepageFocus();
    return { articles, offset: options.offset || 0, limit: articles.length, next_offset: null, has_more: false, category: options.category };
  }
  const endpoint = ['中国政治', '美国执法与警情'].includes(options.category || '') ? 'public-editorial-articles' : 'public-articles';
  const payload = await requestJson(`${API_BASE}/${endpoint}?${params.toString()}`);
  return {
    articles: Array.isArray(payload?.articles) ? payload.articles : [],
    offset: Number(payload?.offset || 0),
    limit: Number(payload?.limit || options.limit || 30),
    next_offset: payload?.next_offset == null ? null : Number(payload.next_offset),
    has_more: Boolean(payload?.has_more),
    category: payload?.category || null,
    q: payload?.q || null
  };
}

export async function fetchTrendingSearches(): Promise<{ items: TrendingSearch[]; source: string; generatedAt: string }> {
  const payload = await requestJson(`${API_BASE}/public-app-trending-searches`);
  return {
    items: Array.isArray(payload?.items) ? payload.items : [],
    source: String(payload?.source || ''),
    generatedAt: String(payload?.generated_at || '')
  };
}

export async function fetchArticle(id: string | number) {
  const params = new URLSearchParams({ id: String(id) });
  const payload = await requestJson(`${API_BASE}/public-article?${params.toString()}`);
  return (payload?.article || null) as NewsArticle | null;
}

export async function fetchArticleTranslation(id: string | number, locale: string) {
  if (locale !== 'en' && locale !== 'zh-TW') return null;
  const params = new URLSearchParams({ id: String(id), locale });
  const payload = await requestJson(`${API_BASE}/public-article-translation?${params.toString()}`);
  return (payload?.translation || null) as ArticleTranslation | null;
}

export async function fetchArticleTranslations(ids: Array<string | number>, locale: string) {
  if (locale !== 'en' && locale !== 'zh-TW') return [] as ArticleHeadlineTranslation[];
  const uniqueIds = [...new Set(ids.map(String).filter(Boolean))].slice(0, 40);
  if (!uniqueIds.length) return [] as ArticleHeadlineTranslation[];
  const params = new URLSearchParams({ ids: uniqueIds.join(','), locale });
  const payload = await requestJson(`${API_BASE}/public-article-translation?${params.toString()}`);
  return (Array.isArray(payload?.translations) ? payload.translations : []) as ArticleHeadlineTranslation[];
}

export async function fetchRelatedArticles(article: NewsArticle, limit = 4) {
  if (!article.category_name) return [] as NewsArticle[];
  const page = await fetchArticlePage({ category: article.category_name, limit: Math.min(Math.max(limit + 1, 2), 12), offset: 0 });
  return page.articles.filter((item) => String(item.id) !== String(article.id)).slice(0, limit);
}

export function articleNavigationFromOrderedArticles(items: NewsArticle[], articleId: string | number): ArticleNavigation | null {
  const index = items.findIndex((item) => String(item.id) === String(articleId));
  if (index < 0) return null;
  return {
    previous: index > 0 ? items[index - 1] : null,
    next: index + 1 < items.length ? items[index + 1] : null,
  };
}

export async function fetchArticleNavigation(articleId: string | number, maxPages = 8): Promise<ArticleNavigation> {
  const ordered: NewsArticle[] = [];
  const seen = new Set<string>();
  let offset = 0;

  for (let pageNumber = 0; pageNumber < maxPages; pageNumber += 1) {
    const page = await fetchArticlePage({ offset, limit: 60 });
    for (const item of page.articles) {
      const key = String(item.id);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      ordered.push(item);
    }

    const navigation = articleNavigationFromOrderedArticles(ordered, articleId);
    if (navigation && (navigation.next || !page.has_more)) return navigation;
    if (!page.has_more || page.next_offset == null) break;
    offset = page.next_offset;
  }

  return articleNavigationFromOrderedArticles(ordered, articleId) || { previous: null, next: null };
}

export function publicationTime(item: NewsArticle) {
  const raw = item.published_at || item.created_at || '';
  const value = new Date(raw).getTime();
  return Number.isFinite(value) ? value : 0;
}

export function sortNewestFirst(items: NewsArticle[]) {
  return [...items].sort((a, b) => publicationTime(b) - publicationTime(a));
}
