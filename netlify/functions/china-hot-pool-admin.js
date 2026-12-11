const { authenticateAdmin, rest, safeText } = require("./_shared/supabase-admin");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify(body) });

async function articleFor(id) {
  if (!id) return null;
  const rows = await rest("articles", { query: { select: "id,status,visibility,metadata", id: `eq.${id}`, limit: "1" } });
  return Array.isArray(rows) ? rows[0] || null : null;
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(204, {});
  try {
    const { user } = await authenticateAdmin(event);
    const input = event.body ? JSON.parse(event.body) : {};
    const action = safeText(input.action || event.queryStringParameters?.action || "list", 40);
    if (action === "list") {
      const batch = input.batch === "20261208-81";
      const rows = await rest("news_candidates", { query: { ...(batch ? { pipeline: "eq.china-hot-li-teacher-v2", and: "(collected_at.gte.2026-12-08T05:00:00Z,collected_at.lte.2026-12-08T19:39:08.619Z)", id: "in.(8517,8518,8519,8520,8521,8522,8523,8524,8525,8526,8527,8528,8529,8530,8531,8532,8533,8534,8535,8536,8537,8538,8539,8540,8541,8542,8543,8544,8545,8546,8547,8548,8549,8550,8551,8552,8553,8554,8555,8556,8557,8558,8559,8560,8561,8562,8563,8564,8565,8566,8567,8568,8569,8570,8571,8572,8573,8574,8575,8576,8577,8578,8579,8580,8581,8582,8583,8584,8585,8586,8587,8588,8589,8590,8591,8592,8593,8594,8595,8596,8597)" } : {}), select: "id,external_id,pipeline,proposed_section,source_url,source_account,source_name,raw_text,raw_payload,ai_payload,decision,decision_reason,article_id,collected_at,processed_at,created_at,updated_at", ...(!batch ? { pipeline: "like.china-hot-li-teacher%", decision: "in.(processing,pending_review,ready_for_review,review_required,failed,taken_down)" } : {}), order: "collected_at.desc", limit: batch ? "81" : "200" } });
      const items = (Array.isArray(rows) ? rows : []).filter(row=>batch || row.ai_payload?.tombstone!==true);
      return json(200, { ok: true, items });
    }
    const candidateId = safeText(input.id, 100);
    if (!candidateId) return json(400, { error: "缺少内容池记录ID" });
    const candidates = await rest("news_candidates", { query: { select: "*", id: `eq.${candidateId}`, pipeline: "like.china-hot-li-teacher%", limit: "1" } });
    const candidate = Array.isArray(candidates) ? candidates[0] : null;
    if (!candidate) return json(404, { error: "内容池记录不存在" });
    const article = await articleFor(candidate.article_id);
    const time = new Date().toISOString();
    if (["take_down", "restore"].includes(action)) {
      if (!article) return json(409, { error: "这条记录没有关联文章" });
      if (action === "take_down" && candidate.decision !== "published") return json(409, { error: "只有已发布文章才能下架" });
      if (action === "restore" && candidate.decision !== "taken_down") return json(409, { error: "未经加工的审核草稿不能直接恢复发布，请先重新加工或人工编辑" });
      const restored = action === "restore";
      const metadata = article.metadata && typeof article.metadata === "object" ? article.metadata : {};
      await rest("articles", { method: "PATCH", query: { id: `eq.${article.id}` }, body: { status: restored ? "published" : "hidden", visibility: restored ? "public" : "private", metadata: { ...metadata, content_pool_action: action, content_pool_action_at: time, content_pool_action_by: user.id } }, prefer: "return=minimal" });
      await rest("news_candidates", { method: "PATCH", query: { id: `eq.${candidateId}` }, body: { decision: restored ? "published" : "taken_down", decision_reason: restored ? "管理员从内容池恢复发布" : "管理员从内容池下架", updated_at: time }, prefer: "return=minimal" });
      return json(200, { ok: true });
    }
    if (action === "close_review") {
      if (candidate.decision === "published" || article?.status === "published") return json(409, { error: "已发布稿请沿原稿更正，不得从待审结案入口处理" });
      if (input.updated_at !== candidate.updated_at) return json(409, { error: "记录已变化，请刷新后重试" });
      const reason = safeText(input.reason, 2000);
      const disposition = input.disposition;
      if (!["duplicate", "old_no_progress", "unsupported"].includes(disposition) || reason.length < 12) return json(400, { error: "请选择结案原因并填写具体依据" });
      const destination = safeText(input.merged_url, 500);
      if (disposition === "duplicate" && !/^https:\/\/trrb\.net\//.test(destination)) return json(400, { error: "重复稿必须记录合并去向的本站公开网址" });
      const payload = candidate.ai_payload && typeof candidate.ai_payload === "object" ? candidate.ai_payload : {};
      const result = await rest("news_candidates", { method: "PATCH", query: { id: `eq.${candidateId}`, updated_at: `eq.${candidate.updated_at}` }, body: { decision: disposition === "duplicate" ? "duplicate" : "rejected", decision_reason: reason, ai_payload: { ...payload, manual_editor_lock: true, editorial_disposition: disposition, merged_public_url: destination || null, disposition_by: user.id, disposition_at: time }, updated_at: time }, prefer: "return=representation" });
      if (!Array.isArray(result) || !result.length) return json(409, { error: "记录已变化，请刷新后重试" });
      return json(200, { ok: true });
    }
    if (action === "delete") {
      if (article) {
        await rest("news_candidates", { method: "PATCH", query: { id: `eq.${candidateId}` }, body: { raw_text: "", raw_payload: { tombstone: true, deleted_at: time }, ai_payload: { status: "deleted_by_editor", tombstone: true }, proposed_section: null, article_id: null, decision: "deleted", decision_reason: "管理员已删除稿件内容，仅保留来源ID防止重复采集", updated_at: time }, prefer: "return=minimal" });
        await rest("articles", { method: "DELETE", query: { id: `eq.${article.id}` }, prefer: "return=minimal" });
      } else {
        await rest("news_candidates", { method: "PATCH", query: { id: `eq.${candidateId}` }, body: { raw_text: "", raw_payload: { tombstone: true, deleted_at: time }, ai_payload: { status: "deleted_by_editor", tombstone: true }, proposed_section: null, article_id: null, decision: "deleted", decision_reason: "管理员已删除稿件内容，仅保留来源ID防止重复采集", updated_at: time }, prefer: "return=minimal" });
      }
      return json(200, { ok: true });
    }
    return json(400, { error: "不支持的操作" });
  } catch (error) {
    return json(Number(error.statusCode) || 500, { error: error.message || "内容池操作失败" });
  }
};
