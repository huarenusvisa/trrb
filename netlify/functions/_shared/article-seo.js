const { MAX_ARTICLE_TAGS } = require("../../../article-tag-values.js");
const crypto = require("node:crypto");
const { safeText } = require("./supabase-admin");

function makeSlug(title) {
  const base = safeText(title, 220)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\u4e00-\u9fa5a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);
  return `${base || "article"}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
}

function generateSummary(content, title = "") {
  const clean = safeText(content, 50000)
    .replace(/!\[[^\]\n]*\]\(https:\/\/[^)\s]+\)/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return safeText(title, 150);
  const sentences = clean.split(/(?<=[。！？!?])\s*/).filter(Boolean);
  let summary = "";
  for (const sentence of sentences) {
    if ((summary + sentence).length > 135 && summary.length >= 60) break;
    summary += sentence;
  }
  summary = (summary || clean.slice(0, 130)).trim();
  return summary.length > 150 ? `${summary.slice(0, 147)}…` : summary;
}

function generateSeoKeywords(title, category, content) {
  const stop = new Set([
    "我们", "他们", "以及", "一个", "这个", "那个", "目前", "已经", "进行", "表示", "指出",
    "认为", "相关", "报道", "消息", "记者", "唐人日报", "中国", "美国", "新闻", "文章", "情况",
    "问题", "可以", "没有", "因为", "但是", "如果", "其中", "对于", "通过", "正在", "检方", "检方称", "检方指", "检方指控", "起诉书", "项目", "月前后"
  ]);
  const scores = new Map();
  const add = (term, score) => {
    const value = safeText(term, 40).replace(/^[,，。；;：:\s]+|[,，。；;：:\s]+$/g, "");
    if (!value || value.length < 2 || value.length > 18 || stop.has(value) || /^(?:\d|[亿万]?美元$)/.test(value)) return;
    scores.set(value, (scores.get(value) || 0) + score);
  };

  add(category, 14);
  safeText(title, 220).split(/[\s,，。；;：:、|｜—\-（）()《》“”"']+/).forEach((part) => add(part, 10));
  const text = `${safeText(title, 220)} ${safeText(content, 50000)}`.replace(/<[^>]+>/g, " ");
  (text.match(/[A-Za-z][A-Za-z0-9.'-]{2,}/g) || []).forEach((word) => add(word.toUpperCase(), 3));
  const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
  const addWords = (value, score) => {
    for (const { segment, isWordLike } of segmenter.segment(value)) {
      if (isWordLike && /^\p{Script=Han}+$/u.test(segment)) add(segment, score);
    }
  };
  addWords(safeText(title, 220), 12);
  addWords(text, 1);

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, MAX_ARTICLE_TAGS)
    .map(([term]) => term)
    .join(", ");
}

module.exports = { makeSlug, generateSummary, generateSeoKeywords };
