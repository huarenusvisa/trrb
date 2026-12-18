const CHINA_HOT_CATEGORY = "中国热门头条";
const CHINA_HOT_DISPLAY_NAME = "中国热门头条";

const CHINA_SIGNALS = [
  "中国", "中国大陆", "大陆", "内地", "中共中央", "国务院", "全国人大", "全国政协", "最高人民法院", "最高人民检察院",
  "公安部", "国家安全部", "国安部", "教育部", "财政部", "商务部", "外交部", "国家卫健委", "国家发改委", "中国人民银行", "央行",
  "北京", "上海", "天津", "重庆", "河北", "山西", "辽宁", "吉林", "黑龙江", "江苏", "浙江", "安徽", "福建", "江西",
  "山东", "河南", "湖北", "湖南", "广东", "海南", "四川", "贵州", "云南", "陕西", "甘肃", "青海", "内蒙古", "广西",
  "西藏", "宁夏", "新疆", "广州", "深圳", "武汉", "成都", "西安", "杭州", "南京", "苏州", "郑州", "长沙", "合肥", "东莞", "宁波",
  "济南", "青岛", "厦门", "福州", "南昌", "昆明", "贵阳", "海口", "乌鲁木齐", "哈尔滨", "黄河以南", "黄河以北", "南方周末", "长春", "沈阳", "大连",
  "新华社", "人民日报", "环球时报", "央视", "抖音", "微博", "微信", "小红书", "B站", "哔哩哔哩", "知乎", "快手",
  "台湾", "台灣", "臺灣", "台海", "南海", "两岸", "兩岸", "东沙", "東沙", "解放军", "解放軍",
  "知到", "智慧树", "华为", "任正非", "Ren Zhengfei", "腾讯", "百度", "阿里巴巴", "京东", "拼多多", "小米", "比亚迪", "理想汽车", "理想智驾", "高考", "彩礼"
  , "习近平", "李强", "赵乐际", "王沪宁", "蔡奇", "丁薛祥", "李希", "中共", "共产党", "中央政治局", "政治局常委",
  "中央纪委", "中央批示", "国家监委", "纪委监委", "省委", "市委", "县委", "党委", "党政", "官员", "干部", "书记", "市长", "省长",
  "政协委员", "人大代表", "反腐", "双开", "落马", "巡视组", "宣传部", "统战部", "组织部", "政法委"
];

const US_SIGNALS = [
  "美国", "美方", "白宫", "国会", "参议院", "众议院", "特朗普", "川普", "联邦调查局", "国土安全部", "纽约",
  "洛杉矶", "芝加哥", "旧金山", "佛罗里达", "加州", "德州", "联邦法院", "美国最高法院", "fbi", "ice", "dhs"
];

function normalize(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Classification is intentionally based on the headline and opening lead. A
// headline that directly names China, a Chinese institution, place or major
// platform is China-related even when a foreign actor appears first. Purely
// foreign headlines still stay out of the China Hot section.
function isChinaHotHeadline(title, content = "") {
  const headline = normalize(title);
  const lead = normalize(content).slice(0, 1200);
  if (!headline) return false;

  const firstIndex = (signals, text) => signals.reduce((best, signal) => {
    const index = /^(ice|fbi|dhs)$/.test(signal)
      ? text.search(new RegExp("\\b" + signal + "\\b","i"))
      : text.indexOf(normalize(signal));
    return index >= 0 && (best < 0 || index < best) ? index : best;
  }, -1);
  const chinaHeadlineIndex = firstIndex(CHINA_SIGNALS, headline);
  const usHeadlineIndex = firstIndex(US_SIGNALS, headline);

  if (chinaHeadlineIndex >= 0) return true;
  if (usHeadlineIndex >= 0) return false;
  return firstIndex(CHINA_SIGNALS, lead) >= 0;
}

function displayCategoryName(category) {
  return isChinaHotCategory(category)
    ? CHINA_HOT_DISPLAY_NAME
    : String(category || "");
}

function isChinaHotCategory(category) {
  const value = normalize(category);
  return value === normalize(CHINA_HOT_CATEGORY) || value === normalize("热门头条");
}

// Public selects read only this one metadata key through a PostgREST JSON-path
// alias, so the rest of articles.metadata is never fetched or exposed.
const HUMAN_CATEGORY_OVERRIDE_SELECT = "human_category_override:metadata->>human_category_override";

function humanCategoryOverride(row) {
  if (!row || typeof row !== "object") return "";
  if (typeof row.human_category_override === "string") return row.human_category_override;
  let metadata = row.metadata;
  if (typeof metadata === "string") {
    try { metadata = JSON.parse(metadata); } catch { metadata = null; }
  }
  const value = metadata && typeof metadata === "object" ? metadata.human_category_override : "";
  return typeof value === "string" ? value : "";
}

// An editor-approved China Hot override is only honoured when the stored
// category agrees with it; any other override is not an approval for China Hot.
function hasHumanChinaHotOverride(row) {
  const override = humanCategoryOverride(row);
  return Boolean(override) && isChinaHotCategory(override) && isChinaHotCategory(row?.category_name);
}

// Unreviewed/automatic records still go through the headline heuristic.
function isChinaHotEligibleRow(row) {
  if (hasHumanChinaHotOverride(row)) return true;
  if (isChinaHotCategory(row?.category_name) && row.section_review === 'hot-headlines' && row.review_title === row.title) return true;
  return isChinaHotHeadline(row?.title, `${row?.summary || ""} ${row?.content || ""}`);
}

const REVIEW_SELECT = "section_review:metadata->section_review_v1->>section,review_title:metadata->section_review_v1->>title";
module.exports = {
  REVIEW_SELECT,
  HUMAN_CATEGORY_OVERRIDE_SELECT,
  hasHumanChinaHotOverride,
  isChinaHotEligibleRow,
  CHINA_HOT_CATEGORY,
  CHINA_HOT_DISPLAY_NAME,
  isChinaHotCategory,
  isChinaHotHeadline,
  displayCategoryName
};
