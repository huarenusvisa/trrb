import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = import.meta.dirname;
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  HUMAN_CATEGORY_OVERRIDE_SELECT,
  hasHumanChinaHotOverride,
  isChinaHotEligibleRow
} = require("../netlify/functions/_shared/china-hot-headlines");

test("matching human China Hot override bypasses the automatic headline heuristic", () => {
  const row = {
    title: "Court applicants seek permission to appeal",
    summary: "A local court case update.",
    category_name: "中国热门头条",
    human_category_override: "中国热门头条"
  };
  assert.equal(hasHumanChinaHotOverride(row), true);
  assert.equal(isChinaHotEligibleRow(row), true);
});

test("legacy Hot Headlines alias is accepted only when stored category agrees", () => {
  assert.equal(hasHumanChinaHotOverride({
    title: "Court update",
    category_name: "热门头条",
    human_category_override: "中国热门头条"
  }), true);
  assert.equal(hasHumanChinaHotOverride({
    title: "Court update",
    category_name: "中国热门头条",
    human_category_override: "美国时政"
  }), false);
});

test("automatic rows still use the existing China headline heuristic", () => {
  assert.equal(isChinaHotEligibleRow({ title: "北京发布新规", category_name: "中国热门头条" }), true);
  assert.equal(isChinaHotEligibleRow({ title: "Paris council approves budget", category_name: "中国热门头条" }), false);
});

test("metadata object and JSON string are supported without broad public exposure", () => {
  assert.equal(hasHumanChinaHotOverride({
    title: "Court update",
    category_name: "中国热门头条",
    metadata: { human_category_override: "中国热门头条", private_note: "hidden" }
  }), true);
  assert.equal(hasHumanChinaHotOverride({
    title: "Court update",
    category_name: "中国热门头条",
    metadata: JSON.stringify({ human_category_override: "热门头条" })
  }), true);
});

test("public handlers select only the override key and strip it from responses", () => {
  assert.equal(HUMAN_CATEGORY_OVERRIDE_SELECT, "human_category_override:metadata->>human_category_override");
  for (const file of ["public-articles.js", "public-category-page.js"]) {
    const source = fs.readFileSync(path.join(__dirname, "..", "netlify", "functions", file), "utf8");
    assert.match(source, /HUMAN_CATEGORY_OVERRIDE_SELECT/);
    assert.match(source, /human_category_override: _override/);
    assert.match(source, /metadata: _metadata/);
    assert.doesNotMatch(source, /select:[^\n]*metadata(?:,|"|$)/);
  }
});

test("non-China-Hot public article queries do not request the override field", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "netlify", "functions", "public-articles.js"), "utf8");
  assert.match(source, /isChinaHotCategory\(category\) \? `,\$\{HUMAN_CATEGORY_OVERRIDE_SELECT\},\$\{REVIEW_SELECT\}` : ""/);
});
