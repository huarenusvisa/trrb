// Published-only reconciliation is independent of the original collection source.
export function chrtPublishedQuery(since) {
  return {
    select:'id,title,summary,content,category_name,source_url,source_account,source_platform,source_post_id,source_created_at,published_at,created_at,updated_at,primary_section,topic_key,metadata',
    category_name:'in.(中国热门头条,热门头条,中国政治,中国官场)',status:'eq.published',visibility:'eq.public',
    archived_at:'is.null',hidden_at:'is.null',published_at:'lte.'+new Date().toISOString(),
    ...(since?{or:`(created_at.gte.${since},updated_at.gte.${since})`}:{}),
    order:'created_at.asc,id.asc',
  };
}
export function isPoliticalPersecution(row) {
  return /政治迫害|政治犯|良心犯|言论.{0,12}(拘|捕|打压|获刑|判刑)|宗教.{0,12}(迫害|拘|捕|打压)|维权|維權|上访|上訪|访民|訪民|寻衅滋事|尋釁滋事|煽动颠覆|煽動顛覆|强迫失踪|強迫失蹤|秘密拘押|强拆|強拆|酷刑|异议人士|異議人士|人权律师|人權律師|政治观点|政治觀點|国保|國保/.test([row.title,row.summary,row.content].join(' '));
}
export function chrtReceiptStats(receipt,expected) {
  if(receipt?.ok!==true || receipt.received!==expected)throw new Error('CHRT同步未返回有效接收确认');
  const excluded=(receipt.results || []).filter(result=>result.status==='not-human-rights').length;
  if(Number(receipt.rejected || 0)!==excluded)throw new Error('CHRT同步存在未解释的拒收记录');
  return {received:Number(receipt.received)||0,inserted:Number(receipt.inserted)||0,duplicates:Number(receipt.duplicates)||0,rejected:Number(receipt.rejected)||0,removed:Number(receipt.removed)||0,excluded};
}
