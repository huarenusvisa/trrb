'use strict';
const { createHash } = require('node:crypto');
const { articleTags, MAX_ARTICLE_TAGS } = require('../../../article-tag-values.js');
const { generateSummary } = require('./article-seo');
const { firstPublication } = require('./first-publication');
const writingStandard = require('./news-writing-standard');
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const HTTPS = /^https:\/\/[^\s]+$/;
const RESERVED = /自动加工未完成|未经编辑不得发布|【编辑提示】|此稿未通过自动加工质量检查/;

function problem(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

async function republishArticle(input, actor, rest, { validateExternalCover, assertNoPublishedDuplicate }) {
  if (!['owner', 'editor'].includes(actor?.admin?.role) || !UUID.test(actor?.user?.id || '')) {
    throw problem('这个账号没有发布权限。', 403);
  }
  const id = String(input.article_id || '');
  const categoryId = String(input.category_id || '');
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const content = typeof input.content === 'string' ? input.content.replace(/\r\n?/g, '\n').trim() : '';
  const tags = typeof input.tags === 'string' ? input.tags.trim() : '';
  if (!UUID.test(id) || !UUID.test(categoryId) || !title || title.length > 220 ||
      !content || content.length > 100000 || tags.length > 2000 || /\0/.test(title + content + tags) || RESERVED.test(content)) {
    throw problem('请选择有效栏目，并填写完整标题和正文；请先移除正文中的内部编辑提示。', 400);
  }
  const normalizedTags = articleTags(tags);
  if (normalizedTags.length > MAX_ARTICLE_TAGS) throw problem('每篇文章最多5个标签。', 400);
  const cover = validateExternalCover(input.cover_image);
  const [articles, categories] = await Promise.all([
    rest('articles', { query: { id: 'eq.' + id, select: 'id,title,category_id,category_name,metadata,automation_source,source_url,status,published_at,created_at,updated_at', limit: 1 }, timeoutMs: 5000 }),
    rest('categories', { query: { id: 'eq.' + categoryId, is_active: 'eq.true', select: 'id,name', limit: 1 }, timeoutMs: 5000 })
  ]);
  const article = articles?.[0], category = categories?.[0];
  if (!article) throw problem('找不到待修改的文章。', 404);
  if (!category) throw problem('所选栏目不存在或已停用，请重新选择。', 400);
  if (article.updated_at !== input.expected_updated_at) {
    throw problem('这篇文章已被更新。请保留当前修改，重新打开文章后再提交。', 409);
  }
  writingStandard.assertPublishTitle(title, { existingTitle: article.title, existingStatus: article.status, designatedTitle: article.metadata?.designated_title });
  writingStandard.assertReaderBody(content);
  if (title !== article.title || article.status !== 'published') await assertNoPublishedDuplicate(title, id);
  const now = new Date().toISOString();
  const metadata = { ...article.metadata };
  const publishedAt = await firstPublication(article, rest, now);
  metadata.first_published_at = publishedAt;
  if (category.id !== article.category_id || category.name !== article.category_name) {
    metadata.human_category_override = category.name;
  }
  if (article.automation_source === 'china-hot-li-teacher-v2') {
    if (!HTTPS.test(article.source_url || '')) throw problem('这篇采编稿缺少有效来源，请先补齐来源再发布。', 422);
    const bodyText = content.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/^(?:图|图片|图注)[：:][^\n]*(?:\n|$)/gm, '').replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '');
    if ((bodyText.match(/[㐀-鿿]/g) || []).length < 800) {
      throw problem('采编稿修改后的正文至少需要800个中文字符，不计标题、图注和链接。', 422);
    }
    metadata.publisher_authorized_release = {
      version: '1',
      approved: true,
      content_sha256: createHash('sha256').update(title + '\n' + content).digest('hex'),
      source_url: article.source_url,
      approved_by: actor.user.id,
      instruction: 'Authenticated editor explicitly selected publish for this revision.',
      approved_at: now
    };
    metadata.automatic_review_pending = false;
    metadata.publication_blocked_until_edited = false;
    metadata.manual_review_required = false;
    metadata.review_status = 'publisher_authorized_release';
    metadata.manual_content_review = true;
    metadata.reviewed_at = now;
    metadata.reviewed_by = actor.user.id;
    metadata.reviewed_content_sha256 = metadata.publisher_authorized_release.content_sha256;
    if (!HTTPS.test(cover)) metadata.homepage_focus_override = 'exclude';
  }
  // A republished correction must not keep claims from the superseded draft in cards or social previews.
  const summary = generateSummary(content, title);
  const rows = await rest('articles', {
    method: 'PATCH',
    query: { id: 'eq.' + id, updated_at: article.updated_at == null ? 'is.null' : 'eq.' + article.updated_at, select: 'id,status,visibility,category_name,publication_path' },
    body: {
      title, content, summary, seo_description: summary, cover_image: cover, category_id: category.id, category_name: category.name,
      seo_keywords: normalizedTags.join(', '), seo_title: title, metadata, status: 'published', visibility: 'public',
      published_at: publishedAt,
      ...(article.automation_source === 'china-hot-li-teacher-v2' ? {review_status: 'publisher_authorized_release'} : {}),
      updated_at: now
    },
    prefer: 'return=representation',
    timeoutMs: 12000
  });
  if (!rows?.[0]) throw problem('文章在保存前有了新版本，请重新打开后再提交。', 409);
  if (article.automation_source === 'china-hot-li-teacher-v2') {
    try {
      await rest('news_candidates', {
        method: 'PATCH',
        query: {article_id: 'eq.' + id, pipeline: 'eq.china-hot-li-teacher-v2', decision: 'in.(processing,review_required,failed)'},
        body: {decision: 'published', decision_reason: '编辑核准并经现有CMS发布，保留原文章ID', proposed_section: category.name, processed_at: now, updated_at: now},
        prefer: 'return=minimal', timeoutMs: 5000
      });
    } catch (error) {
      // The article is already public. Do not report a failed publication or invite a duplicate submit.
      console.error('Candidate publication reconciliation failed', {articleId:id, status:error.statusCode || 500});
      return {...rows[0], candidate_reconciliation_pending:true};
    }
  }
  return rows[0];
}
module.exports = { republishArticle };
