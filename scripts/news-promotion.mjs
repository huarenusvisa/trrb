// Apply before scoring, and again to the edited headline. Withdrawn sources
// stay excluded even if another feed changes the wording or UTM parameters.
// A launch boast that only says the project was accident-free is still an advertisement.
function withoutSafetySlogan(value) {
  return String(value || '').replace(/无事故|零事故|未发生事故|没有事故|無事故/g, '');
}

export function isPromotion(value,url='') {
  const text=String(value||'').normalize('NFKC').replace(/\s+/g,' ').slice(0,4000);
  if (/chinanews\.com\.cn\/sh\/2026\/12-18\/10751(?:176|224)\.shtml/i.test(url+' '+text))return true;
  const lead=text.slice(0,240);
  // Keep public incidents and enforcement reports even if they quote an ad.
  const incident=/取消|停办|停辦|退票|退款|维权|維權|投诉|投訴|踩踏|冲突|衝突|受伤|受傷|遇难|伤亡|火灾|事故|欠薪|诈骗|詐騙|骗局|被查|查处|起诉|判决|罚款|处罚|被罚|立案|调查|涉嫌|冻结|被盗|挤兑|破产|fraud|scam|cancelled|canceled|lawsuit|arrested/i;
  if (!incident.test(withoutSafetySlogan(lead))) {
    const exchange=/币安|幣安|欧易|歐易|binance|okx|bybit|bitget|加密货币|交易所|crypto/i;
    const referral=/返[佣傭]|反佣|手续费返[还現现]|手續費返還|邀请码|邀請碼|注册优惠|注册奖励|referral (code|link)|fee rebate/i;
    if (exchange.test(text) && referral.test(text)) return true;
    const holiday=/元旦|新年|过年|春节|春節|迎春|新春|跨年|元宵|国庆|中秋|假期|节庆|假日|佳节|文旅|holiday|new year|spring festival/i;
    const program=/文化活动|文艺活动|演出|展演|演艺|演唱会|游园|灯会|逛集市|庙会|文化节|旅游攻略|这样玩|去哪玩|live performances?|festival performances?|holiday events/i;
    if (holiday.test(lead) && program.test(lead)) return true;
  }
  if (/召回|事故|立案|被查|被捕|遭查|被罚|调查|起诉|开庭|判决|曝光|死亡|伤亡|受伤|被困|投诉|维权|火灾|失踪|遇难|破产|裁员|泄露|被指|涉嫌|诈骗|侵权|罢工|停运|罚款|禁令|recall|lawsuit|charged with/i.test(withoutSafetySlogan(lead)))return false;
  if (/广告合作|商业推广|品牌推广|赞助内容|推广链接|限时优惠|扫码下单|立即购买|点击购买|优惠码|招商加盟|#(?:ad|sponsored)\b|paid partnership|promo code|shop now/i.test(lead))return true;
  if (/安吉.{0,32}(?:人与青山两不负|生态警长)|(?:吉林|造雪机).{0,70}(?:全链崛起|冰雪装备全链)|(?:生态警长|最美警察|最美基层|先进典型).{0,70}(?:几乎每天|每日|巡护|坚守|守护)|(?:城市|文旅|旅游|招商|产业)推介(?:会|活动|片)|(?:公司|企业|品牌|产业|产品|装备).{0,60}(?:重磅推出|全链崛起|赋能发展|打造标杆|引领潮流|匠心打造|焕发活力|再创辉煌|全新亮相)|(?:打造|建设).{0,18}(?:样板城市|城市名片|文旅名片)|(?:造雪机|滑雪板).{0,40}全链发展/.test(lead))return true;
  // A launch/brand feature is not a public-affairs story merely because a
  // large outlet shared it. Consumer harm, enforcement and material company
  // changes remain eligible for independent reporting.
  if (/监管|调查|調查|起诉|起訴|召回|质量问题|質量問題|安全隐患|安全隱患|数据泄露|數據洩露|侵权|侵權|停运|停運|裁员|裁員|破产|破產|罚款|罰款|处罚|處罰|欺诈|欺詐|投诉|投訴|禁令|禁止|罢工|罷工|事故/.test(withoutSafetySlogan(text))) return false;
  // Financing plans, project praise and achievement write-ups are not public-affairs news.
  if (isSoftRelease(text)) return true;
  const item = /游戏|遊戲|手游|手遊|新品|新款|品牌|手机|手機|汽车|汽車|电动车|電動車|旅游套餐|旅遊套餐|楼盘|樓盤|餐厅|餐廳|(?:^|\W)app(?:$|\W)/i;
  const marketing = /发布新作|發佈新作|推出新作|新作《|出品|首发|首發|发售|發售|开售|開售|预售|預售|限时优惠|限時優惠|促销|促銷|折扣|欢迎购买|歡迎購買|立即下载|立即下載|全新体验|全新體驗|推出.{0,25}(?:游戏|遊戲|手游|手遊|产品|產品|新品|品牌|手机|手機|汽车|汽車)|发布.{0,25}(?:游戏|遊戲|手游|手遊|产品|產品|新品|品牌|手机|手機|汽车|汽車)/i;
  return item.test(text) && marketing.test(text);
}

// A listing plan, a project-praise item, or a drill that only claims a record
// has no public-affairs event. Harm, enforcement and labor disputes are not soft.
export function isSoftRelease(value) {
  const text = String(value || '');
  const stripped = withoutSafetySlogan(text);
  if (/被查|立案|起诉|召回|事故|死亡|伤亡|遇难|欠薪|罢工|维权|泄露|造假|欺诈|诈骗|暴雷|退市|罚没|处罚|制裁|冲突|开火|坠毁|失事|被击|军售|封锁|被拒|暂缓|叫停/.test(stripped)) return false;
  // A company saying its plant is fully on stream is a launch advertisement.
  // A leak, fire, stoppage or injury at that plant is still a news event.
  if (/(?:全面|正式|顺利|建成|竣工)投产|投产仪式|投产庆典|全面达产|打造绿色低碳|绿色低碳石化|fully starts operations|promoting low-carbon petrochemicals/i.test(text)
      && !/泄漏|污染|爆炸|抗议|停工|停产|起火|火灾|受伤|中毒|超标|调查|曝光/.test(stripped)) return true;
  if (/(?:计划|拟|准备|将).{0,16}(?:登陆港交所|赴港上市|申请上市|公开募股)|拟融资|计划融资|首次公开募股|\bIPO\b/.test(text)) return true;
  if (/(?:吸纳|雇佣|雇用).{0,18}(?:当地|本地).{0,10}(?:工人|员工|劳动力)|提供培训提升技能|促进当地就业|技能培训和资格认证/.test(text)) return true;
  if (/(?:辽宁舰|山东舰|福建舰|航母编队).{0,48}(?:远海训练|远海实战|海上部署).{0,24}(?:纪录|记录|返回)|创中国海军|海上部署时间最长/.test(text)) return true;
  return false;
}

export function departmentCircular(value) {
  return /(?:[一二三四五六七八九十百\d]+(?:个)?(?:部门|部委)|多部门|多部委|国务院办公厅|国家卫健委|教育部|工信部|财政部|商务部|发改委|民政部|公安部)(?!长|副部长|原部长).{0,26}(?:联合印发|发布通知|印发|联合发布|部署|指导意见|规划|实施方案|发文|出台措施)/.test(String(value||'').slice(0,120));
}
