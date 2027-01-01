import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('keeps the App homepage on the PC mobile content structure', () => {
  const home = read('app/(tabs)/index.tsx');
  const i18n = read('src/i18n/i18n-core.ts');
  const api = read('src/api/trrb.ts');
  const renderStart = home.indexOf('return (');
  const renderedHome = home.slice(renderStart);
  const markers = ['testID="home-important-carousel"', 'testID="home-rankings"', 'testID="home-topics"', 'testID={`home-news-${key}`}', 'testID={`home-portal-${section.key}`}', '<ReaderServices />'];
  let position = -1;
  for (const marker of markers) {
    const next = renderedHome.indexOf(marker);
    assert.ok(next > position, `${marker} must remain in canonical homepage order`);
    position = next;
  }
  assert.match(home, /titleKey: 'home\.topicXiTitle'/);
  assert.doesNotMatch(home, /topicFinanceTitle|trrb\.net\/niulai/);
  assert.match(home, /newsSections = \[\s*\{ key: 'china-hot', titleKey: 'home\.sectionChinaHot', category: '中国热门头条'/);
  for (const section of ['移民法官通过率', '移民美国', '美国判例与新规', '招聘求职', '移民社区', '订阅每日快报', '加入读者群', '投稿爆料']) {
    assert.ok(i18n.includes(section), `${section} must stay in the localized App homepage content`);
  }
  for (const marker of ['home.portalJudgesTitle', 'home.portalImmigrationTitle', 'home.portalLegalTitle', 'home.portalJobsTitle', 'home.portalCommunityTitle', 'home.readerSubscribeTitle', 'home.readerGroupTitle', 'home.readerTipsTitle']) {
    assert.ok((home + read('src/components/ReaderServices.tsx')).includes(marker), `${marker} must stay on the App homepage`);
  }
  assert.match(api, /public-home-bundle/);
  assert.match(home, /fetchHomepageBundle\(\)/);
});


test('loads the visible hero before below-the-fold homepage images', () => {
  const home = read('app/(tabs)/index.tsx');
  assert.match(home, /setShowDeferredImages\(true\)/);
  assert.match(home, /testID={`home-important-image-\${index}`} priority={index === 0 \? 'high' : 'normal'}/);
  assert.match(home, /uri={showDeferredImages \? topic\.image : undefined}[^>]*priority="low"/);
  assert.match(home, /uri={showDeferredImages \? first\.cover_image : undefined}[^>]*priority="low"/);
  assert.match(home, /InteractionManager\.runAfterInteractions[\s\S]*setShowDeferredImages\(true\)/);
  assert.match(home, /importantCarousel\.slice\(1, 3\)[\s\S]*InteractionManager\.runAfterInteractions[\s\S]*prefetchNewsImages/);
});

test('guards homepage external links and keeps failures retryable', () => {
  const home = read('app/(tabs)/index.tsx');
  const i18n = read('src/i18n/i18n-core.ts');
  assert.match(home, /const externalActionRef = useRef\(false\)/);
  assert.match(home, /if \(externalActionRef\.current\) return/);
  assert.match(home, /Linking\.canOpenURL\(url\)[\s\S]*Linking\.openURL\(url\)/);
  assert.match(home, /setExternalFailure\(\{ url, label \}\)/);
  assert.match(home, /AccessibilityInfo\.announceForAccessibility\(t\('home\.externalLinkFailed'/);
  assert.match(home, /testID="home-external-link-error"[\s\S]*accessibilityRole="alert"/);
  assert.match(home, /testID="home-external-link-retry"[\s\S]*onPress=\{\(\) => void openExternal\(externalFailure\.url, externalFailure\.label\)\}/);
  assert.match(home, /<ReaderServices \/>/);
  assert.doesNotMatch(home, /https:\/\/trrb.net\/#(?:daily|submit|community)/);
  assert.doesNotMatch(home, /Linking\.openURL\(service\.url\)|Linking\.openURL\(section\.url\)/);
  assert.match(i18n, /'home\.externalLinkFailed': '无法打开“\{title\}”。请检查网络或稍后重试。'/);
  assert.match(i18n, /'home\.retryExternal': 'Try opening again'/);
});

test('shows the U.S. section once instead of repeating it on every card', () => {
  const america = read('app/(tabs)/america.tsx');
  const i18n = read('src/i18n/i18n-core.ts');
  assert.match(i18n, /'america\.heading': '美国时政'/);
  assert.doesNotMatch(america, /style=\{styles\.cat\}/);
});

test('keeps category labels at the page level and rotates important news on the homepage', () => {
  const home = read('app/(tabs)/index.tsx');
  const list = read('src/components/PaginatedNewsList.tsx');
  const categoryFlow = read('.maestro/home-category-article.yml');
  assert.match(list, /testID="category-screen-title"/);
  assert.doesNotMatch(list, /newsCategoryName|styles\.category/);
  assert.match(home, /testID="home-important-carousel"/);
  assert.match(home, /pagingEnabled/);
  assert.match(home, /importantCarousel\.map/);
  assert.match(home, /setInterval[\s\S]*carouselRef\.current\?\.scrollTo/);
  assert.match(home, /testID=\{item\.category === '中国热门头条' \? 'home-nav-hot' : undefined\}/);
  assert.match(categoryFlow, /id: "home-nav-hot"/);
  assert.match(categoryFlow, /id: "category-screen-title"/);
  assert.doesNotMatch(categoryFlow, /visible: "重要新闻"|text: "重要新闻"/);
  for (const category of ['中国热门头条', '美国时政', '美国执法与警情', '中国政治', '移民法官通过率', '美国判例与新规', '招聘求职', '移民社区']) {
    assert.match(home, new RegExp(`category: '${category}'`));
  }
});

test('merged enforcement, Xi and election topics stay aligned with PC without losing ICE map', () => {
  const home = read('app/(tabs)/index.tsx');
  const api = read('src/api/trrb.ts');
  assert.match(home, /key: 'xi',[\s\S]*?titleKey: 'home\.topicXiTitle'/);
  assert.match(home, /key: 'us-enforcement'/);
  assert.match(home, /key: 'china-politics'/);
  assert.match(home, /https:\/\/trrb.net\/ice/);
  assert.match(read('src/navigation/knowledge-portals.ts'), /midterm-elections/);
  assert.match(read('src/navigation/knowledge-portals.ts'), /xijinping/);
  assert.match(home, /rankCategories[^;]*'ICE执法动态'/s);
  assert.match(home, /importantHomepageEligible\(item\)/);
  assert.match(home, /globalHomepageEligible\(item\)/);
  assert.match(home, /homepageSectionMatches\(item, section.key, section.aliases\)/);
  assert.match(api, /public-editorial-articles/);
  assert.match(home, /useForegroundRetry\(true, retryHome/);
  const nav = home.slice(home.indexOf('const HOME_NAV_ITEMS'), home.indexOf('const ONBOARDING_LANGUAGES'));
  assert.doesNotMatch(nav, /习近平|topicXi/);
});

test('renders continuous previous and next official-news navigation', () => {
  const detail = read('app/article/[id].tsx');
  const api = read('src/api/trrb.ts');
  assert.match(api, /fetchArticleNavigation/);
  assert.match(api, /fetchArticlePage\(\{ offset, limit: 60 \}\)/);
  assert.match(detail, /testID="article-previous"/);
  assert.match(detail, /testID="article-next"/);
});


test('Each focus topic opens its canonical webpage inside the App', () => {
 const home = read('app/(tabs)/index.tsx');
 const screen = read('app/knowledge.tsx');
 const cards = home.split('const topicCards = [')[1].split('] as const')[0];
 const pc = read('../../index.html').split('id="topic-focus"')[1].split('</section>')[0];
 assert.deepEqual([...cards.matchAll(/key: '([a-z]+)'/g)].map(m => m[1]), [...pc.matchAll(/data-topic="([a-z]+)"/g)].map(m => m[1]));
 assert.ok(!home.includes("params: { kind: 'topics' }"));
 assert.doesNotMatch(pc.split("</header>")[0], /<a\b/);
 assert.ok(home.includes("router.push({ pathname: '/knowledge', params: { kind: topic.key } })"));

 assert.ok(screen.includes('knowledgePortalUrl(portal, item)'));
});

test('news cards use a full width lead, linked row pictures and the live navigation',()=>{
 const home=read('app/(tabs)/index.tsx');
 assert.match(home,/categoryLeadImage: \{ width: '100%'/);
 assert.ok(home.includes('style={styles.rowThumbnail}'));
 assert.doesNotMatch(home.split('const HOME_NAV_ITEMS = [')[1].split('] as const')[0],/重要新闻|移民美国/);
});
