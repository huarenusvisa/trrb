# 文章数字格式修复与写入验收（2026-12-08）

## 授权与范围

用户要求修复截图中同类中文数词问题，并明确扩大到同类现有稿件。这里采用阿拉伯数字（564、21,078、9,590），不使用 I/V/X。仅规范文章数字写法，不重新采集、调用模型、发布测试新闻或改变定时任务。

首轮粗筛在未隐藏、未归档的 published/draft 记录中命中252条；它是候选数量，不是确认错误或实际更新数量。统计、日期、金额、时长等可明确转换的表达经过同一受保护扫描器；原文引语、书名、专名、法规条号、URL、代码、模糊数量和共享单位的省略区间保持原意。

扩大筛选后，对23,507条未隐藏、未归档记录形成5,544条候选并完成分批预览。最终确认3,789条适合本次格式维护（3,501篇公开稿、288篇草稿），涉及5,689个字段；另8条已置为private的published记录保持原状。该数是发布前审计集合，实际完成数以逐批返回和正式页验收为准。

三组独立审阅逐处核对数值及保护语境。发现并撤销238处不适宜转换，例如“高三年级”“车厢四周”“周六周日”“四十日战争”和“二百周年纪念公园”；修订只从旧差异集合中排除命中，没有增加未经审阅的变化。已核涉及数字的8,176个原字段全部符合既有逗号格式，因此本次统一入口不会额外修改这些字段的标点。

## 实现与验证

- 两个迁移分别提供纯函数与既有文章写入触发器接入。迁移本身不修改文章。
- title、summary、content、seo_title、seo_description 共用同一规则。
- 完整写入规则使用新的受保护数字扫描器，避免旧日期处理先改变引语和“五月花号”等专名。
- 新稿和草稿发布仍须满足800纯汉字。统计数词转换造成不足800时，新稿仍会被拒绝。
- 现有稿纯格式维护依赖五个字段的精确等价证明和整行比较；其余事实、来源、分类、首发时间、ID、封面、作者、审核标志必须不变。
- 原来已经匹配正文的审核内容 hash 可延续到等价输出；不创建或修补任何审核授权。
- 显式维护标记只有在每个保护条件同时成立时有效，末位触发器再次校验；草稿始终保持草稿。

离线数据库使用锁定的 @electric-sql/pglite 0.6.2。测试在全新内存数据库中安装真实生产触发器定义和合成 fixture，不接触真实用户或发布测试稿。数字单元、幂等、完整写入回归加入既有 SEO 完整性 CI，不新建工作流。

本地最终回归：55组精确数字/保护场景、55组幂等、40项完整写入集成、11项既有写作和审核回归全部通过。

```bash
npm ci --prefix scripts/test-runtime --ignore-scripts --no-audit --no-fund
TRRB_PGLITE_MODULE="$PWD/scripts/test-runtime/node_modules/@electric-sql/pglite/dist/index.js" node scripts/editorial-stat-number.test.mjs
TRRB_PGLITE_MODULE="$PWD/scripts/test-runtime/node_modules/@electric-sql/pglite/dist/index.js" node --test scripts/article-number-write-gate.integration.test.mjs
node --test scripts/news-writing-standard.integration.test.mjs scripts/publisher-review-policy.test.mjs
```

## 存量执行与验收

先安装纯函数并只读计算每条记录的实际变化，检查原文、转换文本与保护内容。接入迁移通过相关回归后，分批按已审计 ID、updated_at 和 publication_revision 执行乐观并发更新：

```sql
begin;
set local trrb.editorial_number_backfill = '20261208';
-- 只对本轮已审计且版本仍匹配的记录执行；禁止无条件全表UPDATE。
-- update public.articles set content=content where id=... and updated_at=...;
commit;
```

使用 content=content 让原写入触发器获取正确的转换前 hash，再统一处理五个字段。每批保存实际返回 ID、旧新版本与首发时间核验结果；数据库已有 article_versions 保留历史快照。已更新稿按实际公开URL检查正文、标题与分享字段，不把候选、CI成功或部署成功当作正文已修复。

## 发布与回退

修改未命中 operations-control-plane 的付费采编 push 路径。合并只复用既有生产部署流程；不手动重复触发采集或部署。

代码可回退本修复提交。数据库写入集成的原函数快照在 `supabase/rollback/editorial_stat_numbers_20261208.sql`，回退前须核对这四个函数是否有后续变更。该脚本不改变文章。文章回退应按本轮实际ID和版本，从 article_versions 选取转换前快照；先确认现版本仍为本次维护输出，避免覆盖后续编辑。不回退整个数据库、不重写首次发布时间。

