import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('jobs/messages.js','utf8');
const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function harness(){
 const elements=new Map(), docEvents={}, winEvents={}, intervals=[];
 const element=id=>{if(!elements.has(id)){const classes=new Set();elements.set(id,{id,value:'',textContent:'',innerHTML:'',disabled:false,scrollTop:0,scrollHeight:100,clientHeight:100,events:{},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x),contains:x=>classes.has(x)},addEventListener(type,fn){this.events[type]=fn;},querySelector:selector=>selector.includes('button')?element('submit'):null,querySelectorAll:()=>[]});}return elements.get(id);};
 const c=id=>({id,listing_id:'listing',employer_user_id:'employer',seeker_user_id:'seeker',status:'open',preview:'hello',has_unread:false});
 const state={rows:[c('a'),c('b')],messages:{a:[{id:'1',body:'thread A',sender_user_id:'employer'}],b:[{id:'2',body:'thread B',sender_user_id:'employer'}]},insertCalls:0,insertResult:null,threadGate:null,removed:0,sent:new Map(),commitThenError:false};
 const client={rpc:async()=>({data:state.rows}),from(table){const query={table,op:'select',filters:{}};const chain={select(){return chain;},in(){return chain;},order(){return chain;},limit(){return chain;},maybeSingle(){return chain;},eq(k,v){query.filters[k]=v;return chain;},neq(){return chain;},is(){return chain;},update(){query.op='update';return chain;},insert(row){query.op='insert';query.row=row;return chain;},then(resolve,reject){let result={data:[]};if(table==='job_messages'&&query.op==='select'){result=query.filters.id?{data:state.sent.get(query.filters.id)||null}:state.threadGate?.id===query.filters.conversation_id?state.threadGate.promise:{data:state.messages[query.filters.conversation_id]||[]};}if(table==='job_messages'&&query.op==='insert'){state.insertCalls++;if(state.sent.has(query.row.id)){result={error:{code:'23505',message:'duplicate'}};}else if(state.commitThenError){state.sent.set(query.row.id,query.row);state.commitThenError=false;result={error:{message:'response lost'}};}else{result=state.insertResult||{data:[]};}}return Promise.resolve(result).then(resolve,reject);}};return chain;},channel(){const channel={on(){return channel;},subscribe(){return channel;}};return channel;},removeChannel:async()=>{state.removed++;},auth:{getSession:async()=>({data:{session:{user:{id:'seeker'}}}}),signOut:async()=>({}),onAuthStateChange(){}}};
 const context={document:{hidden:false,getElementById:element,addEventListener:(e,f)=>docEvents[e]=f},window:{addEventListener:(e,f)=>winEvents[e]=f},supabaseClient:client,URLSearchParams,location:{search:'?conversation=a'},Date,console,crypto:{randomUUID:()=> 'message-'+Math.random()},setTimeout:f=>{return f;},clearTimeout(){},setInterval:f=>{intervals.push(f);return f;},clearInterval(){}};
 vm.runInNewContext(source,context);
 return {state,element,intervals,start:()=>docEvents.DOMContentLoaded(),select:id=>element('conversation-list').events.click({target:{closest:()=>({dataset:{conversation:id}})}})};
}
test('late results from an old thread cannot overwrite the selected conversation',async()=>{
 const h=harness();await h.start();const gate=deferred();h.state.threadGate={id:'a',...gate};
 h.select('a');await flush();h.select('b');await flush();assert.match(h.element('message-list').innerHTML,/thread B/);
 gate.resolve({data:h.state.messages.a});await flush();assert.match(h.element('message-list').innerHTML,/thread B/);
});
test('double submit sends once and a failure preserves the draft',async()=>{
 const h=harness();await h.start();const gate=deferred();h.state.insertResult=gate.promise;h.element('message-body').value='您好 hello';
 const submit=()=>h.element('send-form').events.submit({preventDefault(){}});
 const first=submit();await flush();await submit();assert.equal(h.state.insertCalls,1);assert.equal(h.element('submit').disabled,true);
 gate.resolve({error:{message:'offline'}});await first;assert.equal(h.element('message-body').value,'您好 hello');assert.match(h.element('send-status').textContent,/发送失败/);assert.equal(h.element('submit').disabled,false);
});
test('sign out clears the private thread and removes the subscription',async()=>{
 const h=harness();await h.start();await h.element('logout').events.click();assert.equal(h.element('conversation-list').innerHTML,'');assert.equal(h.element('message-body').value,'');assert.doesNotMatch(h.element('message-list').textContent,/thread A/);assert.ok(h.element('inbox').classList.contains('hidden'));assert.equal(h.state.removed,1);
});
test('polling recovers a changed conversation status and disables composing',async()=>{
 const h=harness();await h.start();h.state.rows[0].status='closed';await h.intervals[0]();await flush();assert.ok(h.element('send-form').classList.contains('hidden'));
});

test('retry after a committed send loses its response does not duplicate the message',async()=>{
 const h=harness();await h.start();h.state.commitThenError=true;h.element('message-body').value='网络重试 hello';
 const submit=()=>h.element('send-form').events.submit({preventDefault(){}});
 await submit();assert.match(h.element('send-status').textContent,/发送失败/);assert.equal(h.state.sent.size,1);
 await submit();assert.equal(h.state.sent.size,1);assert.equal(h.element('message-body').value,'');assert.match(h.element('send-status').textContent,/已发送/);
});

test('English filter labels translate while the Chinese selection remains intact',()=>{
 const shared=fs.readFileSync('huarengongzuo/i18n.js','utf8');
 const prefix=shared.slice(0,shared.indexOf("  const style = document.createElement('style');"));
 function translator(lang){const box={URLSearchParams,location:{search:'?lang='+lang},localStorage:{getItem:()=>null,setItem(){}},navigator:{languages:[]}};vm.runInNewContext(prefix+'globalThis.t=translate;})();',box);return box.t;}
 assert.equal(translator('en')('家政/护理'),'Household / Caregiving');
 assert.equal(translator('en')('餐饮'),'Restaurant / Food Service');
 assert.equal(translator('en')('加载更早消息'),'Older messages');
 assert.equal(translator('zh-Hans')('家政/护理'),'家政/护理');
 assert.match(source,/<div data-i18n-skip class="bubble/);
});
