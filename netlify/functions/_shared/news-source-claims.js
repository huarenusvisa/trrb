const crypto = require('node:crypto');
const VERSION = 'source-bound-claims-20261129-v1';

function sourceClaimErrors(article, {source = '', research = '', imageText = ''} = {}) {
  const title = String(article?.title || ''), content = String(article?.content || '');
  const evidence = `${source}\n${research}\n${imageText}`, errors = [];
  const uncertain = /据称|據稱|据传|據傳|传闻|傳聞|网传|網傳|未经证实|未經證實|尚未证实|尚未證實|\bunconfirmed\b|\brumou?rs?\b/i.test(source);
  const response = /否认|否認|澄清|辟谣|闢謠|裁定|判决|判決|驳回|駁回/.test(title);
  if (uncertain && !response) {
    if (!/网传|網傳|传闻|傳聞|未.{0,3}证实|未.{0,3}證實|被指|涉嫌|声称|聲稱/.test(title)) errors.push('原材料明确为未证实说法，标题不得写成确定事实');
    if (!/未.{0,5}(?:证实|證實|核实|核實)|网传|網傳|据称|據稱|声称|聲稱/.test(content.slice(0,300))) errors.push('未证实说法须在导语准确标明性质与证据缺口');
  }
  const attributionFamilies = [
    [/(?:分析人士|业内人士|業內人士|行业人士|行業人士|专家|專家).{0,12}(?:指出|表示|认为|認為|称|稱)/, /分析人士|业内人士|業內人士|行业人士|行業人士|专家|專家|\banalysts?\b|\bexperts?\b/i, '专家或分析人士发言'],
    [/据知情人士|據知情人士|知情人士透露/, /知情人士|匿名(?:官员|官員|人士)|\b(?:insider|anonymous|people familiar)\b/i, '知情人士'],
    [/(?:受害者|当事人|死者|被捕者)?家属.{0,12}(?:表示|谴责|譴責|要求|透露|称|說)/, /家属|家屬|\bfamil(?:y|ies)\b/i, '家属发言'],
    [/(?:维权|維權|人权|人權)组织.{0,12}(?:表示|谴责|譴責|要求|呼吁|呼籲)/, /(?:维权|維權|人权|人權)组织|rights (?:group|organization)/i, '组织回应'],
  ];
  for (const [claim, support, label] of attributionFamilies) if (claim.test(content) && !support.test(evidence)) errors.push(`输入材料未提供${label}，不得补造`);
  return errors;
}

function mayHoldAutomaticPublication(article) {
  const m = article?.metadata || {};
  const locked = article?.reviewed_by || m.reviewed_by || m.reviewed_at || m.manual_editor_lock || m.manual_override || m.manual_content_review || m.human_category_override || m.editorial_lock || m.editor_locked;
  const digest = crypto.createHash('sha256').update(`${article?.title || ''}\n${article?.content || ''}`).digest('hex');
  return !locked && article?.status === 'published' && article?.visibility === 'public'
    && article.automation_source === 'china-hot-li-teacher-v2' && m.automatic_publish === true
    && article.review_status === 'automatic_china_hot' && m.reviewed_content_sha256 === digest;
}

function automaticPublicationHold(article, reason, time = new Date().toISOString()) {
  if (!mayHoldAutomaticPublication(article)) throw new Error('自动纠错不能覆盖人工锁定、编辑改稿或非本流程文章');
  return {status:'draft', visibility:'private', review_status:'auto_review_pending', updated_at:time,
    metadata:{...article.metadata,automatic_publish:false,manual_review_required:false,publication_blocked_until_edited:true,
      first_published_at:article.metadata?.first_published_at || article.metadata?.original_published_at || article.published_at,
      automatic_publication_hold:{version:VERSION,at:time,reason},review_status:'auto_review_pending'}};
}
module.exports = {VERSION,sourceClaimErrors,mayHoldAutomaticPublication,automaticPublicationHold};
