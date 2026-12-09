// A single readable post is a reporting source, not independent confirmation.
// A policy correction requests a new review; it never turns failed verdicts true.
export const SINGLE_SOURCE_REVIEW_VERSION = 'single-source-report-20261209-v1';
export const SINGLE_SOURCE_REVIEW_INSTRUCTIONS = '\n普通单源报道专项规则：本次任务是依据已取得的原文、图片及上下文编写有归因的报道，不是调查并独立证实原帖所述事件。原帖本身就是引用源，不要求第二媒体、官网、权威机构回应或独立确认。grounded判断成稿是否忠实于输入文字和图片、有没有新增无依据细节，不以事件未经独立证实为false；sufficient判断原文、画面和相关上下文能否支撑这篇800字普通报道，不以来源只有一家为false。primary_source_supports_core可为false，source_chain_complete可为false；自然说明消息性质且忠实呈现材料时，attributed_source可为true。必须继续检查实际可读材料、归因、字数、同事件、日期、严重个人指控及编造；未核实说法不能改成确定事实。若仍不通过，reason必须指出成稿哪一项具体陈述超出材料，或具体缺少的内容，禁止只写缺少官方/权威确认或第二来源。此规则不用于要求独立来源的深度稿或须核官方原判的法律裁决稿。';

export function isSingleSourcePolicyHold(reason) {
  const text=String(reason || '');
  if (/虚构|编造|伪造|日期错误|已确认重复|严重个人指控/.test(text)) return false;
  return /(?:缺乏|缺少|未获|未见|未检索到|没有).{0,25}(?:官方|权威媒体|独立来源|第二来源|外部背景)|仅(?:为|有).{0,15}(?:社交媒体|单一来源)/u.test(text);
}

export function singleSourcePolicyRecheckNeeded(article, sourceText) {
  return article?.editorial_depth === 'standard'
    && String(sourceText || '').trim().length >= 30
    && isSingleSourcePolicyHold(article.editorial_review?.reason);
}
