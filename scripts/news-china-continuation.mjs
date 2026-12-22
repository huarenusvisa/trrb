// Re-enter editing, never approve publication. The existing writer/reviewer,
// event freshness, dedupe, media and shared-budget gates still run afterwards.
export function chinaEditorialContinuationEligible(candidate, qualified, now = Date.now()) {
  const p = candidate?.ai_payload || {};
  if (qualified?.route !== 'china' || qualified?.accepted !== true
    || candidate?.pipeline !== 'china-hot-li-teacher-v2'
    || candidate?.decision !== 'review_required') return false;
  if (p.manual_editor_lock === true || p.manual_override === true || p.editor_rejected === true
    || p.manual_review_required === true || p.budget_deferred === true) return false;
  const reason = String(candidate.decision_reason || '');
  if (/已确认重复|同一事件重复|旧闻|旧事|无实质新进展|严重个人指控|政治线索待核查|无依据扩写:细节|来源.*(?:不明|无法核实)/u.test(reason)) return false;
  if (!/时效证据不足|正文不足(?:400|800)字|正文仅\d+个中文字符|输入材料未提供专家或分析人士发言|reader_flow|可读性|句子不通顺/u.test(reason)) return false;
  const sourceAt = Date.parse(candidate.raw_payload?.source_created_at || '');
  if (!Number.isFinite(sourceAt) || sourceAt > now || now - sourceAt > 24 * 3600000) return false;
  if (String(candidate.raw_text || '').trim().length < 30) return false;
  const attempts = Number(p.automatic_retry_attempts || 0);
  if (!Number.isInteger(attempts) || attempts < 0 || attempts >= 3) return false;
  const last = Date.parse(candidate.processed_at || candidate.updated_at || '');
  if (!Number.isFinite(last) || now - last < 30 * 60000) return false;
  return true;
}
