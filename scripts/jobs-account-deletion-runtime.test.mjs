import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../jobs/delete-account.js',import.meta.url),'utf8');
const tick = () => new Promise(resolve=>setImmediate(resolve));
async function page({session=null,response={ok:true,deleted:true},ok=true,confirm=true}={}) {
  const nodes = new Map(['guest','delete-form','confirmation','delete','account','status'].map(id=>[id,{hidden:false,disabled:false,value:'',textContent:'',events:{},setAttribute(){},addEventListener(name,fn){this.events[name]=fn;}}]));
  let calls=0,signouts=0;
  const context={document:{documentElement:{},querySelectorAll:()=>[],getElementById:id=>nodes.get(id)},location:{search:'?lang=en&source=ios'},localStorage:{getItem:()=>null},URLSearchParams,AbortSignal,confirm:()=>confirm,supabaseClient:{auth:{getSession:async()=>({data:{session}}),signOut:async()=>{signouts++;}}},fetch:async(url,options)=>{calls++;assert.equal(url,'/.netlify/functions/delete-account');assert.equal(options.headers.Authorization,'Bearer test-session-token');assert.deepEqual(JSON.parse(options.body),{confirm:'DELETE',source:'ios'});return {ok,json:async()=>response};}};
  vm.runInNewContext(source,context); await tick();
  const submit=async()=>{await nodes.get('delete-form').events.submit({preventDefault(){}});await tick();};
  const type=value=>{nodes.get('confirmation').value=value;nodes.get('confirmation').events.input();};
  return {nodes,submit,type,calls:()=>calls,signouts:()=>signouts};
}
const session={access_token:'test-session-token',user:{email:'qa@example.com'}};

test('guest cannot submit deletion or see an account identity',async()=>{
  const p=await page();p.type('DELETE');await p.submit();assert.equal(p.calls(),0);assert.equal(p.nodes.get('delete').disabled,true);assert.equal(p.nodes.get('account').textContent,'');assert.equal(p.nodes.get('guest').hidden,false);
});
test('exact confirmation and the final confirmation dialog are both required',async()=>{
  const p=await page({session});p.type('delete');await p.submit();assert.equal(p.calls(),0);
  const cancelled=await page({session,confirm:false});cancelled.type('DELETE');await cancelled.submit();assert.equal(cancelled.calls(),0);
});
test('an HTTP success without deletion completion never signs out or claims success',async()=>{
  const p=await page({session,response:{ok:true,deleted:false}});p.type('DELETE');await p.submit();assert.equal(p.signouts(),0);assert.match(p.nodes.get('status').textContent,/could not be confirmed/);assert.equal(p.nodes.get('delete-form').hidden,false);
});
test('failed deletion remains retryable and keeps the session',async()=>{
  const p=await page({session,ok:false,response:{error:'Database dependency'}});p.type('DELETE');await p.submit();assert.equal(p.signouts(),0);assert.equal(p.nodes.get('delete').disabled,false);assert.match(p.nodes.get('status').textContent,/could not be confirmed/);
});
test('verified deletion clears the form and signs out only once',async()=>{
  const p=await page({session});p.type('DELETE');await p.submit();await p.submit();assert.equal(p.calls(),1);assert.equal(p.signouts(),1);assert.equal(p.nodes.get('delete-form').hidden,true);assert.match(p.nodes.get('status').textContent,/has been deleted/);
});
