import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SEO_LOCALES } from './build-asylumjudge-seo.mjs';
import { registry, testRecordPath } from './asylumjudge-permalinks.mjs';

const notice = {
  'zh-Hans':['测试记录','此地址曾用于系统测试，没有对应的移民法官或庭审。','查找移民法官'],
  'zh-Hant':['測試記錄','此網址曾用於系統測試，沒有對應的移民法官或庭審。','查找移民法官'],
  en:['Test record','This address was used for testing. No immigration judge or hearing is associated with it.','Find an immigration judge'],
  es:['Registro de prueba','Esta dirección se usó para pruebas. No corresponde a ningún juez de inmigración ni a una audiencia.','Buscar juez de inmigración'],
  fr:['Fiche de test','Cette adresse a servi à des tests. Elle ne correspond à aucun juge ni à aucune audience.','Rechercher un juge'],
  'pt-BR':['Registro de teste','Este endereço foi usado para testes. Não corresponde a um juiz de imigração ou a uma audiência.','Pesquisar juízes de imigração'],
  hi:['परीक्षण रिकॉर्ड','इस पते का उपयोग परीक्षण के लिए किया गया था। इससे कोई आव्रजन न्यायाधीश या सुनवाई जुड़ी नहीं है।','आव्रजन न्यायाधीश खोजें'],
  ru:['Тестовая запись','Эта страница использовалась для тестирования и не связана с судьёй или слушанием.','Найти иммиграционного судью'],
  ar:['سجل تجريبي','استُخدم هذا العنوان للاختبار ولا يرتبط بقاضي هجرة أو جلسة استماع.','البحث عن قاضي هجرة'],
  tr:['Test kaydı','Bu adres test amacıyla kullanıldı. Bir göçmenlik hâkimine veya duruşmaya ait değildir.','Göçmenlik hâkimi ara']
};
async function writeTestNotice(output,{code,path}) {
  const [title,body,link]=notice[code];
  const home=path?'/'+path+'/':'/';
  const dir=join(output,path,testRecordPath);
  await mkdir(dir,{recursive:true});
  const html='<!doctype html><html lang="'+code+'"'+(code==='ar'?' dir="rtl"':'')+'><head>'+
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta name="robots" content="noindex,follow"><title>'+title+' | AsylumJudge</title>'+
    '<style>body{margin:12vh auto;padding:0 6%;max-width:42rem;color:#143249;font:18px/1.6 system-ui}a{color:#075893}</style></head>'+
    '<body><main><b>AsylumJudge</b><h1>'+title+'</h1><p>'+body+'</p><a href="'+home+'">'+link+'</a></main></body></html>';
  await writeFile(join(dir,'index.html'),html);
}

// Never filter an entity because its locale, sample size or biography differs.
// The public entities are fully prerendered. Private, parameterized and
// untranslated utility pages keep their independent indexing policy.
export async function applyAsylumJudgeIndexScope(output) {
  const coverage = {};
  for (const shard of ['judges','courts','nationalities']) {
    const xml = await readFile(join(output, 'sitemap-' + shard + '.xml'), 'utf8');
    const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname));
    const roots = [...urls].filter(u => u.startsWith('/' + shard + '/'));
    if ([...urls].some(u=>u.endsWith('/'+testRecordPath+'/'))) throw Error('OIT test page submitted');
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
  await Promise.all(SEO_LOCALES.map(locale=>writeTestNotice(output,locale)));
  const report = {coverage, dropped_locale_pages:0, template_judge_pages:0, sitemap_urls_removed:0, reserved_test_notices:SEO_LOCALES.length};
  await writeFile(join(output,'asylumjudge-index-scope.json'),JSON.stringify(report,null,2)+'\n');
  console.log('AsylumJudge index coverage', JSON.stringify(coverage));
  return report;
}
