import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const source = name => JSON.parse(readFileSync(new URL('../data/asylumjudge-' + name + '.json', import.meta.url), 'utf8'));
// Each entry is [permanent public suffix, ...historical suffixes]. Never rotate
// the first entry on a data refresh. The UUID remains the live API record key.
// Reserve the OIT test address for a notice. It must not appear in the
// public judge registry or be reassigned to a new judge.
const permanent = source('permalinks');
export const testRecordName = 'Test IJ for OIT YYY';
const testKey = 'test-ij-for-oit-yyy';
if (permanent[testKey]?.join(',') !== '533156615120') throw Error('Review reserved OIT test address');
export const testRecordPath = 'judges/' + testKey + '--' + permanent[testKey][0];
export const registry = Object.fromEntries(Object.entries(permanent).filter(([k])=>k!==testKey));
export const historic = source('legacy-history');
export const queryAliases = source('query-aliases');
export const keyOf = value => {
  // ERS was relabeled by EOIR. Keep the original public address.
  if(value==='Stransky, Eric')return 'brian-stransky';
  const [last, ...given] = String(value || '').trim().split(',');
  return (given.join(' ').trim() + ' ' + last.trim()).normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
};
export const prefix = id => String(id || '').replace(/-/g, '').slice(0,12).toLowerCase();
export function stableSuffix(key) {
  return Object.hasOwn(permanent, key) ? permanent[key][0]
    : createHash('sha256').update('asylumjudge-profile-v1/' + key).digest('hex').slice(0,12);
}
export function judgeRoutes(judges) {
  const byId = new Map(), paths = Object.create(null), used = new Set(permanent[testKey]);
  for (const { judge_name, id } of judges) {
    const key = keyOf(judge_name);
    if (!key || !id || byId.has(id) || Object.hasOwn(paths, key))
      throw new Error('Missing or ambiguous judge identity: ' + key);
    const suffix = stableSuffix(key);
    if (!/^[0-9a-f]{12}$/.test(suffix) || used.has(suffix))
      throw new Error('Unsafe or duplicate judge permalink: ' + key);
    used.add(suffix);
    byId.set(id,suffix);
    paths[key] = 'judges/' + key + '--' + suffix;
  }
  const lost = Object.keys(registry).filter(key => !paths[key]);
  if (lost.length) throw new Error('Unmapped existing profiles, preserve routes before publishing: ' + lost.join(', '));
  return { paths, shortId(id) {
    if (!byId.has(id)) throw new Error('No judge route for database row');
    return byId.get(id);
  }};
}

// A language placeholder keeps the requested prefix. Simplified Chinese is at root.
export function legacyRules(paths, judges) {
  const rules = new Map(), ids = new Map();
  const add = (from, to) => {
    if (!to || from === to || rules.has(to) || (rules.has(from) && rules.get(from) !== to))
      throw new Error('Ambiguous or looping redirect: ' + from);
    rules.set(from,to);
  };
  const remember = (suffix, target) => {
    if (ids.has(suffix) && ids.get(suffix) !== target) ids.set(suffix, null);
    else ids.set(suffix,target);
  };
  add('judges/' + testKey + '--', testRecordPath);
  for (const [key,target] of Object.entries(paths)) {
    const history = registry[key] || historic[key] || [];
    add('judges/' + key + '--', target);
    for (const suffix of history) {
      const old = 'judges/' + key + '--' + suffix;
      if (old !== target) add(old,target);
      remember(suffix,target);
    }
  }
  for (const judge of judges) {
    const key = keyOf(judge.judge_name), suffix = prefix(judge.id);
    const old = 'judges/' + key + '--' + suffix;
    if (old !== paths[key]) add(old,paths[key]);
    remember(suffix,paths[key]);
  }
  for (const id of queryAliases) {
    const target = ids.get(prefix(id));
    if (target) add('judge id=' + id, target);
  }
  const lines = [];
  for (const [from,to] of rules) {
    if (rules.has(to)) throw new Error('Redirect chain: ' + from);
    if (from.startsWith('judge id=')) {
      lines.push('/immigration-judge-approval-rate/detail.html ' + from.slice(6) + ' /' + to + '/ 301!');
    }
    for (const base of ['/', '/:lang/']) {
      lines.push(base + from + (from.includes(' ')?'':'/') + ' ' + base + to + '/ 301!');
    }
  }
  return lines;
}
