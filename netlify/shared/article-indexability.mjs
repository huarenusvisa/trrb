// A page can be readable with any nonempty body. Search submission is separate:
// Google is asked to index only a report that states an event and a source.
export const ARTICLE_INDEXABILITY_POLICY = 'nonempty-content-v1';
export const ARTICLE_SEARCH_SUBMISSION_POLICY = 'reported-event-v1';

const SOCIAL_LEAD = /有帖文称|网传|推文称|有网友发帖|有用户发帖|社交媒体上(?:流传|称)/;
const NAMED_SOURCE = /《[^《》\n]{2,30}》(?:\d{1,2}月\d{1,2}日)?(?:报道|披露|刊发)|(?:新华社|国家统计局|美国国会|美国司法部|美国国务院|美国国土安全部)(?:\d{1,2}月\d{1,2}日)?(?:公布|发布|通报|报道|刊发|表示)|来源[:：]|据[\u3400-\u9fffA-Za-z0-9·.\- ]{1,40}(?:报道|称|表示|公布|宣布|通报|披露)|记者|声明|公告|法院|官方|警方|通报|文件|起诉|判决|唐人日报[^。]{0,24}讯/;
const SOCIAL_HOST = /(^|\.)((?:x|twitter|weibo|facebook|instagram|tiktok)\.com|t\.me)$/i;

export function visibleArticleText(value) {
  return String(value ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
      const point = code[0].toLowerCase() === 'x'
        ? Number.parseInt(code.slice(1), 16) : Number.parseInt(code, 10);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point) : ' ';
    })
    .replace(/&(?:nbsp|ensp|emsp|thinsp|ZeroWidthSpace);/gi, ' ')
    .replace(/&/gi, '&')
    .replace(/"/gi, '"')
    .replace(/'/gi, "'")
    .replace(/</gi, '<')
    .replace(/>/gi, '>')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200d\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function articleIndexability(article) {
  const title = visibleArticleText(article?.title);
  const body = visibleArticleText(article?.content) || visibleArticleText(article?.summary);
  const reasons = [];
  if (!title) reasons.push('missing-title');
  if (!body) reasons.push('missing-body');
  return { indexable: reasons.length === 0, title, body, reasons };
}

function officialSourceUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) && !SOCIAL_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

export function articleSearchSubmission(article) {
  const base = articleIndexability(article);
  if (!base.indexable) return { ...base, submit: false, reason: base.reasons[0] || 'empty' };
  const han = (base.body.match(/[\u3400-\u9fff]/g) || []).length;
  const text = `${base.title} ${base.body}`;
  const namedSource = NAMED_SOURCE.test(text) || officialSourceUrl(article?.source_url);
  const socialLead = SOCIAL_LEAD.test(base.title) || SOCIAL_LEAD.test(base.body.slice(0, 120));
  if (han < 180 && base.body.length < 400) return { ...base, submit: false, reason: 'thin-report' };
  if (socialLead && !namedSource) return { ...base, submit: false, reason: 'social-rewrite' };
  if (!namedSource) return { ...base, submit: false, reason: 'missing-source' };
  return { ...base, submit: true, reason: '' };
}