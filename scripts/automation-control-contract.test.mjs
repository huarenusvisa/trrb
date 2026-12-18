import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const adminHtml = read('admin/index.html');
assert.match(adminHtml, /id="automation-notification-panel"/);
assert.match(adminHtml, /id="automation-notification-list"/);

const control = read('netlify/functions/automation-control.js');
const controlUi = read('admin/automation-control.js');
const seoWorkflow = read('.github/workflows/seo-search-engine-ops.yml');
assert.match(control, /CONTROL_PLANE_WORKFLOW = 'operations-control-plane\.yml'/);
assert.match(control, /seo_suite[\s\S]*seo_indexnow[\s\S]*seo_search_engine[\s\S]*monitor/);
assert.match(control, /controlKeyFilter\(targetKeys\)/);
assert.match(controlUi, /搜索收录与404统一巡检/);
assert.match(controlUi, /唐人日报后台夜间安全维护/);
assert.doesNotMatch(controlUi, /旧站404手动盘点/);
assert.match(controlUi, /立即同步一次/);
assert.doesNotMatch(controlUi, /下载404报告（TXT）/);
assert.doesNotMatch(controlUi, /download_legacy_404_report/);
assert.doesNotMatch(control, /downloadLegacy404Report/);
assert.match(controlUi, /automation-advanced/);
assert.match(controlUi, /开启自动任务/);
assert.match(controlUi, /无需每天操作/);
assert.doesNotMatch(seoWorkflow, /^  schedule:/m);
assert.match(seoWorkflow, /INDEXNOW_FULL_SYNC: 'false'/);
assert.match(control, /not\.in\.\(global,seo_metadata,legacy_recovery,legacy_404,ice,trump_x\)/);
assert.match(control, /in\.\(seo_metadata,legacy_recovery,legacy_404,ice,trump_x\)/);
assert.match(control, /CONTROL_PLANE_KEYS\.has\(key\).*CONTROL_PLANE_WORKFLOW/s);
assert.match(control, /ice-auto-publish\.yml/);
assert.match(control, /ice-emergency-watchdog\.yml/);
assert.match(control, /title: `\$\{existing\.display_name\}已打开`/);
assert.match(control, /title: fullyStopped \? `\$\{existing\.display_name\}已停止`/);
assert.match(control, /STOP_POLL_ATTEMPTS = 8/);
assert.match(control, /closeGlobalIfNoEnabledChildren/);
assert.match(control, /enabled: 'eq\.true'/);

const legacyRecovery = read('.github/workflows/legacy-search-recovery.yml');
assert.doesNotMatch(legacyRecovery, /confirm_apply/);

const iceMaintenance = read('.github/workflows/ice-night-maintenance.yml');
assert.doesNotMatch(iceMaintenance, /reclassify-immigration-articles\.mjs/);

const manualReclassification = read('.github/workflows/article-category-reclassification-manual.yml');
assert.match(manualReclassification, /^  workflow_dispatch:/m);
assert.doesNotMatch(manualReclassification, /^  schedule:/m);
assert.match(manualReclassification, /inputs\.mode == 'apply'/);
assert.match(manualReclassification, /inputs\.confirmation/);

const iceEntries = [
  '.github/workflows/ice-auto-publish.yml',
  '.github/workflows/ice-collector-continuous.yml',
  '.github/workflows/ice-publisher-continuous.yml',
  '.github/workflows/ice-watchdog.yml',
  '.github/workflows/ice-emergency-watchdog.yml',
  '.github/workflows/ice-rescue-direct.yml',
  '.github/workflows/ice-forced-clock.yml'
];
for (const path of iceEntries) {
  const workflow = read(path);
  assert.match(workflow, /automation-gate:/, `${path} must have hard gate`);
  assert.match(workflow, /outputs\.global == 'true'.*outputs\.ice == 'true'/s, `${path} must require global + ice`);
}

const emergency = read('.github/workflows/ice-emergency-watchdog.yml');
assert.match(emergency, /operations-control-plane\.yml\/dispatches/);
assert.doesNotMatch(emergency, /ice-unified-pipeline\.yml\/dispatches/);

const plane = read('.github/workflows/operations-control-plane.yml');
assert.match(plane, /发送机器人站内错误通知/);
assert.match(plane, /node scripts\/automation-notify\.mjs/);

console.log('Automation control contract passed: grouped controls, deduplicated SEO dispatch, UI notifications, hard gates, manual-task isolation and ICE emergency routing are enforced.');

// Exercise cancellation isolation, including runs queued before module jobs exist.
const { runInNewContext } = await import('node:vm');
const sandbox = { require: () => ({}), exports: {}, process: { env: {} } };
runInNewContext(`${control}\nglobalThis.cancelPolicy = canCancelRun;`, sandbox);
const queuedChina = { status: 'queued', event: 'workflow_dispatch', display_title: 'TRRB Operations [china-hot]' };
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'jobs', queuedChina), false);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'china_hot', queuedChina), false);
assert.equal(sandbox.cancelPolicy('rolling-news.yml', 'china_hot', queuedChina), true);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'jobs', { ...queuedChina, display_title: 'TRRB Operations [jobs]' }), true);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'jobs', { ...queuedChina, display_title: 'TRRB Operations [all]' }), false);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'jobs', { ...queuedChina, event: 'schedule' }), false);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'jobs', { ...queuedChina, display_title: 'TRRB Operations Control Plane' }), false);
assert.equal(sandbox.cancelPolicy('operations-control-plane.yml', 'global', queuedChina), true);
assert.equal(sandbox.cancelPolicy('jobs-daily-ingest.yml', 'jobs', queuedChina), true);
assert.match(plane, /^run-name: TRRB Operations \[/m);
console.log('Module stop isolation passed: jobs cannot cancel China, shared or legacy runs.');

const calls = [];
const controlSandbox = {exports:{},process:{env:{}},console:{error(){}},require:()=>({
  authenticateStaff:async()=>({user:{id:'editor'}}),safeText:v=>String(v),
  rest:async(table,options)=>{calls.push({table,...options});return table==='automation_controls' ? [{control_key:'ice',display_name:'ICE采集与发布',enabled:false}] : [];}
})};
runInNewContext(control,controlSandbox);
const missingCategory=await controlSandbox.exports.handler({httpMethod:'PATCH',body:JSON.stringify({control_key:'ice',enabled:true})});
assert.equal(missingCategory.statusCode,500);
assert.equal(calls.find(c=>c.table==='categories').query.slug,'eq.iceandpolice');
assert.equal(calls.some(c=>c.table==='automation_controls' && c.method==='PATCH'),false);
console.log('Missing category cannot leave a control falsely enabled.');
