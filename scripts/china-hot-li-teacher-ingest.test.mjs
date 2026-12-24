#!/usr/bin/env node
import './news-assigned-china-batch.test.mjs';
import './news-china-continuation.test.mjs';
import {makeAttributionExplicit,preferredPublicationSource,publicAttributionText} from './news-attributed-report-policy.mjs';
import {expandShortCopy} from './news-short-copy-expand.mjs';
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { applyUnsupportedClaimReview, articleFreshnessContext, chinaArticleFreshnessOptions, reviewNewChinaPostMaterial, polishChinaSourceLead, buildBatchPendingCandidate, chinaBatchLimitReason, compareChinaQueue, recheckRetainedArticle, tweetFromCandidate, resolvePublicationRoute, recentPublishedArticlesForChrt, syncPublishedArticlesToChrt, isProviderCreditFailure, assertPublicationQuality, bodyCharacterCount, isHeadlineDigest, buildCandidate, buildChrtRecord, buildPublishedArticle, buildReviewDraft, containsBoilerplate, deriveDraftTitle, editorialTarget, formatNewsParagraphs, generateArticle, isThinSourceMaterial, isPureCommercialPromotion, qualifyTweet, requiresBackgroundResearch, shouldRetryCandidate, similarity, targetLength } from "./china-hot-li-teacher-ingest.mjs";

// Distinct characters isolate length/transport tests from the repetition gate.
const qualityBody = "重庆学校公布开学时间与后续教学安排。" + Array.from({ length: 9 }, (_, j) => Array.from({length:92},(_,i)=>String.fromCharCode(0x4e00+j*92+i)).join("")+"。").join("\n\n");

test('不足400字只补有据差额，写完即停，不再凑到800字', async t => {
  const short = qualityBody.slice(0, 250);
  const count = bodyCharacterCount(short);
  assert.ok(count < 400);
  const addition = Array.from({length: 400}, (_, i) => String.fromCharCode(0x6500 + i)).join('') + '。';
  const source = {url:'https://example.com/school-notice',title:'同一学校的完整公告'};
  const tweet = {...chinaTweet, context_research_attempted:true, short_copy_research_attempted:true,
    context_research:{text:'同一事件的安排、时间线与具体措施。',sources:[source]}};
  let writes=0, expansions=0, reviews=0;
  t.mock.method(globalThis,'fetch', async (_url, options) => {
    const input=JSON.parse(options.body);
    const kind=input.text?.format?.name;
    if(kind==='news_short_copy_expansion') {
      expansions++;
      const evidence=JSON.parse(input.input[0].content[0].text);
      assert.equal(input.input[0].content[1].type,'input_image');
      assert.equal(input.input[0].content[1].image_url,chinaTweet.media[0].url);
      assert.equal(evidence.body_chinese_characters,count);
      assert.equal(evidence.requested_additional_chinese_characters,Math.max(250,600-count));
      assert.match(JSON.stringify(input.input),/school-notice/);
      return Response.json({output_text:JSON.stringify({content:addition,sufficient:true,missing_evidence:''})});
    }
    if(kind==='china_hot_editorial_review') {
      reviews++;
      assert.match(JSON.stringify(input.input),new RegExp(addition.slice(0,20)));
      return Response.json({output_text:JSON.stringify(editorial_review)});
    }
    writes++;
    return Response.json({output_text:JSON.stringify({title:'重庆学校公布开学安排',summary:'校方公布具体安排。',content:short,source_sufficient:true,appears_old_news:false,editorial_depth:'standard'})});
  });
  const article=await generateArticle(qualifyTweet(tweet),tweet);
  assert.equal(writes,1);assert.equal(expansions,1);assert.equal(reviews,1);
  assert.ok(bodyCharacterCount(article.content)>=400);
  const published=buildPublishedArticle(tweet,qualifyTweet(tweet),article);
  assert.equal(published.status,'published');
  assert.equal(published.metadata.body_character_count,bodyCharacterCount(article.content));
  assert.deepEqual(published.supporting_sources,[source]);
});

test('补写不足可以继续补齐，不能靠重复段落或素材不足标志绕过质量检查',async()=>{
  const draft={title:'学校安排',content:'甲'.repeat(200),source_sufficient:true};
  let calls=0;
  const expanded=await expandShortCopy({draft,source:'公告',invoke:async()=>({content:(++calls===1?'乙':'丙').repeat(160),sufficient:true}),countBody:bodyCharacterCount});
  assert.equal(calls,2);assert.equal(bodyCharacterCount(expanded.content),520);
  calls=0;
  const repeated=await expandShortCopy({draft,source:'公告',invoke:async()=>{calls++;return {content:draft.content,sufficient:true};},countBody:bodyCharacterCount});
  assert.equal(repeated.content,draft.content);assert.equal(calls,1);
  const unsupported=await expandShortCopy({draft,source:'公告',invoke:async()=>({content:'乙'.repeat(500),sufficient:false,missing_evidence:'没有材料支持'}),countBody:bodyCharacterCount});
  assert.equal(unsupported.content,draft.content);
  assert.throws(()=>assertPublicationQuality(chinaTweet,{...unsupported,editorial_review}),/400/);
  const ungrounded={...draft,content:qualityBody,editorial_review:{...editorial_review,grounded:false}};
  assert.throws(()=>assertPublicationQuality(chinaTweet,ungrounded),/采编质量拦截/);
});
const editorial_review = { reader_flow_ok: true, reader_flow_issue: "", fresh_hot_event:true,freshness_evidence:"原文与原始公告支持本次新进展", independent_sources:true,data_verified:true,data_context:true,news_upstream:true,news_downstream:true,event_upstream:true,event_downstream:true,reader_impact_examined:true, single_event: true, grounded: true, sufficient: true, image_relevant: true, court_status_correct: true, depth_appropriate: true, analysis_grounded: true, source_chain_complete: true, cover_index: 0, image_description: "校方公布的开学安排通知", reason: "输入材料支持成稿" };

const chinaTweet = {
  id: "123", created_at: new Date().toISOString(), lang: "zh",
  text: "8月23日，重庆市一所中学发布通知，因持续高温天气调整开学安排。当地教育部门表示将根据天气情况继续评估。",
  public_metrics: { like_count: 20 }, media: [{ type: "photo", url: "https://pbs.twimg.com/media/school.jpg", width: 1200, height: 800 }],
};

test("独立原始报道存在时，X转帖日期不能替代事件日期", () => {
  const apUrl = "https://apnews.com/article/hearing";
  const tweet = {
    id: "2128796453862551581",
    created_at: "2026-12-04T10:20:00.000Z",
    context_research: {
      web_search_completed: true,
      text: "2026年12月3日，美国参议院举行公开听证会。",
      sources: [{ url: apUrl, kind: "web_evidence", tool_cited: true }],
    },
  };
  const qualified = { text: "12月4日，社交平台转发了听证会片段。" };
  const article = { editorial_review: {
    primary_source_url: apUrl,
    primary_source_name: "AP News",
    primary_source_supports_core: true,
  }};
  const primaryContext = articleFreshnessContext(tweet, qualified, article);
  assert.deepEqual(primaryContext.sources, []);
  assert.equal(primaryContext.research, tweet.context_research);
  assert.equal(articleFreshnessContext(tweet, qualified, {}).sources.length, 2);
});

test("中国新闻及中国政治人物内容进入中国热门头条池", () => {
  const result = qualifyTweet(chinaTweet);
  assert.equal(result.accepted, true);
  assert.equal(qualifyTweet({ id: "politics", text: "中央纪委国家监委通报，一名省级官员因严重违纪违法接受纪律审查和监察调查，相关程序正在进行。具体调查结果仍以官方后续公布为准。" }).accepted, true);
  const candidate = buildCandidate(chinaTweet, result, "2026-08-23T09:00:00.000Z");
  assert.equal(candidate.proposed_section, "中国热门头条");
  assert.equal(candidate.decision, "processing");
  assert.equal(candidate.pipeline, "china-hot-li-teacher-v2");
  assert.equal(candidate.ai_payload.processing_version, "unified-news-research-2000-3500-v2");
});

test("中国热门头条采用400至1500字目标，事实写完即停", () => {
  for (const source of ["短文", "中".repeat(300), "中".repeat(1200)]) {
    assert.deepEqual(targetLength(source, 1), { min: 400, max: 1500, band: "正文400至1500个中文字符，事实写完即停，不凑字" });
  }
});

test("总编辑可按选题价值选择3500至5500字深度稿，标题型素材强制补链", () => {
  assert.deepEqual(editorialTarget("deep"), { min: 3500, max: 5500, band: "深度稿3500至5500个中文字符，解释因果、节点、数据与可能方向" });
  assert.equal(isThinSourceMaterial("北京国家信访局门口：两名访民喝农药自杀"), true);
  assert.equal(isThinSourceMaterial(chinaTweet.text), false);
});

test("高影响短材料必须补背景，所有稿型按语义分段", () => {
  assert.equal(requiresBackgroundResearch("美国军方称一份AI错误情报报告险些导致中国船只被误判。"), true);
  assert.equal(requiresBackgroundResearch("某社区周末调整垃圾收集时间，居民可按新安排投放。"), false);
  const formatted = formatNewsParagraphs("第一段交代事件。第二段补充时间线。第三段说明已确认的后续。", "standard");
  assert.equal(formatted.split("\n\n").length, 3);
  const brief = formatNewsParagraphs("先交代最新进展。再说明已经核实的背景。", "brief");
  assert.equal(brief.split("\n\n").length, 2);
});

test("栏目资格同时检查原文与成稿，拒绝把无关外国稿标为中国头条", () => {
  const tweet = { ...chinaTweet, text: "9月13日，胖东来创始人于东来发文称，新员工将为学员性质，合同四年不续签。" };
  const qualified = qualifyTweet(tweet);
  const copy = { title: "胖东来新员工将为学员性质", summary: "于东来公布员工培养安排。", content: qualityBody, editorial_review };
  const body = buildPublishedArticle(tweet, qualified, copy);
  assert.equal(body.metadata.source_category_qualified, true);
  assert.equal(body.metadata.category_policy_version, "source-social-v3");
  assert.equal(body.metadata.human_category_override, undefined);
  const unrelated = { title: "美国国会讨论预算", summary: "美国讨论财政安排。", content: qualityBody, editorial_review };
  assert.throws(() => buildPublishedArticle(tweet, qualified, unrelated), /栏目不一致/);
  assert.throws(() => buildPublishedArticle(tweet, { ...qualified, accepted: false }, copy), /新闻主体无法分类/);
});

test("失败草稿使用短标题并明确阻止未经编辑直接发布", () => {
  const raw = "9月12日，有博主直播测试理想最新版智驾，从小路汇入主路时未预留足够安全反应时间，直播随后被封禁。";
  const title = deriveDraftTitle(raw);
  assert.ok(title.length <= 42);
  assert.doesNotMatch(title, /^9月12日/);
  const draft = buildReviewDraft({ ...chinaTweet, text: raw }, "需要编辑核对", "2026-08-23T09:00:00.000Z");
  assert.notEqual(draft.title, draft.content);
  assert.notEqual(draft.summary, draft.content);
  assert.equal(draft.metadata.publication_blocked_until_edited, true);
  assert.match(draft.content, /编辑提示/);
});

test("识别并阻止提醒、呼吁和宣传式凑字", () => {
  assert.equal(containsBoilerplate("画面显示路口停有两辆救护车，店铺招牌位于道路北侧。"), false);
  assert.equal(containsBoilerplate("警方提醒公众提高警惕，增强自我保护意识。"), true);
  assert.equal(containsBoilerplate("该事件凸显了加强公共安全的必要性。"), true);
  assert.equal(containsBoilerplate("书架显示视频制作者知识储备丰富，增强了说服力。"), true);
  assert.equal(containsBoilerplate("关键词：重庆 现场 新闻"), true);
  assert.equal(containsBoilerplate("seo_keywords: 湖北, 高三, 补课"), true);
  assert.equal(containsBoilerplate("该企业是知名大型央企。"), true);
  assert.equal(containsBoilerplate("视频中的声音昭示爆炸过程可能涉及多次燃爆。"), true);
  assert.equal(containsBoilerplate("现场整体氛围紧张，环境整洁、设施完善。"), true);
});

test("中国热门头条按内容查重并执行旧闻门禁", () => {
  assert.ok(similarity("西藏吉隆县泥石流救援行动持续推进", "西藏吉隆泥石流灾区救援持续推进") > 0.4);
  const script = fs.readFileSync(new URL("./china-hot-li-teacher-ingest.mjs", import.meta.url), "utf8");
  assert.match(script, /appears_old_news/);
  assert.match(script, /old_news_checked: true/);
  assert.match(script, /duplicate_check_days: source\.topicKey === REN_ZHENGFEI_TOPIC \? 180 : 730/);
  assert.match(script, /与近两年跨栏目已发布内容属于同一事件/);
});

test("发布稿保留媒体归因及原帖证据", () => {
  const qualified = qualifyTweet(chinaTweet);
  const article = buildPublishedArticle(chinaTweet, qualified, { title: "重庆一所中学因高温调整开学安排", summary: "重庆当地一所中学发布通知，调整开学安排。", content: qualityBody, editorial_review, seo_keywords: "重庆,高温,开学", target: targetLength(qualified.text) }, "2026-08-23T09:00:00.000Z");
  assert.equal(article.status, "published");
  assert.equal(article.visibility, "public");
  assert.equal(article.metadata.automatic_publish, true);
  assert.equal(article.metadata.unverified_public_claim, true);
  assert.equal(article.metadata.public_source_attribution, true);
  assert.equal(article.metadata.duplicate_check_days, 730);
  assert.doesNotMatch(article.content, /李老师|X平台|x\.com/);
});

test("视频原帖使用预览缩略图作为发布封面", () => {
  const videoTweet = {
    ...chinaTweet,
    id: "video-123",
    media: [{
      type: "video",
      url: "https://pbs.twimg.com/amplify_video_thumb/video.jpg",
      preview_image_url: "https://pbs.twimg.com/amplify_video_thumb/video.jpg",
    }],
  };
  const qualified = qualifyTweet(videoTweet);
  const article = buildPublishedArticle(videoTweet, qualified, {
    title: "重庆学校公布开学时间与后续教学安排",
    summary: "重庆学校公布了开学时间和后续教学安排。",
    content: qualityBody, editorial_review,
    seo_keywords: "重庆,现场",
    target: targetLength(qualified.text),
  }, "2026-08-23T09:00:00.000Z");
  assert.equal(article.cover_image, videoTweet.media[0].preview_image_url);
  assert.equal(article.image_alt, editorial_review.image_description);
});

test("已发布的X中国热门头条生成CHRT原生入站记录", () => {
  const qualified = qualifyTweet(chinaTweet);
  const article = buildPublishedArticle(chinaTweet, qualified, { title: "重庆维权人士被拘留，公开材料未说明地点", summary: "重庆一名维权人士被拘留，公开材料暂未提供更多细节。", content: qualityBody, editorial_review, seo_keywords: "重庆,维权,拘留", target: targetLength(qualified.text) }, "2026-08-23T09:00:00.000Z");
  const record = buildChrtRecord(article);
  assert.equal(record.sourcePlatform, "x");
  assert.equal(record.sourcePostId, "123");
  assert.equal(record.section, "中国热门头条");
  assert.equal(record.title, "重庆维权人士被拘留,公开材料未说明地点");
  assert.equal(record.originalText, qualified.text);
});

test("未自动发布的内容仍是可编辑、可人工发布的后台草稿", () => {
  const draft = buildReviewDraft(chinaTweet, "需要编辑核对", "2026-08-23T09:00:00.000Z");
  assert.equal(draft.status, "draft");
  assert.equal(draft.visibility, "private");
  assert.equal(draft.review_status, "auto_review_pending");
  assert.equal(draft.metadata.manual_review_required, false);
  assert.equal(draft.metadata.editable, true);
  assert.equal(draft.metadata.manual_publish_allowed, true);
  assert.match(draft.metadata.review_reason, /需要编辑核对/);
});

test("跨国新闻按主体分流，美国ICE新闻不再丢弃", () => {
  assert.equal(qualifyTweet({ id: "china-cars", text: "美国车企联盟致信国会，要求立法禁销中国车，并称此举涉及中国制造商在美国市场的销售、生产和进口安排。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "xinhua", text: "新华社时评关注农村高额彩礼问题，小红书相关讨论引发网友关注，话题直接涉及中国农村青年婚恋负担。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "security", text: "环球时报报道，国家安全部披露有人深夜翻进快递站偷取数据，国安部提示相关案件涉及数据安全。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "us", text: "8月23日，美国佛罗里达州警方宣布将与ICE开展联合执法行动，并公布新的移民拘留安排。" }).route, "ice");
  assert.equal(qualifyTweet({ id: "reply", text: chinaTweet.text, referenced_tweets: [{ type: "replied_to" }] }).accepted, false);
  assert.equal(qualifyTweet({ id: "rt", text: `RT @example: ${chinaTweet.text}` }).accepted, false);
  assert.equal(qualifyTweet({ id: "short", text: "北京地铁恢复运营。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "empty", text: "https://example.com" }).accepted, false);
});

test("缺图可发布文字稿，短讯仍须独立事实复核，跨纽约日不调用模型", async (t) => {
  const tweet = { ...chinaTweet, text: qualityBody };
  const qualified = qualifyTweet(tweet);
  let generated = { title: "重庆学校公布开学安排", summary: "学校公布时间安排", content: qualityBody, seo_keywords: "重庆", appears_old_news: false, old_news_reason: "", source_sufficient: true, rejection_reason: "" };
  let verdict = editorial_review;
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    if (String(_url).startsWith("https://api.x.com/")) return Response.json({data:[]});
    requests += 1;
    const input = JSON.parse(options.body);
    if (input.tools) return Response.json({output:[]});
    const reviewing = input.text.format.name === "china_hot_editorial_review";
    if (reviewing) assert.match(input.instructions,/短讯和普通稿不要求/);
    return Response.json({output_text:JSON.stringify(reviewing?verdict:generated)});
  });
  await assert.rejects(generateArticle(qualified,{...tweet,created_at:new Date(Date.now()-25*3600000).toISOString()}),/纽约当日/);
  assert.equal(requests,0);
  const textTweet={...tweet,media:[]};
  const textCopy=await generateArticle(qualified,textTweet);
  const published=buildPublishedArticle(textTweet,qualified,textCopy);
  assert.equal(published.cover_image,"");
  assert.equal(published.metadata.homepage_focus_override,"exclude");
  assert.equal(published.metadata.text_only_verified,true);
  generated={...generated,content:"重庆学校公布开学安排，具体时间已向在校学生及家长发出通知。原文说明调整是因持续高温，教育部门还将根据天气情况继续评估安排。"};
  await assert.rejects(()=>generateArticle(qualified,{...tweet}),/不足400/);
  generated={...generated,source_sufficient:false,rejection_reason:"只有标题，缺少报道事实"};
  await assert.rejects(generateArticle(qualified,{...tweet}),/缺少报道事实/);
  generated={...generated,source_sufficient:true,content:qualityBody};
  for (const field of ["single_event","grounded","sufficient","source_chain_complete"]) {
    verdict={...editorial_review,[field]:false,reason:"独立质检未通过"};
    await assert.rejects(generateArticle(qualified,{...tweet}),/独立质检未通过/);
  }
  verdict=editorial_review;
  const result=await generateArticle(qualified,{...tweet});
  assert.equal(result.content,qualityBody.normalize("NFKC"));
});

test("截图中的多主题宣传标题直接过滤，普通单事件报道保留为线索", () => {
  const raw = "深层巨变!AI末日警报炸响,科技巨头罕见喊煞车;川习会逼近,川普先给习近平下马威!「中南海保镳头子」罕见曝光,任正非家族失联疑云越挖越深【红朝禁闻";
  assert.equal(isHeadlineDigest(raw), true);
  assert.equal(qualifyTweet({ ...chinaTweet, text: raw }).reason, "headline-digest");
  assert.equal(isHeadlineDigest("习近平印度之行空手而回/华为任正非出事了?/王剑每日观察/20260914 来自 @YouTube"), true);
  assert.equal(isHeadlineDigest(chinaTweet.text), false);
});

test("发布边界不能绕过长度、质检及选图要求", () => {
  const article = { title: "重庆学校公布开学安排", content: qualityBody, editorial_review };
  const chars = Array.from({ length: 800 }, (_, i) => String.fromCharCode(0x4e00 + i)).join("");
  assert.equal(bodyCharacterCount(`<p>${chars}</p>`), 800);
  assert.equal(bodyCharacterCount(`正文<img alt="${chars}" src="https://example.com/cover.jpg">`), 2);
  assert.throws(() => assertPublicationQuality(chinaTweet, { ...article, content: chars.slice(0,299) }), /至少400|至少需要400/);
  assert.equal(assertPublicationQuality(chinaTweet, { ...article, content: chars.slice(0,400)+"。\n\n"+chars.slice(400)+"。" }), chinaTweet.media[0].url);
  assert.throws(() => assertPublicationQuality(chinaTweet, { ...article, content: "重庆地铁恢复正常运行，现场乘客陆续进站。".repeat(80) }), /重复/);
  assert.throws(() => assertPublicationQuality(chinaTweet, { ...article, editorial_review: undefined }), /缺少单一主题/);
  assert.throws(() => assertPublicationQuality(chinaTweet, { ...article, editorial_review: { ...editorial_review, cover_index: 10 } }), /合适配图/);
  assert.throws(() => buildPublishedArticle(chinaTweet, qualifyTweet(chinaTweet), { ...article, appears_old_news: true }), /旧闻/);
  const tweet = { ...chinaTweet, media: [{ type: "photo", url: "https://pbs.twimg.com/media/unrelated.jpg" }, ...chinaTweet.media] };
  const saved = buildPublishedArticle(tweet, qualifyTweet(tweet), { ...article, editorial_review: { ...editorial_review, cover_index: 1 } });
  assert.equal(saved.cover_image, chinaTweet.media[0].url, "采用质检选择的相关图片而不是第一张图片");
  assert.equal(shouldRetryCandidate({ decision: "failed", ai_payload: { quality_hold: true } }, { accepted: true }), false);
});

test("中国平台、城市、教育软件和国产汽车线索不会被错误过滤", () => {
  assert.equal(qualifyTweet({ id: "bilibili", text: "9月12日，B站一网友发布视频，用德国普通保安两小时的到手工资测试当地物价和购买力，引发中文网友讨论。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "zhidao", text: "9月11日，一名大学生发帖称，高校学习软件知到在开启VPN时提示检测到相关网络环境，担心使用记录被学校看到。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "dongguan", text: "9月11日，东莞实验中学高三学生因晚下课导致夜宵被抢完，校方随后在公告栏回应学生反映的问题。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "ningbo", text: "9月11日晚，宁波大学新生开学典礼突遇大雨，校长临时缩短讲稿并提前结束致辞。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "li-auto", text: "9月12日，有博主直播测试理想智驾，从小路汇入主路时未预留足够安全反应时间，随后紧急刹车。" }).accepted, true);
  assert.equal(qualifyTweet({ id: "ai", text: "9月12日，Anthropic与OpenAI首席执行官就人工智能发展速度发表意见，并讨论第三方评估机制和安全实践。" }).accepted, false);
});

test("商业产品宣传不进入中国头条，公共利益事件仍可采编", () => {
  const advertisement = "这款以20世纪为背景的时间旅行策略游戏，由中国广州开发商深蓝互动出品。该公司表示，威尔士文化与游戏世界观产生共鸣。";
  assert.equal(isPureCommercialPromotion(advertisement),true);
  assert.equal(qualifyTweet({id:'commercial',text:advertisement}).accepted,false);
  assert.equal(isPureCommercialPromotion("巴斯夫广东湛江一体化基地全面投产，打造绿色低碳石化产业"),true);
  assert.equal(qualifyTweet({id:'basf-launch',text:'巴斯夫广东湛江一体化基地全面投产，打造绿色低碳石化产业'}).reason,'commercial-promotion');
  assert.equal(isPureCommercialPromotion("广东湛江石化基地发生泄漏并爆炸，现场已停产，3名工人受伤"),false);
  assert.equal(isPureCommercialPromotion("《尘白禁区》制作组发布正式停运声明，玩家权益安排引关注"),false);
  assert.equal(isPureCommercialPromotion("美国四州起诉TP-Link，指控其智能家居产品安全与产地信息误导消费者"),false);
});

test("自动失败草稿可有界重试，人工复核决定不会被自动覆盖", () => {
  const qualified = qualifyTweet(chinaTweet);
  assert.equal(shouldRetryCandidate({
    decision: "review_required",
    decision_reason: "自动发布复核未通过：outside-china-hot；保留为可编辑草稿，由编辑决定是否发布",
    ai_payload: {},
  }, qualified), true);
  assert.equal(shouldRetryCandidate({
    decision: "review_required",
    decision_reason: "自动扩写或发布失败：生成稿未明确中国新闻主体；保留为可编辑草稿，由编辑决定是否发布",
    ai_payload: { processing_version: "unified-news-research-2000-3500-v2", automatic_retry_attempts: 3 },
  }, qualified), false);
  assert.equal(shouldRetryCandidate({
    decision: "review_required",
    decision_reason: "自动扩写或发布失败：生成正文长度150，未达到300-650字；保留为可编辑草稿，由编辑决定是否发布",
    ai_payload: { processing_version: "grounded-image-v6", automatic_retry_attempts: 3 },
  }, qualified), true);
  assert.equal(shouldRetryCandidate({
    decision: "review_required",
    decision_reason: "编辑要求人工核对来源",
    ai_payload: {},
  }, qualified), false);
});

test("不足800字的近期质量暂存只补采一次，人工锁定和过期线索不自动重试", () => {
  const now = Date.now();
  const row = {decision:'review_required',decision_reason:'自动扩写或发布失败：采编质量拦截:正文不足800字；保留原始材料及草稿待复核',
    collected_at:new Date(now).toISOString(),raw_payload:{source_created_at:new Date(now).toISOString()},
    ai_payload:{quality_hold:true,manual_review_required:true,automatic_retry_exhausted:true}};
  assert.equal(shouldRetryCandidate(row,{accepted:true},now),true);
  assert.equal(shouldRetryCandidate({...row,ai_payload:{...row.ai_payload,short_copy_research_retry_version:'same-event-800-v1'}},{accepted:true},now),true);
  assert.equal(shouldRetryCandidate({...row,ai_payload:{...row.ai_payload,short_copy_research_retry_version:'same-event-800-v2'}},{accepted:true},now),false);
  assert.equal(shouldRetryCandidate({...row,ai_payload:{...row.ai_payload,manual_editor_lock:true}},{accepted:true},now),false);
  assert.equal(shouldRetryCandidate({...row,raw_payload:{source_created_at:new Date(now-25*3600000).toISOString()}},{accepted:true},now),false);
});

test("中国热门头条由滚动台采集，旧流程只审计和同步", () => {
  const workflow = fs.readFileSync(new URL("../.github/workflows/china-hot-li-teacher-ingest.yml", import.meta.url), "utf8");
  const control = fs.readFileSync(new URL("../.github/workflows/operations-control-plane.yml", import.meta.url), "utf8");
  assert.match(workflow, /OPENAI_API_KEY/);
  assert.match(workflow, /id-token:\s*write/);
  assert.match(workflow, /CHRT_INGEST_URL/);
  assert.match(workflow, /recover_archived/);
  assert.match(workflow, /repair_today/);
  assert.match(workflow, /NEWS_REPAIR_AUDIT_ONLY: "1"/);
  assert.match(workflow, /china-hot-li-teacher-ingest\.mjs --sync-only/);
  assert.doesNotMatch(workflow, /--repair-today/);
  assert.match(workflow, /LI_TEACHER_LOOKBACK_HOURS:.*24/);
  assert.doesNotMatch(workflow, /schedule:/);
  assert.doesNotMatch(workflow, /collection-cadence-gate/);
  assert.doesNotMatch(workflow, /COLLECTION_CADENCE_MINUTES/);
  assert.match(control, /cron: "7,37 \* \* \* \*"/);
  assert.match(control, /netlify\/functions\/_shared\/china-hot-headlines\.js/);
  assert.match(control, /scripts\/china-hot-li-teacher-ingest\.mjs/);
  assert.match(control, /must never be blocked by an internal cadence lock/);
  assert.match(control, /github\.event_name == 'schedule'[\s\S]*inputs\.module == 'china-hot'/);
  assert.match(control, /china-hot-li-teacher:/);
  assert.match(control, /ice:/);
  assert.match(control, /china-hot-li-teacher:[\s\S]*?run: node tests\/rolling-news\.test\.mjs/);
  assert.doesNotMatch(control, /uses: \.\/\.github\/workflows\/china-hot-li-teacher-ingest\.yml/);
  assert.doesNotMatch(workflow, /-\s+["']?scripts\/\*\*/);
});

test("后台保留失败材料供编辑核实，不提供绕过审核的恢复发布入口", () => {
  const ingest = fs.readFileSync(new URL("./china-hot-li-teacher-ingest.mjs", import.meta.url), "utf8");
  const html = fs.readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
  const ui = fs.readFileSync(new URL("../admin/content-center.js", import.meta.url), "utf8");
  const api = fs.readFileSync(new URL("../netlify/functions/china-hot-pool-admin.js", import.meta.url), "utf8");
  assert.match(html, /无新进展的重复稿直接丢弃/);
  assert.match(html, /加工失败的稿件保留来源及草稿/);
  assert.match(ui, /review_required:\s*"自动复核未通过"/);
  assert.match(ui, /处理说明：/);
  assert.match(ui, /data-pool-edit/);
  assert.doesNotMatch(ui, /data-pool-action="retry"/);
  assert.doesNotMatch(ui, /published \? "take_down" : "restore"/);
  assert.match(api, /未经加工的审核草稿不能直接恢复发布/);
  assert.match(api, /candidate\.decision !== "taken_down"/);
  assert.doesNotMatch(api, /action === "retry"/);
  assert.match(ingest, /async function reprocessableCandidates\(\)/);
  assert.match(ingest, /decision: "in\.\(failed,review_required,processing\)"/);
  assert.match(ingest, /tweetsById/);
});

test("中国新闻内容池保留失败稿并清空已确认重复稿", () => {
  const ingest = fs.readFileSync(new URL("./china-hot-li-teacher-ingest.mjs", import.meta.url), "utf8");
  const html = fs.readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
  const ui = fs.readFileSync(new URL("../admin/content-center.js", import.meta.url), "utf8");
  const api = fs.readFileSync(new URL("../netlify/functions/china-hot-pool-admin.js", import.meta.url), "utf8");
  assert.match(html, /已发布稿不在待处理队列重复展示/);
  assert.doesNotMatch(html, /查看处理历史/);
  assert.match(api, /decision: "in\.\(processing,pending_review,ready_for_review,review_required,failed,taken_down\)"/);
  assert.doesNotMatch(api, /include_history/);
  assert.match(ui, /new Set\(\["published", "rejected", "deleted", "duplicate", "legacy_archived"\]\)/);
  assert.match(ui, /此视图仅显示尚未完成的记录/);
  assert.match(ui, /assignedBatch \|\| !terminal\.has\(item\.decision\)/);
  assert.match(ingest, /async function cleanupUnusableBacklog\(\)/);
  assert.match(ingest, /raw_text: "", raw_payload: \{ tombstone: true/);
  assert.match(ingest, /decision: "deleted"/);
  assert.match(ingest, /已生成的草稿保留/);
  assert.match(ingest, /error\.code === "EDITORIAL_QUALITY_HOLD" \|\| retryAttempts >= 3/);
  assert.match(ingest, /technical-retry-scheduled/);
  assert.match(ingest, /async function cleanupDuplicateBacklog\(\)/);
  assert.match(ingest, /status: "deleted_duplicate"/);
});

test("前台不展示内部研究来源，文章管理保留自动采编记录", () => {
  const prerender = fs.readFileSync(new URL("../netlify/edge-functions/article-prerender.ts", import.meta.url), "utf8");
  const admin = fs.readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
  assert.doesNotMatch(prerender, /报道背景与资料来源|article-research-sources/);
  assert.doesNotMatch(admin, /allArticles\.filter\([^\n]*china-hot-li-teacher/);
});

const socialExamples = [
  { id: 'work-exit', text: '“亲手砸掉铁饭碗 亲手解开铁镣铐”\n9月9日，一位网友因为工作单位限制出境、无法自由出国旅游，决定辞职。但由于所在单位规定5年内不能主动辞职，只能通过“被辞退”的方式离开，她只好和领导商量如何走辞退流程。在得到领导理解后，她开始旷工。' },
  { id: 'school-rails', text: '“真的像鸟笼”\n9月11日，一位学生分享自己高中学校的教学楼，从楼梯间向上全是密密麻麻的栅栏。视频迅速引发其他学校学生分享和讨论，网友评论道这是哪里的监狱。' }
];
test('截图中的单位限制出境和校园栅栏报道不再因缺少地名被过滤', () => {
  for (const tweet of socialExamples) {
    const qualified = qualifyTweet(tweet);
    assert.equal(qualified.accepted, true, tweet.id);
    assert.equal(shouldRetryCandidate({ decision: 'rejected', article_id: null, raw_payload:{source_created_at:new Date().toISOString()}, collected_at: new Date().toISOString(),
      decision_reason: '自动分类过滤：不属于中国热门头条栏目；未创建或发布文章',
      ai_payload: { status: 'filtered', filter_reason: 'outside-china-hot' }
    }, qualified), true);
  }
  for (const text of ['美国高中学生分享教学楼视频。', '日本工人发帖反映辞职规定。', '纽约一名网友拍摄学校的围栏。', '今天的心情真的像鸟笼', '学校课程招生广告，欢迎报名。']) {
    assert.equal(qualifyTweet({ id: 'foreign-or-not-report', text }).accepted, false, text);
  }
});

test('分类回补不会重新发布人工拒绝、下架、旧闻或已有文章', () => {
  const qualified = qualifyTweet(socialExamples[0]);
  const row = { decision: 'rejected', article_id: null,
    decision_reason: '自动分类过滤：不属于中国热门头条栏目；未创建或发布文章',
    ai_payload: { status: 'filtered', filter_reason: 'outside-china-hot' } };
  for (const patch of [
    { decision_reason: '编辑决定不发布' }, { decision: 'taken_down' },
    { article_id: 'existing-article' }, { ai_payload: { status: 'filtered_old_news' } },
    { decision: 'duplicate' }, { ai_payload: { status: 'filtered', filter_reason: 'not-original' } }
  ]) assert.equal(shouldRetryCandidate({ ...row, ...patch }, qualified), false);
});

test('社会事件生成稿同样接受真实主体，不强迫补造中国地名', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls++;
    const input = JSON.parse(options.body);
    if (input.text.format.name === 'china_hot_editorial_review') return Response.json({ output_text: JSON.stringify(editorial_review) });
    assert.match(input.instructions, /原文未交代地名时不得补造/);
    return Response.json({ output_text: JSON.stringify({ title: '高中教学楼密集栅栏引发讨论', summary: '学生分享教学楼画面。', content: '一位学生分享高中学校教学楼的视频，楼梯间向上可见密集栅栏。' + qualityBody.slice(10), seo_keywords: '校园,教学楼', appears_old_news: false, old_news_reason: '', source_sufficient: true, rejection_reason: '' }) });
  });
  const article = await generateArticle(qualifyTweet(socialExamples[1]), { ...socialExamples[1], created_at: chinaTweet.created_at, media: chinaTweet.media });
  assert.equal(calls, 2);
  assert.doesNotMatch(article.content, /中国|北京|上海/);
});


test('中国企业、消费、香港和海外华人报道属于栏目范围', () => {
  for (const text of [
    '胖东来创始人于东来发文称新员工为学员性质，合同四年。',
    '凤凰记者再访奥斯马电诈园，报道园区运作方式。',
    '国产手机弹窗广告使老人无法联系家人，网友上前帮忙。',
    '视频中戴红领巾的女孩坐在布满尖状物的书桌前。',
    '在德华人反映法兰克福汽配展中餐盒饭疑似食物中毒。',
    '香港政府回应支联会判刑相关评论。',
    '博主晒出带有南通中集标签的工资条，累计出勤352小时。'
  ]) assert.equal(qualifyTweet({ id: 'china-related', text }).accepted, true, text);
  assert.equal(qualifyTweet({ id: 'unrelated', text: '德国一家餐厅宣布调整营业时间。' }).accepted, false);
});


test("短稿检索同一事件背景，扩写后将资料交给独立质检并保存来源", async (t) => {
  const tweet = { ...chinaTweet, text: qualityBody };
  const source = {url: "https://example.com/original-report", title: "原始报道"};
  let writes = 0, researches = 0, reviews = 0;
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    const input = JSON.parse(options.body);
    if (input.tools) { researches++;
      assert.equal(input.tools[0].type, "web_search");
      return Response.json({output: [{type:"web_search_call",status:"completed"},{type:"message",content:[{type:"output_text",text:"学校公布同一事件的详细安排与后续，以原始报道为据。",annotations:[{type:"url_citation",...source}]}]}]});
    }
    if (input.text.format.name === "china_hot_editorial_review") {
      reviews++; assert.match(JSON.stringify(input.input), /original-report/);
      return Response.json({output_text: JSON.stringify(editorial_review)});
    }
    writes++; if (writes > 1) assert.match(JSON.stringify(input.input), /original-report/);
    return Response.json({output_text: JSON.stringify({title:"重庆学校公布开学安排",summary:"学校公布时间安排",content:writes===1?"重庆学校公布开学安排。":qualityBody,seo_keywords:"重庆",appears_old_news:false,old_news_reason:"",source_sufficient:true,rejection_reason:""})});
  });
  const article=await generateArticle(qualifyTweet(tweet),tweet);
  assert.equal(writes,2);assert.equal(researches,1);assert.equal(reviews,1);
  assert.deepEqual(buildPublishedArticle(tweet,qualifyTweet(tweet),article).supporting_sources,[{...source,kind:"web_evidence",tool_cited:true}]);
});

test("只有标题的线索找不到原始出处和上下游资料时不得成稿", async (t) => {
  const tweet = {...chinaTweet, text:"北京国家信访局门口：两名访民喝农药自杀"};
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    const input = JSON.parse(options.body);
    if (input.tools) return Response.json({output:[]});
    return Response.json({output_text:JSON.stringify({title:tweet.text,summary:"",content:"",seo_keywords:"",appears_old_news:false,old_news_reason:"",source_sufficient:false,rejection_reason:"未找到可核对原始出处",image_evidence:[],editorial_depth:"standard",depth_reason:"只有标题",analysis_angles:[]})});
  });
  await assert.rejects(generateArticle({accepted:true,reason:"china-news",route:"china",text:tweet.text,title:tweet.text}, tweet), /未找到可核对原始出处/);
});

test('short source reports cannot downgrade into a published brief after bounded rewriting',async t=>{
 let writes=0;
 const tweet={...chinaTweet,created_at:new Date().toISOString(),context_research_attempted:true,image_lookup_attempted:true};
 t.mock.method(globalThis,'fetch',async(_url,options)=>{const input=JSON.parse(options.body);assert.notEqual(input.text?.format?.name,'china_hot_editorial_review','short drafts never reach publication review');writes++;return Response.json({output_text:JSON.stringify({title:'重庆学校调整开学安排',content:chinaTweet.text,summary:'安排更新',source_sufficient:true,appears_old_news:false,editorial_depth:'standard'})});});
 await assert.rejects(()=>generateArticle(qualifyTweet(tweet),tweet),/不足400/);assert.equal(writes,5,'bounded research and deficit expansion still cannot publish an unexpanded short draft');
 assert.throws(()=>buildPublishedArticle(tweet,qualifyTweet(tweet),{title:'重庆学校调整开学安排',content:chinaTweet.text,editorial_depth:'brief',publication_scope:'topic_only',editorial_review}),/400/);
});

test('同一新闻不能用短讯版本绕过长稿去重', async()=>{
 const {duplicateArticle}=await import('./china-hot-li-teacher-ingest.mjs');
 const brief={title:'重庆某中学发布高温期开学安排调整通知',summary:'学校公布新学期开学安排',content:'学校公布新学期开学安排，调整报到时间。'};
 assert.equal(duplicateArticle(brief,[{...brief,id:'existing',content:qualityBody}]).id,'existing');
 assert.equal(duplicateArticle(brief,[{id:'other',title:'重庆地铁线路恢复运营',summary:'运营部门公布班次',content:'地铁班次已经调整。'}]),null);
});


test("recovers interrupted automated processing only after timeout and within freshness rules", () => {
  const now=Date.now();
  const row={decision:'processing',article_id:null,raw_payload:{source_created_at:new Date(now).toISOString()},ai_payload:{status:'queued'},updated_at:new Date(now-66*60000).toISOString(),collected_at:new Date(now-2*3600000).toISOString()};
  const q={accepted:true};
  assert.equal(shouldRetryCandidate(row,q,now),true);
  for (const patch of [{updated_at:new Date(now-30*60000).toISOString()},{article_id:'existing'}, {ai_payload:{status:'queued',quality_hold:true}}, {ai_payload:{status:'queued',manual_review_required:true}}, {raw_payload:{source_created_at:new Date(now-73*3600000).toISOString()}}]) {
    assert.equal(shouldRetryCandidate({...row,...patch},q,now),false);
  }
});

test('普通稿不因深度项失败被拒，事实不足仍禁止发布',()=>{
 const article={title:'重庆学校公布最新安排',content:qualityBody,editorial_depth:'standard',editorial_review:{...editorial_review,depth_appropriate:false,data_context:false,news_downstream:false}};
 assert.equal(assertPublicationQuality(chinaTweet,article),chinaTweet.media[0].url);
 assert.throws(()=>assertPublicationQuality(chinaTweet,{...article,editorial_review:{...article.editorial_review,sufficient:false}}));
 assert.throws(()=>assertPublicationQuality(chinaTweet,{...article,editorial_depth:'deep',content:'文'.repeat(2000)}));
});


test('审核合格的非突发普通稿直接发布，保留时效结论并排除首页焦点', () => {
  const article = { title:'重庆学校安排背景解读', content:qualityBody, editorial_depth:'standard', appears_old_news:false,
    editorial_review:{...editorial_review,fresh_hot_event:false,freshness_evidence:'原始报道日期明确；背景解读没有后续突发进展'} };
  const saved=buildPublishedArticle(chinaTweet,qualifyTweet(chinaTweet),article);
  assert.equal(saved.status,'published');
  assert.equal(saved.metadata.manual_review_required,false);
  assert.equal(saved.metadata.publication_mode,'reviewed_regular');
  assert.equal(saved.metadata.homepage_focus_override,'exclude');
  assert.equal(saved.metadata.editorial_review.fresh_hot_event,false);
  for (const field of ['grounded','sufficient','source_chain_complete','analysis_grounded','court_status_correct']) {
    assert.throws(()=>buildPublishedArticle(chinaTweet,qualifyTweet(chinaTweet),{...article,editorial_review:{...article.editorial_review,[field]:false}}),/采编质量拦截/);
  }
  assert.throws(()=>buildPublishedArticle(chinaTweet,qualifyTweet(chinaTweet),{...article,appears_old_news:true}),/旧闻/);
  const brief={...article,content:'学校公布的教学安排及适用范围已经在原始通知中明确，本文介绍相关背景。通知同时列明负责部门与执行细则，家长可以按照文件中的联系方式了解适用情况。',editorial_depth:'brief',publication_scope:'topic_only'};
  const tweet={...chinaTweet,context_research_attempted:true};
  assert.throws(()=>buildPublishedArticle(tweet,qualifyTweet(tweet),brief),/400/);
  assert.throws(()=>buildPublishedArticle({...tweet,created_at:new Date(Date.now()-25*3600000).toISOString()},qualifyTweet(tweet),brief),/400/);
});


test('单源普通报道归因通过即可发布，多源与后续项保持真实的false', () => {
  const article={title:'据原帖反映学校就厕安排',content:qualityBody,editorial_depth:'standard',appears_old_news:false,
    editorial_review:{...editorial_review,source_chain_complete:false,independent_sources:false,news_downstream:false,event_downstream:false,attributed_source:true,attribution_evidence:'导语明确标注据原帖反映，正文所有核心说法均归属于原发布账号'}};
  assert.doesNotThrow(()=>assertPublicationQuality(chinaTweet,article));
  assert.doesNotThrow(()=>assertPublicationQuality(chinaTweet,{...article,editorial_review:{...article.editorial_review,fresh_hot_event:false}}));
  for(const field of ['grounded','single_event','sufficient','analysis_grounded','attributed_source'])
    assert.throws(()=>assertPublicationQuality(chinaTweet,{...article,editorial_review:{...article.editorial_review,[field]:false}}),/采编质量拦截/);
  assert.throws(()=>assertPublicationQuality(chinaTweet,{...article,editorial_review:{...article.editorial_review,attribution_evidence:''}}),/采编质量拦截/);
});

test('单源声明不能只存在后台布尔值，标题和导语展示明确归因',()=>{
 const article={title:'学校管理引发争议',content:'学校发生相关事件。',editorial_depth:'standard',editorial_review:{attributed_source:true,source_chain_complete:false}};
 assert.equal(makeAttributionExplicit(article,'原帖账号'),false);
 assert.doesNotMatch(article.title,/^网帖称/);assert.doesNotMatch(article.content,/网传消息称|有帖文称/);assert.match(article.content,/学校发生相关事件/);
 assert.doesNotMatch(article.content,/X账号|原帖账号|推特|twitter/i);
 assert.equal(makeAttributionExplicit(article,'原帖账号'),false);
});

test('公开稿件移除推特来源、账号和原帖链接，保留传闻性质及事件中的平台事实',()=>{
 const raw='据X账号“某账号”发布的消息，某学校被指拖欠工资。https://x.com/example/status/123';
 assert.equal(publicAttributionText(raw),'某学校被指拖欠工资。');
 assert.equal(publicAttributionText('据推特账号“某账号”发文称，学校尚未回应。'),'学校尚未回应。');
 assert.equal(publicAttributionText('马斯克收购推特后调整业务。'),'马斯克收购推特后调整业务。');
});

 test('机械归因前缀在各稿型去除，但保留指控的不确定性并重新复核',()=>{
  for(const editorial_depth of ['brief','standard','deep']){
   const article={title:'网帖称：某公司被指拖欠工资',content:'据当事人介绍，公司尚未支付工资。',editorial_depth,editorial_review:{source_chain_complete:true}};
   assert.equal(makeAttributionExplicit(article,'账号'),true);
   assert.equal(article.title,'某公司被指拖欠工资');
   assert.equal(makeAttributionExplicit(article,'账号'),false);
  }
 });

 test('已核验原始媒体优先，转载账号仅为线索；背景引文和伪造网址不能升级来源',()=>{
  const research={web_search_completed:true,sources:[{url:'https://www.cnbc.com/news/report.html',kind:'web_evidence',tool_cited:true}]};
  const review={attributed_source:true,primary_source_url:research.sources[0].url,primary_source_name:'CNBC',primary_source_supports_core:true};
  const article={title:'CNBC公布调查',content:'据X账号“李老师不是你老师”发布的消息，CNBC公布调查细节。',editorial_depth:'standard',editorial_review:review};
  assert.equal(makeAttributionExplicit(article,'李老师不是你老师',research),true);
  assert.equal(article.content,'CNBC公布调查细节。');
  assert.deepEqual(preferredPublicationSource(article,research),{name:'CNBC',url:research.sources[0].url});
  assert.equal(preferredPublicationSource({...article,editorial_review:{...review,primary_source_supports_core:false}},research),null);
  assert.equal(preferredPublicationSource({...article,editorial_review:{...review,primary_source_url:'https://www.cnbc.com/invented.html'}},research),null);
  assert.equal(preferredPublicationSource(article,{...research,web_search_completed:false}),null);
 });



test('CHRT读取包括网页来源，使用稳定ID并按增量更新避免删除旧记录', async t => {
  const previous=process.env.SUPABASE_URL;process.env.SUPABASE_URL='https://example.supabase.co';
  t.after(()=>{if(previous===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=previous;});
  const web={id:'article-uuid',source_platform:'web',source_url:'https://example.com/news',title:'中国工人讨薪',category_name:'中国热门头条'};
  t.mock.method(globalThis,'fetch',async url=>{
    const query=new URL(url).searchParams;
    assert.equal(query.has('source_platform'),false);
    assert.equal(query.get('status'),'eq.published');assert.equal(query.get('visibility'),'eq.public');
    return Response.json([web]);
  });
  assert.deepEqual(await recentPublishedArticlesForChrt(),[web]);
  assert.equal(buildChrtRecord(web).sourcePostId,'article-uuid');
  assert.equal(buildChrtRecord(web).sourcePlatform,'web');
});

test('充值后可重试仍新鲜的额度失败材料，不解除编辑锁或重抓过期新闻',()=>{
  const now=Date.now();
  const row={decision:'review_required',decision_reason:'自动扩写或发布失败：credit_balance_exhausted',raw_payload:{source_created_at:new Date(now).toISOString()},collected_at:new Date(now-60000).toISOString(),ai_payload:{quality_hold:true,automatic_retry_attempts:3,automatic_retry_exhausted:true}};
  assert.equal(isProviderCreditFailure(row.decision_reason),true);
  assert.equal(shouldRetryCandidate(row,{accepted:true},now),true);
  assert.equal(shouldRetryCandidate({...row,ai_payload:{...row.ai_payload,manual_editor_lock:true}},{accepted:true},now),false);
  assert.equal(shouldRetryCandidate({...row,raw_payload:{source_created_at:new Date(now-25*3600000).toISOString()}},{accepted:true},now),false);
});


test('CHRT必须确认接收；批次采用非破坏性upsert',async t=>{
  const names=['SUPABASE_URL','ACTIONS_ID_TOKEN_REQUEST_URL','ACTIONS_ID_TOKEN_REQUEST_TOKEN'];
  const previous=names.map(name=>process.env[name]);
  t.after(()=>names.forEach((name,i)=>{if(previous[i]===undefined)delete process.env[name];else process.env[name]=previous[i];}));
  process.env.SUPABASE_URL='https://example.supabase.co';
  process.env.ACTIONS_ID_TOKEN_REQUEST_URL='https://oidc.example/token';process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN='request-token';
  let valid=true;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(String(url).includes('example.supabase.co'))return Response.json([{id:'uuid',source_platform:'web',category_name:'中国热门头条'}]);
    if(String(url).includes('oidc.example'))return Response.json({value:'oidc-token'});
    const body=JSON.parse(options.body);assert.equal(body.syncMode,'upsert');assert.equal('replaceWindowHours' in body,false);
    return Response.json(valid?{ok:true,received:1,inserted:1}:{ok:true});
  });
  assert.equal((await syncPublishedArticlesToChrt()).inserted,1);
  valid=false;await assert.rejects(()=>syncPublishedArticlesToChrt(),/有效接收确认/);
});


test('来源风险进入自动复核，时效证明修复不等待人工也不改事实裁决',async t=>{
  const date=new Date().toISOString();
  const tweet={...chinaTweet,source_username:'WanjunXie',source_name:'谢万军',media:[],image_lookup_attempted:true,
    text:`${date} 重庆学校公布开学安排，原始通知列明具体时间。`,context_research_attempted:true};
  let reviews=0,writes=0;
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    const payload=JSON.parse(options.body);
    if(payload.text?.format?.name==='china_hot_editorial_review'){
      reviews++;
      const input=JSON.parse(payload.input[0].content[0].text);
      if(reviews===2)assert.ok(input.previous_review);
      return Response.json({output_text:JSON.stringify({...editorial_review,
        freshness_event_date:reviews===1?'2099-12-01':date,
        freshness_source_url:`https://x.com/i/web/status/${tweet.id}`,freshness_quote:tweet.text})});
    }
    writes++;
    return Response.json({output_text:JSON.stringify({title:'重庆学校公布开学安排',summary:'校方公布具体安排。',content:qualityBody,source_sufficient:true,appears_old_news:false,editorial_depth:'standard'})});
  });
  const qualified=qualifyTweet(tweet);
  const article=await generateArticle(qualified,tweet);
  assert.equal(writes,1);assert.equal(reviews,2);
  const body=buildPublishedArticle(tweet,qualified,article);
  assert.equal(body.status,'published');assert.equal(body.visibility,'public');
  assert.equal(body.metadata.manual_review_required,false);
});


test('完整草稿只重新自动复核，失败裁决和锁定仍不发布',async t=>{
  const date=new Date().toISOString();
  const text=`${date} 重庆学校今日公布开学安排，通知列明报到时间与具体措施。`;
  const retained={title:'重庆学校公布开学安排',summary:'校方公布具体安排。',content:qualityBody,editorial_depth:'standard',appears_old_news:false,editorial_review};
  const row={external_id:'x:bbcchinese:123',raw_text:text,decision:'review_required',decision_reason:'时效证据不足',collected_at:date,
    raw_payload:{source_created_at:date,source_username:'bbcchinese',media:[]},ai_payload:{last_generated_draft:retained,context_research:{text:'同一学校原始通知',sources:[]}}};
  const tweet=tweetFromCandidate(row);assert.equal(tweet.retained_review_draft,retained);
  assert.equal(tweet.context_research.text,'同一学校原始通知');
  assert.equal(tweetFromCandidate({...row,ai_payload:{...row.ai_payload,manual_editor_lock:true}}).retained_review_draft,undefined);
  assert.equal(tweetFromCandidate({...row,ai_payload:{...row.ai_payload,last_generated_draft:{...retained,content:'只有标题'}}}).retained_review_draft,undefined);
  assert.equal(tweetFromCandidate({...row,ai_payload:{...row.ai_payload,last_generated_draft:{...retained,editorial_review:{...editorial_review,grounded:false}}}}).retained_review_draft,undefined);
  let calls=0,pass=true;
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    const payload=JSON.parse(options.body);assert.equal(payload.text?.format?.name,'china_hot_editorial_review');calls++;
    return Response.json({output_text:JSON.stringify({...editorial_review,grounded:pass,reason:pass?'材料支持':'正文存在无据指控',freshness_event_date:date,freshness_evidence_index:0,freshness_source_url:'https://x.com/i/web/status/123',freshness_quote:'不采用模型重打的片段'})});
  });
  const qualified=qualifyTweet(tweet),article=await recheckRetainedArticle(qualified,tweet);
  assert.equal(calls,1);assert.equal(article.content,retained.content);
  assert.equal(buildPublishedArticle(tweet,qualified,article).status,'published');
  pass=false;await assert.rejects(recheckRetainedArticle(qualified,tweet),/无据指控/);
});

test('中国新闻的美国背景段不替换新闻主体，明确美国新事件仍走美国栏目',()=>{
  const text='韩国情报机关否认曾向中国提供涉及台湾的情报以换取被中国拘押的韩国公民获释。';
  const qualified=qualifyTweet({id:'test',text});
  assert.equal(qualified.route,'china');
  const lead='韩国情报机构29日否认有关以台湾情报换取中国释放被拘押公民的报道。'+ '有关声明、媒体报道与交涉经过分别有公开材料。'.repeat(15);
  const article={title:'韩国情报机构否认曾向中国提供涉台情报以换取被扣押公民获释',content:lead+'美国情报部门曾参与外交协调，但本次新闻是韩方新声明。'};
  assert.equal(resolvePublicationRoute(qualified,article),'china');
  assert.equal(resolvePublicationRoute(qualified,{title:'美国总统向国会提交新关税方案',content:'美国总统宣布针对进口商品的新关税政策。'}),'');
});


test('中国境内拘押不能因后文的美国情报背景变成美国警情',()=>{
 const text='韩国情报机关否认曾向中国提供涉及台湾的情报以换取被中国拘押的韩国公民获释。';
 const qualified=qualifyTweet({id:'intelligence-response',text});
 const lead='据联合早报报道，2026年11月29日，韩国国家情报院针对近期媒体关于其曾向中国大陆提供台湾相关情报以换取被扣押韩国公民释放的报道，正式予以否认。该机构表示从未提出以提供台湾情报作为交换条件。';
 const background='此前媒体报道讨论在中国被捕公民的案件记录及相关外交交涉。'.repeat(7)+'美国情报部门曾对相关提议表示反对。';
 const article={title:'韩国情报机构否认曾向中国提供涉台情报以换取被扣押公民获释',content:lead+background};
 assert.equal(resolvePublicationRoute(qualified,article),'china');
});

test('批次用完后保存私有待续候选，下轮不等65分钟且仍核实时效和明确人工决定',()=>{
  const now=Date.now();
  const tweet={...chinaTweet,created_at:new Date(now).toISOString()};
  const qualified=qualifyTweet(tweet);
  const row=buildBatchPendingCandidate(tweet,qualified,'processing-batch-limit');
  assert.equal(row.decision,'processing');
  assert.equal(row.ai_payload.status,'batch_pending');
  assert.equal(row.ai_payload.batch_pending_reason,'processing-batch-limit');
  assert.equal(row.raw_payload.source_created_at,tweet.created_at);
  assert.equal(shouldRetryCandidate(row,qualified,now),true);
  assert.equal(shouldRetryCandidate(row,qualified,now+25*3600_000),false);
  assert.equal(shouldRetryCandidate({...row,article_id:'existing'},qualified,now),false);
  for(const flag of ['manual_editor_lock','manual_override','editor_rejected','manual_review_required','quality_hold']){
    assert.equal(shouldRetryCandidate({...row,ai_payload:{...row.ai_payload,[flag]:true}},qualified,now),false);
  }
  const queued=tweetFromCandidate({...row,id:'saved'});
  assert.equal(queued.id,tweet.id);
  assert.ok(queued.batch_pending_since);
  const manual={...tweet,editorial_processing_requested:true};
  assert.deepEqual([tweet,queued,manual].sort(compareChinaQueue),[manual,queued,tweet]);
});

test('时长、处理额度与模型额度只产生分批等待原因，不是质量拒绝',()=>{
  const initial={published:0,attempts:8,max:32,deadline:101,now:100};
  assert.equal(chinaBatchLimitReason(initial),'');
  assert.equal(chinaBatchLimitReason({...initial,attempts:32}),'processing-batch-limit');
  assert.equal(chinaBatchLimitReason({...initial,published:32}),'publication-batch-limit');
  assert.equal(chinaBatchLimitReason({...initial,now:101}),'time-batch-limit');
  assert.equal(chinaBatchLimitReason({...initial,resourceStop:'budget-deferred'}),'budget-deferred');
});

test('新的原帖材料可成为有归属的普通报道，不需要第二个来源或模板前缀',()=>{
  const now=Date.now();
  const tweet={id:"2128343468452053113",created_at:new Date(now).toISOString(),original_x_post:true,source_username:"whyyoutouzhele",text:"重庆某中学的学生投稿反映学校改变晚自习教室分配。随附校内安排表列出了三个教学楼的值班地点和使用范围，学生称不同年级将分开使用，因此有家长希望核对接送入口。"};
  const qualified=qualifyTweet(tweet);
  const article={title:"学生投稿反映重庆一所学校调整晚自习教室安排",summary:"不同年级使用的教学楼分开，学生贴出安排表。",content:"随附材料列出值班地点，学生提出如何核对接送入口。\n\n"+qualityBody,editorial_depth:"standard",appears_old_news:false};
  const option=chinaArticleFreshnessOptions(tweet,qualified,article,now).at(-1);
  assert.equal(option.kind,"new_china_post_material");
  article.editorial_review={...editorial_review, independent_sources:false,source_chain_complete:false,attributed_source:true,attribution_evidence:"导语自然说清是随附材料和学生的反映",freshness_post_material:true,freshness_evidence_index:option.index,freshness_source_url:option.url,freshness_quote:option.quote,freshness_event_date:option.published_at};
  assert.equal(polishChinaSourceLead(article,tweet),false);
  assert.doesNotMatch(article.content,/^网传消息称/);
  assert.equal(reviewNewChinaPostMaterial(article,tweet,qualified,now),true);
  assert.equal(buildPublishedArticle(tweet,qualified,article).metadata.freshness_basis,"new_china_post_material");
  const held={decision:"review_required",decision_reason:"时效证据不足，仍待复核",raw_payload:{source_created_at:tweet.created_at},ai_payload:{automatic_review_version:"ordinary-auto-review-20261129-v2",quality_hold:true,automatic_retry_exhausted:true}};
  assert.equal(shouldRetryCandidate(held,qualified,now),true);
  assert.equal(shouldRetryCandidate({...held,ai_payload:{...held.ai_payload,china_post_material_version:"china-original-material-20261203-v1"}},qualified,now),false);
  assert.equal(shouldRetryCandidate({...held,ai_payload:{...held.ai_payload,manual_editor_lock:true}},qualified,now),false);
  for(const suspect of [
    {...tweet, original_x_post:false},
    {...tweet, referenced_tweets:[{type:"quoted",id:"999"}]},
    {...tweet, created_at:new Date(now-25*3600_000).toISOString()},
    {...tweet, text:tweet.text+"这是旧视频重新流传。"},
    {...tweet, text:tweet.text+"这张照片拍摄于2020年1月8日。"},
    {...tweet, text:tweet.text+"有人声称一名教师有婚外情。"},
  ])assert.equal(reviewNewChinaPostMaterial(article,suspect,qualifyTweet(suspect),now),false);
  for(const change of [{freshness_post_material:false},{freshness_quote:"改写而非原话"},{freshness_source_url:"https://x.com/another/status/123"},{freshness_event_date:new Date(now-25*3600_000).toISOString()},{grounded:false}]){
    assert.equal(reviewNewChinaPostMaterial({...article,editorial_review:{...article.editorial_review,...change}},tweet,qualified,now),false);
  }
  assert.equal(reviewNewChinaPostMaterial({...article,title:"重庆学校今天已经改了教室",content:qualityBody},tweet,qualified,now),false);
  assert.throws(()=>buildPublishedArticle(tweet,qualified,{...article,content:"照片里可见教学楼安排。"}),/400/);
});

test('非时间戳替代路径也阻止无可靠材料支撑的严重个人指控',()=>{
  const article={title:"重庆学校教职员工被指行贿",summary:"标题涉及未经独立支持的个人指控。",content:qualityBody,editorial_depth:"standard",appears_old_news:false,editorial_review};
  assert.throws(()=>buildPublishedArticle(chinaTweet,qualifyTweet(chinaTweet),article),/严重个人指控|栏目不一致/);
});

test('最高层权力变化不能凭单一非官方网页来源自动发布',()=>{
  const source={url:'https://chinanewscenter.com/power-report',title:'单一评论网站',kind:'web_evidence',tool_cited:true};
  const tweet={...chinaTweet,context_research:{text:'单一网页声称最高层权力发生变化。',sources:[source]}};
  const article={title:'协调小组允许习近平保留宣传权以维护政权稳定',summary:'单一网页声称习近平失去军权和组织权，只保留宣传权。',content:qualityBody,editorial_depth:'standard',appears_old_news:false,editorial_review:{...editorial_review,independent_sources:false}};
  assert.throws(()=>buildPublishedArticle(tweet,qualifyTweet(tweet),article),/高影响政治权力主张/);
});

test('最高层权力报道须由两家独立事实来源共同支持或有官方原始材料',()=>{
  const article={title:'中共中央调整最高层权力分工',summary:'公开材料说明有关权力分工已经调整。',content:qualityBody,editorial_depth:'standard',appears_old_news:false,editorial_review};
  const independentTweet={...chinaTweet,context_research:{web_search_completed:true,text:'两家独立报道说明同一项权力调整。',sources:[
    {url:'https://apnews.com/article/china-power',title:'AP',kind:'web_evidence',tool_cited:true},
    {url:'https://www.reuters.com/world/china/power',title:'Reuters',kind:'web_evidence',tool_cited:true},
  ]}};
  assert.equal(buildPublishedArticle(independentTweet,qualifyTweet(independentTweet),article).status,'published');

  const officialTweet={...chinaTweet,context_research:{web_search_completed:true,text:'中央纪委国家监委发布原始通报。',sources:[
    {url:'https://www.ccdi.gov.cn/toutiaon/202612/t20261204_1.html',title:'官方通报',kind:'web_evidence',tool_cited:true},
  ]}};
  assert.equal(buildPublishedArticle(officialTweet,qualifyTweet(officialTweet),{...article,editorial_review:{...editorial_review,independent_sources:false}}).status,'published');
});

test("中国报道与美国时政均要求明确通过可读性评价", async()=>{
  const {chinaReaderFlowPassed}=await import("./china-hot-li-teacher-ingest.mjs");
  assert.equal(chinaReaderFlowPassed({route:"china"},{editorial_review:{grounded:true}}),false);
  assert.equal(chinaReaderFlowPassed({route:"china"},{editorial_review:{reader_flow_ok:false,reader_flow_issue:"先出现一串拍品编号，导语未讲撤拍"}}),false);
  assert.equal(chinaReaderFlowPassed({route:"china"},{editorial_review:{reader_flow_ok:true}}),true);
  assert.equal(chinaReaderFlowPassed({route:"us-politics"},{editorial_review:{}}),false);
  assert.equal(chinaReaderFlowPassed({route:"us-politics"},{editorial_review:{reader_flow_ok:true}}),true);
});

test("编辑描述具体难读段落；自动重写一遍后仍不通过则不发", async t=>{
  let writes=0, reviews=0;
  t.mock.method(globalThis,"fetch",async(_url,options)=>{
    const input=JSON.parse(options.body);
    if(input.text.format.name==="china_hot_editorial_review"){
      reviews++;
      assert.match(input.instructions,/第一次看到这条消息/);
      assert.ok(input.text.format.schema.required.includes("reader_flow_ok"));
      return Response.json({output_text:JSON.stringify({...editorial_review,reader_flow_ok:false,reader_flow_issue:"首段堆术语，没有先交代校门发生了什么"})});
    }
    writes++;
    if(writes===2) assert.match(input.input[0].content[0].text,/首段堆术语/);
    return Response.json({output_text:JSON.stringify({title:"高中教学楼密集栅栏引发讨论",summary:"学生分享教学楼画面。",content:"一位学生分享高中教学楼的视频，楼梯间向上可见密集栅栏。"+qualityBody.slice(10),seo_keywords:"校园,教学楼",appears_old_news:false,old_news_reason:"",source_sufficient:true,rejection_reason:""})});
  });
  await assert.rejects(generateArticle(qualifyTweet(socialExamples[1]), {...socialExamples[1], created_at:chinaTweet.created_at,media:chinaTweet.media}),/可读性复核未通过.*首段堆术语/);
  assert.equal(writes,2);
  assert.equal(reviews,2);
});


test('an unsupported sentence overrides a contradictory passing factual verdict',()=>{
 const result=applyUnsupportedClaimReview({grounded:true,unsupported_claims:['相关部门已开启冬季特别接访服务。'],reason:'通过'});
 assert.equal(result.grounded,false);
 assert.match(result.reason,/冬季特别接访/);
 assert.equal(applyUnsupportedClaimReview({grounded:false,unsupported_claims:[]}).grounded,false);
});


test('Chinese appointment reports retain political classification for short and English originals',async()=>{
 const {primaryPublicationSection}=await import('./china-hot-li-teacher-ingest.mjs');
 assert.equal(primaryPublicationSection('china',{title:'巴特尔任自然资源部党组书记',summary:'海南常务副省长巴特尔接替刘国洪。'},{text:'海南副省长巴特尔接替刘国洪，出任自然资源部中共党组书记。'}),'中国政治');
 assert.equal(primaryPublicationSection('china',{title:'张国清兼任上海市委书记',summary:'上海宣布人事任命。'},{text:"China has replaced Chen Jining, the ruling communist party's top official in Shanghai, two weeks after the anti-graft watchdog put him under investigation."}),'中国政治');
 assert.equal(primaryPublicationSection('china',{title:'高校要求学生捐款',summary:'学生质疑教材费。'},{text:'学生在帖子中提到市委两个字。'}),'中国热门头条');
 assert.equal(primaryPublicationSection('us-politics',{title:'美国议员评论上海任命'},{text:'议员谈中国人事'}),'美国时政');
});


test('省略年份的旧视频日期不能被当日新帖改写，跨年未来日期不误判',()=>{
  const now=Date.parse('2026-12-13T21:00:00Z');
  const tweet={id:"2132153574084026573",created_at:'2026-12-13T16:40:00Z',original_x_post:true,source_username:'whyyoutouzhele',text:'12月11日，观海视频发布珠海现场视频，画面中一位观众的鞋跟断裂，一名官兵蹲下帮助补鞋。视频配文称军民鱼水情，随附评论对胶水和鞋子细节提出疑问，没有提供新的现场经过或官方回应。'};
  const article={title:'公开帖文转述珠海补鞋视频与评论',summary:'帖文附上补鞋画面。',content:'视频中可见观众与官兵。\n\n'+qualityBody,editorial_depth:'standard',appears_old_news:false};
  for(const date of ['12月11日','2026年12月11日','2026-12-11']) {
    const source={...tweet,text:tweet.text.replace('12月11日',date)};
    const qualified=qualifyTweet(source);
    const options=chinaArticleFreshnessOptions(source,qualified,article,now);
    assert.equal(options.some(option=>option.kind==='new_china_post_material'),false,date);
    const bypass={...article,editorial_review:{...editorial_review,attributed_source:true,freshness_post_material:true,freshness_evidence_index:options.length,freshness_source_url:`https://x.com/i/web/status/${tweet.id}`,freshness_quote:qualified.text,freshness_event_date:tweet.created_at}};
    assert.equal(reviewNewChinaPostMaterial(bypass,source,qualified,now),false,date);
  }
  const future={...tweet,text:'学生投稿反映学校发放了新的安排表，材料列出1月1日以后校舍的值班地点和使用范围，不同年级分开使用。家长希望核对接送入口，随附表格没有说明活动已经开始，稿件报道的是这次公开的具体材料。'};
  assert.equal(chinaArticleFreshnessOptions(future,qualifyTweet(future),article,now).some(option=>option.kind==='new_china_post_material'),true);
});

test('重庆现场视频套话及只删套话的残句都不能构建发布稿', () => {
  for (const title of ['重庆一处现场视频引发关注', '重庆一处现场视频', '重庆学校为何调整开学时间']) {
    assert.throws(() => buildPublishedArticle(chinaTweet, qualifyTweet(chinaTweet), {
      title, content:qualityBody, editorial_review
    }), /标题/);
  }
});

test('中国热门头条先按正文重拟再送独立审核，不重新生成正文', async t => {
  const tweet = {...chinaTweet, context_research_attempted:true, short_copy_research_attempted:true};
  const expected = '重庆学校公布开学时间与后续教学安排';
  const stages = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const request = JSON.parse(options.body);
    const kind = request.text.format.name;
    const reply = data => Response.json({output_text:JSON.stringify(data)});
    if (kind === 'news_title_rewrite') {
      stages.push('rewrite');
      assert.ok(JSON.parse(request.input).content.includes(expected));
      return reply({subject:'重庆学校',action:'公布',fact:'开学时间与后续教学安排',evidence:expected+'。'});
    }
    if (kind === 'china_hot_editorial_review') {
      stages.push('review');
      assert.ok(!JSON.stringify(request.input).includes('引发关注'));
      return reply(editorial_review);
    }
    stages.push('write');
    assert.match(request.instructions, /引发关注/);
    return reply({title:'重庆一处现场视频引发关注',summary:'校方公布具体安排。',content:qualityBody,
      source_sufficient:true,appears_old_news:false,editorial_depth:'standard'});
  });
  const article = await generateArticle(qualifyTweet(tweet), tweet);
  assert.deepEqual(stages, ['write','rewrite','review']);
  assert.equal(article.title,expected);
  assert.equal(bodyCharacterCount(article.content),bodyCharacterCount(qualityBody));
});
