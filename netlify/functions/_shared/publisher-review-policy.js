const writingStandard = require('./news-writing-standard.js');
const INSTRUCTION = '未通过刊前审核的材料仅保留为私有草稿，不得以历史授权自动改为公开。';
function evidencePendingArticle(draft, rawText, reason, time = new Date().toISOString(), edited) {
  const raw=String(rawText || '').replace(/\\n/g,'\n').trim();
  if (raw.replace(/\s/g,'').length < 20 || !/^https:\/\//.test(draft?.source_url || '')) throw new Error('缺少具体来源材料');
  if (!edited || edited.appears_old_news || edited.editorial_review?.single_event!==true || edited.editorial_review?.grounded!==true || edited.editorial_review?.analysis_grounded!==true || edited.editorial_review?.court_status_correct!==true) throw new Error('资料待核实不等于可以发布未经采写或无事实依据的线索');
  const usPolitics=draft.category_name==='美国时政' || draft.primary_section==='美国时政';
  const n=writingStandard.assertEditedContent({...edited,source_name:draft.source_name,source_account:draft.source_account},{usPolitics});
  const title=String(edited.title).trim().replace(/^来源消息[：:]/,'');
  const content=String(edited.content).trim();
  const summary=String(edited.summary || '').trim();
  return {...draft,title,summary,content,seo_title:title,seo_description:summary,status:'draft',visibility:'private',published_at:null,updated_at:time,cover_image:'',image_alt:'',review_status:'auto_review_pending',risk_flags:['unverified_public_claim'],
    metadata:{...draft.metadata,automatic_publish:false,manual_review_required:false,requires_editor_review:false,automatic_review_pending:true,publication_blocked_until_edited:true,review_status:'auto_review_pending',post_publication_review_status:null,post_publication_review_reason:null,editorial_hold_reason:String(reason || '资料不足'),publication_mode:'review_before_publication',editorial_depth:n>=800?'standard':'brief',body_character_count:n,editorial_standard_version:writingStandard.VERSION,daily_deep_commission:false,homepage_focus_override:'exclude',source_text_original:raw,reviewed_content_sha256:null,editorial_review:edited.editorial_review,
      publisher_authorized_release:null}};
}
function evidenceHoldEligible(reason) {
  const text=String(reason || '');
  return /不足|素材|资料|材料|来源链|独立来源|证据/.test(text) && !/旧闻|时效|总统|栏目不一致|无法分类|多主题|重复|虚构|配图|图片/.test(text);
}
module.exports={evidencePendingArticle,evidenceHoldEligible,INSTRUCTION};
