import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {homepageTopicCards,currentTopicChecks,hasTopicDocument} from './production-topic-policy.mjs';

const source = readFileSync(new URL('../index.html',import.meta.url),'utf8');
const card = (id,href='/'+id) => `<a data-topic='${id}' href='${href}' class='topic-focus-card'><img src='/images/${id}.jpg?width=192&amp;q=80'></a>`;
const current = card('bia')+card('trump')+card('xi','/xijinping');

test('current homepage defines the monitored topics; removed cards and archived URLs are not required',()=>{
  const result = currentTopicChecks(source,source);
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(result.cards,homepageTopicCards(source));
  const fixture=currentTopicChecks(current,current);
  assert.deepEqual(fixture.cards.map(row=>[row.id,row.href]),[['bia','/bia'],['trump','/trump'],['xi','/xijinping']]);
  assert.doesNotMatch(JSON.stringify(fixture.cards),/taiwan-strait|midterm|sea-launch/);
  assert.equal(homepageTopicCards(current)[0].image,'/images/bia.jpg?width=192&q=80');
  // A later editorial removal follows the source instead of an independent hardcoded list.
  assert.deepEqual(currentTopicChecks(card('bia'),card('bia')).cards.map(row=>row.id),['bia']);
});

test('missing, extra, reordered or misdirected active cards and changed covers still alert',()=>{
  for(const live of ['',card('bia')+card('xi','/xijinping'),current+card('midterm-elections'),
    card('trump')+card('bia')+card('xi','/xijinping'),current.replace("href='/bia'","href='/wrong'"),
    current.replace('/images/bia.jpg','/images/wrong.jpg')]) {
    assert.ok(currentTopicChecks(current,live).failures.length,live);
  }
});

test('missing or invalid source config cannot silently disable topic monitoring',()=>{
  for(const html of ['',card('bia')+card('bia'),card('bia','//external.example/'),card('bia').replace(/<img[^>]*>/,'')]) {
    assert.throws(()=>currentTopicChecks(html,current),/配置为空或无效/);
  }
});

test('an HTTP 200 homepage fallback is not accepted as a current topic document',()=>{
  assert.equal(hasTopicDocument('<h1>BIA</h1><link href="https://trrb.net/bia" rel="canonical">','https://trrb.net/bia'),true);
  assert.equal(hasTopicDocument('<h1>BIA</h1><link rel="canonical" href="/bia/">','https://trrb.net/bia'),true);
  assert.equal(hasTopicDocument('<h1>首页</h1><link rel="canonical" href="https://trrb.net/">','https://trrb.net/bia'),false);
  assert.equal(hasTopicDocument('<link rel="canonical" href="/bia">','https://trrb.net/bia'),false);
  assert.equal(hasTopicDocument('<h1>BIA</h1>','https://trrb.net/bia'),false);
});

function runFixture(mode) {
  // Run the real monitor with offline HTTP responses. No production secret,
  // paid collection, database mutation or news publication is used by tests.
  const fixture = `
    import {readFileSync} from 'node:fs';
    import {homepageTopicCards} from ${JSON.stringify(new URL('./production-topic-policy.mjs',import.meta.url).href)};
    const mode=${JSON.stringify(mode)};
    const home=readFileSync(${JSON.stringify(new URL('../index.html',import.meta.url).pathname)},'utf8');
    const cards=homepageTopicCards(home);
    const paths=cards.map(card=>new URL(card.href,'https://trrb.net').pathname);
    const images=cards.map(card=>new URL(card.image,'https://trrb.net').href);
    const calls=[];
    const sha='a'.repeat(40);
    const ids=['china-hot','china-politics'];
    const json=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
    let incidentState;
    globalThis.fetch=async(input,options={})=>{
      const u=new URL(input);calls.push(u.pathname);
      if(u.hostname==='api.github.com' && u.pathname.endsWith('/commits/main')) return json({sha:['drift','repeat-drift','state-write-fail'].includes(mode)?'b'.repeat(40):sha,commit:{committer:{date:new Date(Date.now()-3600000).toISOString()}}});
      if(u.hostname==='api.github.com' && u.pathname.includes('/compare/')) return json({status:'ahead',merge_base_commit:{sha},files:[{filename:'index.html'}]});
      if(u.pathname==='/deploy-version.txt') return new Response(sha);
      if(u.pathname==='/') return new Response(mode==='missing-card'?home.replace(/<a[^>]*class="topic-focus-card[^>]*>[\\s\\S]*?<\\/a>/,''):home);
      if(paths.includes(u.pathname)) return new Response('<h1>Topic</h1><link rel="canonical" href="https://trrb.net'+(mode==='bad-topic'&&u.pathname===paths[0]?'/':u.pathname)+'">');
      if(u.pathname==='/.netlify/functions/public-home-bundle') return json({mode:'homepage',articles:(mode==='news-lag'?[]:ids).map(id=>({id}))});
      if(u.pathname==='/rest/v1/automation_controls')return json([{control_key:'global',enabled:true},{control_key:'china_hot',enabled:true}]);
      if(u.pathname==='/rest/v1/automation_logs'){
        if(options.method==='POST'){
          if(mode==='state-write-fail')return new Response('unavailable',{status:503});
          incidentState=JSON.parse(options.body).details;return new Response(null,{status:201});
        }
        if(u.searchParams.get('pipeline')==='eq.production-sync-alert-state')return json(incidentState?[{details:incidentState}]:[]);
        return json(['rolling-hot','rolling-regular','rolling-hot-collect','rolling-regular-collect'].map(pipeline=>({pipeline,failed:mode==='worker-error'&&pipeline==='rolling-hot'?1:0,details:{errors:['HTTP 401 api.openai.com']},run_at:new Date(Date.now()-(mode==='stale-worker'?40:1)*60000).toISOString()})));
      }
      if(u.pathname==='/rest/v1/articles') return json([{id:u.searchParams.get('category_name')==='eq.中国热门头条'?ids[0]:ids[1],title:'已核新闻',published_at:new Date(Date.now()-3600000).toISOString()}]);
      if(images.includes(u.href)) return new Response('image',{headers:{'Content-Type':mode==='bad-image'?'text/html':'image/webp'}});
      throw new Error('Unexpected request '+u.href);
    };
    await import(${JSON.stringify(new URL('./monitor-production-sync.mjs',import.meta.url).href)});
    if(mode==='repeat-drift'){
      console.log('FIRST_EXIT '+process.exitCode);process.exitCode=0;
      await import(${JSON.stringify(new URL('./monitor-production-sync.mjs?repeat',import.meta.url).href)});
    }
    console.log('REQUESTS '+JSON.stringify(calls));
  `;
  return spawnSync(process.execPath,['--input-type=module','-e',fixture],{
    encoding:'utf8',timeout:15000,env:{...process.env,GITHUB_TOKEN:'offline-fixture',SUPABASE_SERVICE_ROLE_KEY:'offline-fixture'}
  });
}

test('real monitor checks current topics, deployment and published news without requesting retired-topic fixtures',()=>{
  const result=runFixture('healthy');
  assert.equal(result.status,0,result.stdout+result.stderr);
  assert.match(result.stdout,/GitHub=aaaaaaaaaaaa; Netlify=aaaaaaaaaaaa/);
  assert.match(result.stdout,/中国热门头条: 最新检查 china-hot/);
  assert.match(result.stdout,/中国政治: 最新检查 china-politics/);
  assert.doesNotMatch(result.stdout+result.stderr,/Unexpected request/);
});

test('real monitor keeps deployment, news, active-topic and image failures actionable',()=>{
  for(const [mode,message] of [['drift',/Netlify版本号不一致/],['news-lag',/仍未进入首页接口/],
    ['missing-card',/首页专题与当前配置不一致/],['bad-topic',/当前专题正文或canonical不匹配/],['bad-image',/当前专题封面不可访问/]]) {
    const result=runFixture(mode);
    assert.equal(result.status,1,mode+'\n'+result.stdout+result.stderr);
    assert.match(result.stderr,message);
    assert.match(result.stdout,/GitHub=/,mode+': deployment check must still run');
    assert.match(result.stdout,/中国热门头条: 最新检查/,mode+': news check must still run');
  }
});

test('real monitor deduplicates persistent failures and does not suppress new worker failures',()=>{
 const repeat=runFixture('repeat-drift');assert.equal(repeat.status,0,repeat.stdout+repeat.stderr);
 assert.match(repeat.stdout,/FIRST_EXIT 1/);assert.match(repeat.stdout,/持续故障已合并/);
 for(const mode of ['worker-error','stale-worker','state-write-fail']){
  const result=runFixture(mode);assert.equal(result.status,1,result.stdout+result.stderr);
 }
});
