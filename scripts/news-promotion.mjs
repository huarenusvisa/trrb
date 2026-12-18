// Apply before scoring, and again to the edited headline. Withdrawn sources
// stay excluded even if another feed changes the wording or UTM parameters.
export function isPromotion(value,url='') {
  const text=String(value||'').normalize('NFKC').replace(/\s+/g,' ').slice(0,4000);
  if (/chinanews\.com\.cn\/sh\/2026\/12-18\/10751(?:176|224)\.shtml/i.test(url+' '+text))return true;
  const lead=text.slice(0,240);
  if (/召回|事故|立案|被查|被捕|遭查|被罚|调查|起诉|开庭|判决|曝光|死亡|伤亡|受伤|被困|投诉|维权|火灾|失踪|遇难|破产|裁员|泄露|被指|涉嫌|诈骗|侵权|罢工|停运|罚款|禁令|recall|lawsuit|charged with/i.test(lead))return false;
  if (/广告合作|商业推广|品牌推广|赞助内容|推广链接|限时优惠|扫码下单|立即购买|点击购买|优惠码|招商加盟|#(?:ad|sponsored)\b|paid partnership|promo code|shop now/i.test(lead))return true;
  if (/安吉.{0,32}(?:人与青山两不负|生态警长)|(?:吉林|造雪机).{0,70}(?:全链崛起|冰雪装备全链)|(?:生态警长|最美警察|最美基层|先进典型).{0,70}(?:几乎每天|每日|巡护|坚守|守护)|(?:城市|文旅|旅游|招商|产业)推介(?:会|活动|片)|(?:公司|企业|品牌|产业|产品|装备).{0,60}(?:重磅推出|全链崛起|赋能发展|打造标杆|引领潮流|匠心打造|焕发活力|再创辉煌|全新亮相)|(?:打造|建设).{0,18}(?:样板城市|城市名片|文旅名片)|(?:造雪机|滑雪板).{0,40}全链发展/.test(lead))return true;
  // A launch/brand feature is not a public-affairs story merely because a
  // large outlet shared it. Consumer harm, enforcement and material company
  // changes remain eligible for independent reporting.
  if (/监管|调查|調查|起诉|起訴|召回|质量问题|質量問題|安全隐患|安全隱患|数据泄露|數據洩露|侵权|侵權|停运|停運|裁员|裁員|破产|破產|罚款|罰款|处罚|處罰|欺诈|欺詐|投诉|投訴|禁令|禁止|罢工|罷工|事故/.test(text)) return false;
  const item = /游戏|遊戲|手游|手遊|新品|新款|品牌|手机|手機|汽车|汽車|电动车|電動車|旅游套餐|旅遊套餐|楼盘|樓盤|餐厅|餐廳|(?:^|\W)app(?:$|\W)/i;
  const marketing = /发布新作|發佈新作|推出新作|新作《|出品|首发|首發|发售|發售|开售|開售|预售|預售|限时优惠|限時優惠|促销|促銷|折扣|欢迎购买|歡迎購買|立即下载|立即下載|全新体验|全新體驗|推出.{0,25}(?:游戏|遊戲|手游|手遊|产品|產品|新品|品牌|手机|手機|汽车|汽車)|发布.{0,25}(?:游戏|遊戲|手游|手遊|产品|產品|新品|品牌|手机|手機|汽车|汽車)/i;
  return item.test(text) && marketing.test(text);
}

export function departmentCircular(value) {
  return /(?:[一二三四五六七八九十百\d]+(?:个)?(?:部门|部委)|多部门|多部委|国务院办公厅|国家卫健委|教育部|工信部|财政部|商务部|发改委|民政部|公安部)(?!长|副部长|原部长).{0,26}(?:联合印发|发布通知|印发|联合发布|部署|指导意见|规划|实施方案|发文|出台措施)/.test(String(value||'').slice(0,120));
}
