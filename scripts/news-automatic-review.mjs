import {SINGLE_SOURCE_REVIEW_VERSION,isSingleSourcePolicyHold} from './news-single-source-review.mjs';
import {sourceWithinCollectionWindow} from './news-editorial-policy.mjs';

export const AUTOMATIC_REVIEW_VERSION = 'ordinary-auto-review-20261129-v2';
export const ROUTING_REVIEW_VERSION = 'primary-event-route-20261129-v1';

// A rollout retry repairs an automated gate once. An editor decision is never
// inferred from the old collector's blanket manual_review_required flag.
export function automaticReviewRecoveryEligible(candidate, now = Date.now()) {
  const payload = candidate?.ai_payload || {};
  if (candidate?.decision !== 'review_required' || payload.manual_editor_lock === true
    || payload.manual_override === true || payload.editor_rejected === true) return false;
  if (isSingleSourcePolicyHold(candidate.decision_reason) && payload.single_source_review_version !== SINGLE_SOURCE_REVIEW_VERSION) {
    return sourceWithinCollectionWindow(candidate.raw_payload?.source_created_at || candidate.collected_at, now);
  }
  if (payload.automatic_review_version === AUTOMATIC_REVIEW_VERSION
    && !(/栏目不一致或新闻主体无法分类/.test(candidate.decision_reason || '')
      && payload.routing_review_version !== ROUTING_REVIEW_VERSION)) return false;
  if (!sourceWithinCollectionWindow(candidate.raw_payload?.source_created_at || candidate.collected_at, now)) return false;
  return /时效证据不足|政治线索待核查|按非官方来源规则等待人工审核|栏目不一致或新闻主体无法分类/.test(candidate.decision_reason || '');
}
