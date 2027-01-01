import assert from "node:assert/strict";
import fs from "node:fs";

const home = fs.readFileSync(new URL("../articles-home.js", import.meta.url), "utf8");
const refresh = fs.readFileSync(new URL("../homepage-refresh-guard.js", import.meta.url), "utf8");
const startup = fs.readFileSync(new URL("../homepage-startup-stability.js", import.meta.url), "utf8");
const optimizer = fs.readFileSync(new URL("./optimize-homepage-performance.mjs", import.meta.url), "utf8");

assert.match(home, /"中国热门头条": "\/hot-headlines"/);
assert.match(home, /category === "热门头条" \? "中国热门头条" : category/);
assert.match(home, /function renderChinaHotSection\(articles\)/);
assert.match(home, /window\.TRRB_renderChinaHotSection = renderChinaHotSection/);
assert.match(home, /const sections = \[renderChinaHotSection\(articles\)/);
assert.match(refresh, /hot\.querySelector\("\.section-lead"\)/);
assert.match(refresh, /function repairChinaHotSection\(articles\)/);
assert.match(refresh, /forceRender \|\| signature !== lastRenderSignature/);
assert.match(startup, /root\?\.querySelector\("#hot"\)/);
assert.match(optimizer, /\['articles-home\.js', '20270101-illustrated'\]/);
assert.match(optimizer, /\['homepage-refresh-guard\.js', '20261006-home-payload'\]/);
assert.match(optimizer, /\['homepage-startup-stability\.js', '20260822-hotfix-1'\]/);

console.log("homepage China hot-headlines ownership contract passed");

assert.match(optimizer, /articles-home-live-fix\.js', '20270101-nav'/);
assert.doesNotMatch(home, /const categories = \[[^\]]*"重要新闻"/);
assert.doesNotMatch(fs.readFileSync(new URL("../articles-home-live-fix.js",import.meta.url),"utf8"), /removeImportantNewsNavigation/);
