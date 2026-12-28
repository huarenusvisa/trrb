import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SEO_LOCALES } from './build-asylumjudge-seo.mjs';
import { registry } from './asylumjudge-permalinks.mjs';

// Never filter an entity because its locale, sample size or biography differs.
// The public entities are fully prerendered. Private, parameterized and
// untranslated utility pages keep their independent indexing policy.
export async function applyAsylumJudgeIndexScope(output) {
  const coverage = {};
  for (const shard of ['judges','courts','nationalities']) {
    const xml = await readFile(join(output, 'sitemap-' + shard + '.xml'), 'utf8');
    const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname));
    const roots = [...urls].filter(u => u.startsWith('/' + shard + '/'));
    if (!roots.length || (shard === 'judges' && roots.length < Object.keys(registry).length))
      throw new Error('Incomplete entity map: ' + shard);
    coverage[shard] = {};
    for (const {path,code} of SEO_LOCALES) {
      for (const u of roots) {
        if (!urls.has((path ? '/' + path : '') + u)) throw new Error('Missing alternate ' + code + ' ' + u);
      }
      coverage[shard][code] = roots.length;
    }
    if (urls.size !== roots.length * 10) throw new Error('Orphan language URLs in ' + shard);
  }
  const report = {coverage, dropped_locale_pages:0, template_judge_pages:0, sitemap_urls_removed:0};
  await writeFile(join(output,'asylumjudge-index-scope.json'),JSON.stringify(report,null,2)+'\n');
  console.log('AsylumJudge index coverage', JSON.stringify(coverage));
  return report;
}
