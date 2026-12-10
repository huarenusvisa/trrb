import {sourceWithinCollectionWindow} from './news-editorial-policy.mjs';

// The publisher explicitly commissioned these saved materials after intake.
// This permits another editorial pass, never a factual or freshness approval.
export const ASSIGNED_CHINA_BATCH_VERSION = 'china-81-20261208-review-v2';
export const ASSIGNED_CHINA_BATCH_FROM = '2026-12-08T05:00:00Z';
export const ASSIGNED_CHINA_BATCH_TO = '2026-12-08T19:39:08.619Z';
export const ASSIGNED_CHINA_BATCH_IDS = Object.freeze([8517,8518,8519,8520,8521,8522,8523,8524,8525,8526,8527,8528,8529,8530,8531,8532,8533,8534,8535,8536,8537,8538,8539,8540,8541,8542,8543,8544,8545,8546,8547,8548,8549,8550,8551,8552,8553,8554,8555,8556,8557,8558,8559,8560,8561,8562,8563,8564,8565,8566,8567,8568,8569,8570,8571,8572,8573,8574,8575,8576,8577,8578,8579,8580,8581,8582,8583,8584,8585,8586,8587,8588,8589,8590,8591,8592,8593,8594,8595,8596,8597]);
const originals = new Map([[8517,"x:bbcchinese:2130197094623547891"],[8518,"x:bbcchinese:2130196177291235525"],[8519,"x:bbcchinese:2130184976452739525"],[8520,"x:bbcchinese:2130178045298282599"],[8521,"x:hkfp:2130136858159882732"],[8522,"x:zaobaosg:2130135953377280224"],[8523,"x:whyyoutouzhele:2130210782562381910"],[8524,"x:whyyoutouzhele:2130198189445616062"],[8525,"x:whyyoutouzhele:2130165480036167817"],[8526,"x:whyyoutouzhele:2130145341391405097"],[8527,"x:zaobaosg:2130211205046239414"],[8528,"x:focus_taiwan:2130199448240427130"],[8529,"x:zaobaosg:2130173163950485540"],[8530,"x:whyyoutouzhele:2130160440722465001"],[8531,"x:zaobaosg:2130165893292278080"],[8532,"x:focus_taiwan:2130164754438336801"],[8533,"x:voachinese:2130157925536555284"],[8534,"x:zaobaosg:2130146229908582509"],[8535,"x:zaobaosg:2130143387818877357"],[8536,"x:whyyoutouzhele:2130200706095440220"],[8537,"x:whyyoutouzhele:2130195682636263719"],[8538,"x:whyyoutouzhele:2130188125934653865"],[8539,"x:whyyoutouzhele:2130180578024579343"],[8540,"x:whyyoutouzhele:2130170507366433257"],[8541,"x:whyyoutouzhele:2130154149584998626"],[8542,"x:whyyoutouzhele:2130150374854279553"],[8543,"x:whyyoutouzhele:2130135280699265125"],[8544,"x:chinesehotnews:2130180577064284367"],[8545,"x:wanjunxie:2130138887423226350"],[8546,"x:wanjunxie:2130138339810398533"],[8547,"x:wanjunxie:2130136705109745913"],[8548,"x:whyyoutouzhele:2130266137438847098"],[8549,"x:whyyoutouzhele:2130235938357879233"],[8550,"x:whyyoutouzhele:2130251037835423868"],[8551,"x:whyyoutouzhele:2130232890394886454"],[8552,"x:zaobaosg:2130267927219732860"],[8553,"x:bbcchinese:2130221390766989747"],[8554,"x:zaobaosg:2130215282962493694"],[8555,"x:whyyoutouzhele:2130261104366334219"],[8556,"x:whyyoutouzhele:2130256083339956241"],[8557,"x:whyyoutouzhele:2130240979517186297"],[8558,"x:whyyoutouzhele:2130222097238512073"],[8559,"x:whyyoutouzhele:2130215805656973615"],[8560,"x:voachinese:2130298514295181517"],[8561,"x:zaobaosg:2130271420210962941"],[8562,"x:bbcchinese:2130271189473886608"],[8563,"x:whyyoutouzhele:2130321502343999696"],[8564,"x:whyyoutouzhele:2130306402954498359"],[8565,"x:whyyoutouzhele:2130301369785676029"],[8566,"x:whyyoutouzhele:2130286278172094529"],[8567,"x:whyyoutouzhele:2130316471037227160"],[8568,"x:whyyoutouzhele:2130296336402825346"],[8569,"x:zaobaosg:2130328498673770558"],[8570,"x:voachinese:2130326811972104465"],[8571,"x:zaobaosg:2130324231795708316"],[8572,"x:voachinese:2130317690795356200"],[8573,"x:voachinese:2130283493573734885"],[8574,"x:voachinese:2130282432024764821"],[8575,"x:zaobaosg:2130281600399139203"],[8576,"x:voachinese:2130279170995278078"],[8577,"x:voachinese:2130279085838414162"],[8578,"x:voachinese:2130278395044938004"],[8579,"x:whyyoutouzhele:2130326189063426091"],[8580,"x:whyyoutouzhele:2130311436035555781"],[8581,"x:whyyoutouzhele:2130291303661355132"],[8582,"x:whyyoutouzhele:2130281236761362480"],[8583,"x:whyyoutouzhele:2130276203831656925"],[8584,"x:voachinese:2130378087573631257"],[8585,"x:whyyoutouzhele:2130361770858680764"],[8586,"x:voachinese:2130364444454559968"],[8587,"x:wanjunxie:2130354020929982524"],[8588,"x:voachinese:2130351457132335195"],[8589,"x:hkfp:2130339748224856111"],[8590,"x:whyyoutouzhele:2130369316986011986"],[8591,"x:chinesehotnews:2130368313226379533"],[8592,"x:wanjunxie:2130341897008971948"],[8593,"x:wanjunxie:2130339346473681397"],[8594,"x:wanjunxie:2130332701202759946"],[8595,"x:wanjunxie:2130336744197456056"],[8596,"x:wanjunxie:2130331321436099013"],[8597,"x:whyyoutouzhele:2130384419731247174"]]);

export function assignedChinaBatchIdentity(row) {
  const at = Date.parse(row?.collected_at);
  return row?.pipeline === 'china-hot-li-teacher-v2'
    && originals.has(Number(row.id)) && typeof row.external_id === 'string'
    && originals.get(Number(row.id)) === row.external_id
    && Number.isFinite(at) && at >= Date.parse(ASSIGNED_CHINA_BATCH_FROM)
    && at <= Date.parse(ASSIGNED_CHINA_BATCH_TO);
}

export function assignedChinaBatchRetryEligible(row, now = Date.now()) {
  const p = row?.ai_payload || {};
  if (!assignedChinaBatchIdentity(row) || !['processing','failed','review_required'].includes(row.decision)
    || p.manual_editor_lock || p.manual_override || p.editor_rejected) return false;
  if (p.assigned_full_text_recovered && p.assigned_full_text_recovered !== p.assigned_full_text_reviewed) return true;
  if (p.assigned_china_batch_version !== ASSIGNED_CHINA_BATCH_VERSION) return true;
  // Fixable copy defects re-enter the writer with the actual review feedback.
  // Unsubstantiated claims and unresolved age evidence cannot spin indefinitely.
  const fixableCopy = row.decision === 'review_required'
    && /正文不足800|未达到800|归因|标题不得|可读性|栏目不一致|新闻主体无法分类/.test(row.decision_reason || '');
  return (fixableCopy || (row.decision === 'failed' && p.status === 'technical_retry_scheduled'))
    && Number(p.assigned_china_batch_attempts || 0) < 3
    && now - Date.parse(row.updated_at) >= 65 * 60_000;
}

export function assignedChinaBatchSourceAllowed(sourceDate, identity, now = Date.now()) {
  return sourceWithinCollectionWindow(sourceDate, now) || assignedChinaBatchIdentity(identity);
}

export function assignedChinaBatchAttempt(row) {
  return {...(row.ai_payload?.assigned_full_text_recovered ? {assigned_full_text_reviewed:row.ai_payload.assigned_full_text_recovered} : {}), assigned_china_batch_version: ASSIGNED_CHINA_BATCH_VERSION,
    assigned_china_batch_attempts: Number(row?.ai_payload?.assigned_china_batch_attempts || 0) + 1};
}

export function preserveAssignedChinaBatchState(live, next) {
  if (!next || !assignedChinaBatchIdentity(live)) return next;
  const p = live.ai_payload || {};
  return {...next, ...Object.fromEntries(Object.entries(p).filter(([key])=>key.startsWith('assigned_full_text_') && key!=='assigned_full_text_reviewed')), ...(next.assigned_full_text_reviewed || p.assigned_full_text_reviewed ? {assigned_full_text_reviewed:next.assigned_full_text_reviewed || p.assigned_full_text_reviewed} : {}), ...(p.assigned_china_batch_version ? {
    assigned_china_batch_version:p.assigned_china_batch_version,
    assigned_china_batch_attempts:p.assigned_china_batch_attempts,
  } : {})};
}

// A publisher-requested delayed completion evaluates the original news window
// at intake, without altering the event, source or publication dates. No other
// batch can opt into this exception by setting a free-form flag.
export function assignedChinaBatchReviewTime(identity, now = Date.now()) {
  return assignedChinaBatchIdentity(identity) ? Math.min(now, Date.parse(identity.collected_at)) : now;
}
