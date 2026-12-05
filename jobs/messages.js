(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
  const client = globalThis.supabaseClient;
  let user=null, conversations=[], selected=null, channel=null;
  let listingById=new Map(), profileById=new Map();
  let sessionGeneration=0, inboxGeneration=0, threadGeneration=0, messageLimit=100, sending=false;
  let refreshTimer=null, pollTimer=null, pendingMessage=null;
  const sendButton=()=> $('send-form').querySelector('button[type="submit"]');
  const otherUserId=c=>c.employer_user_id===user.id?c.seeker_user_id:c.employer_user_id;
  const active=(generation,id)=>generation===sessionGeneration && user?.id===id;

  function clearThread() {
    selected=null; threadGeneration++; messageLimit=100; pendingMessage=null;
    $('thread-title').textContent='选择一条对话'; $('thread-party').textContent='';
    $('message-list').textContent='从左侧选择对话。'; $('message-body').value='';
    $('send-status').textContent=''; $('send-form').classList.add('hidden');
    $('close-conversation').classList.add('hidden'); $('load-older').classList.add('hidden');
  }
  function queueRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{ if(user && !document.hidden) loadConversations().catch(showInboxError); },150);
  }
  function showInboxError(error) { $('inbox-status').textContent=`连接中断，正在重试：${error.message || '请检查网络'}`; }
  async function signedIn(nextUser) {
    const id=nextUser?.id || null;
    if(id===user?.id) return;
    sessionGeneration++; inboxGeneration++; clearTimeout(refreshTimer); clearInterval(pollTimer);
    const oldChannel=channel; channel=null;
    user=nextUser || null; conversations=[]; listingById.clear(); profileById.clear(); clearThread();
    $('conversation-list').innerHTML=''; $('inbox-status').textContent='';
    $('auth-card').classList.toggle('hidden',!!user); $('inbox').classList.toggle('hidden',!user); $('logout').classList.toggle('hidden',!user);
    const generation=sessionGeneration, account=user?.id;
    if(oldChannel) await client.removeChannel(oldChannel);
    if(!user || !active(generation,account)) return;
    channel=client.channel(`job-inbox-${account}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'job_messages'},queueRefresh).subscribe(status=>{
      if(active(generation,account) && ['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)) $('inbox-status').textContent='实时连接中断，使用定时刷新恢复消息。';
    });
    pollTimer=setInterval(()=>{if(user && !document.hidden) loadConversations().catch(showInboxError);},15000);
    await loadConversations();
  }
  async function login() {
    $('login').disabled=true; $('auth-status').textContent='正在登录；新账号会自动创建…';
    try {
      const result=await globalThis.TRUnifiedAccount.loginOrRegister(client,$('identifier').value,$('password').value);
      $('password').value=''; await signedIn(result.user);
      $('auth-status').textContent=result.created?'账号已自动创建并登录。':'登录成功。';
    } catch(error) { $('auth-status').textContent=error.message; }
    finally { $('login').disabled=false; }
  }
  async function loadConversations() {
    if(!user) return;
    const generation=sessionGeneration, account=user.id, request=++inboxGeneration;
    const result=await client.rpc('job_inbox_overview');
    if(!active(generation,account) || request!==inboxGeneration) return;
    if(result.error) throw result.error;
    const rows=result.data || [];
    const listingIds=[...new Set(rows.map(c=>c.listing_id))], profileIds=[...new Set(rows.flatMap(c=>[c.employer_user_id,c.seeker_user_id]))];
    const [listings,profiles]=await Promise.all([
      listingIds.length?client.from('job_listings').select('id,title,status').in('id',listingIds):{data:[]},
      profileIds.length?client.from('profiles').select('id,display_name,avatar_key').in('id',profileIds):{data:[]}
    ]);
    if(!active(generation,account) || request!==inboxGeneration) return;
    conversations=rows; listingById=new Map((listings.data||[]).map(x=>[x.id,x])); profileById=new Map((profiles.data||[]).map(x=>[x.id,x]));
    $('inbox-status').textContent=rows.length?`${rows.length} 个对话`:'目前没有站内信。可从招聘详情的“联系招聘方”发起对话。';
    $('conversation-list').innerHTML=rows.map(c=>`<button class="conversation ${selected?.id===c.id?'active':''}" data-conversation="${esc(c.id)}">${c.has_unread?'<span class="unread">未读</span>':''}<b data-i18n-skip>${esc(profileById.get(otherUserId(c))?.display_name||'对方用户')}</b><small>${esc(listingById.get(c.listing_id)?.title||'招聘对话')} · ${esc({open:'进行中',closed:'已关闭',blocked:'已屏蔽'}[c.status]||c.status)}</small><small data-i18n-skip>${esc((c.preview||'尚未发送消息').slice(0,60))}</small></button>`).join('');
    const wanted=selected?.id || new URLSearchParams(location.search).get('conversation');
    if(rows.some(c=>c.id===wanted)) await openConversation(wanted,false);
    else if(selected) clearThread();
  }
  async function openConversation(id, switched=true) {
    const conversation=conversations.find(c=>c.id===id);
    if(!conversation || !user) return;
    if(selected?.id!==id) {messageLimit=100; $('message-body').value=''; $('send-status').textContent='';}
    selected=conversation;
    const request=++threadGeneration, generation=sessionGeneration, account=user.id;
    $('thread-title').textContent=listingById.get(conversation.listing_id)?.title||'招聘对话';
    $('thread-party').textContent=`与 ${profileById.get(otherUserId(conversation))?.display_name||'对方用户'} 的站内信`;
    $('send-form').classList.toggle('hidden',conversation.status!=='open'); $('close-conversation').classList.toggle('hidden',conversation.status!=='open');
    const result=await client.from('job_messages').select('id,sender_user_id,body,created_at,read_at').eq('conversation_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(messageLimit+1);
    if(!active(generation,account) || request!==threadGeneration || selected?.id!==id) return;
    if(result.error) { $('send-status').textContent=`消息读取失败：${result.error.message}`; return; }
    const box=$('message-list'), atBottom=box.scrollHeight-box.scrollTop-box.clientHeight<80;
    const rows=(result.data||[]).slice(0,messageLimit).reverse();
    box.innerHTML=rows.map(m=>`<div data-i18n-skip class="bubble ${m.sender_user_id===account?'mine':''}">${esc(m.body)}<small>${new Date(m.created_at).toLocaleString()}${m.sender_user_id===account&&m.read_at?' · 已读':''}</small></div>`).join('')||'<p class="muted">还没有消息。</p>';
    $('load-older').classList.toggle('hidden',(result.data||[]).length<=messageLimit);
    if(switched || atBottom) box.scrollTop=box.scrollHeight;
    $('conversation-list').querySelectorAll('[data-conversation]').forEach(b=>b.classList.toggle('active',b.dataset.conversation===id));
    const read=await client.from('job_messages').update({read_at:new Date().toISOString()}).eq('conversation_id',id).neq('sender_user_id',account).is('read_at',null);
    if(active(generation,account) && selected?.id===id) {
      if(read.error) $('send-status').textContent=`消息已加载，但已读状态更新失败：${read.error.message}`;
      else $('conversation-list').querySelector(`[data-conversation="${id}"] .unread`)?.remove();
    }
  }
  async function send(event) {
    event.preventDefault();
    if(sending || !user || !selected || selected.status!=='open') return;
    const body=$('message-body').value.trim(); if(!body || body.length>5000) return;
    const id=selected.id, generation=sessionGeneration, account=user.id;
    if(!pendingMessage || pendingMessage.conversation_id!==id || pendingMessage.sender_user_id!==account || pendingMessage.body!==body) {
      pendingMessage={id:crypto.randomUUID(),conversation_id:id,sender_user_id:account,body};
    }
    const outgoing=pendingMessage;
    sending=true; sendButton().disabled=true; $('send-status').textContent='正在发送…';
    try {
      const result=await client.from('job_messages').insert(outgoing);
      if(result.error?.code==='23505') {
        const existing=await client.from('job_messages').select('id,conversation_id,sender_user_id,body').eq('id',outgoing.id).maybeSingle();
        if(existing.error || !existing.data || existing.data.conversation_id!==id || existing.data.sender_user_id!==account || existing.data.body!==body) throw result.error;
      } else if(result.error) throw result.error;
      if(pendingMessage===outgoing) pendingMessage=null;
      if(active(generation,account) && selected?.id===id) {
        if($('message-body').value.trim()===body) $('message-body').value='';
        $('send-status').textContent='已发送。';
        await loadConversations().catch(()=>{if(active(generation,account)&&selected?.id===id)$('send-status').textContent='已发送，但消息刷新失败，请稍后刷新。';});
      }
    } catch(error) { if(active(generation,account)&&selected?.id===id) $('send-status').textContent=`发送失败，内容已保留：${error.message}`; }
    finally {sending=false; sendButton().disabled=false;}
  }
  $('login').addEventListener('click',login);
  $('logout').addEventListener('click',async()=>{const result=await client.auth.signOut({scope:'local'});if(result.error){$('auth-status').textContent=result.error.message;return;}await signedIn(null);});
  $('conversation-list').addEventListener('click',event=>{const button=event.target.closest('[data-conversation]');if(button)openConversation(button.dataset.conversation).catch(showInboxError);});
  $('send-form').addEventListener('submit',send);
  $('load-older').addEventListener('click',async()=>{if(selected){messageLimit+=100;await openConversation(selected.id,false);}});
  $('close-conversation').addEventListener('click',async()=>{
    if(!selected || !user) return;
    const id=selected.id;
    const result=await client.from('job_conversations').update({status:'closed'}).eq('id',id);
    if(result.error) $('send-status').textContent=result.error.message; else await loadConversations().catch(showInboxError);
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) queueRefresh();});
  window.addEventListener('online',queueRefresh);
  window.addEventListener('pagehide',()=>{clearTimeout(refreshTimer);clearInterval(pollTimer);if(channel)client.removeChannel(channel);});
  window.addEventListener('pageshow',event=>{if(event.persisted && user){const account=user;signedIn(null).then(()=>signedIn(account)).catch(showInboxError);}});
  document.addEventListener('DOMContentLoaded',async()=>{
    if(!client) {$('auth-status').textContent='账号服务未初始化。';return;}
    client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>signedIn(session?.user||null).catch(showInboxError),0);});
    const {data,error}=await client.auth.getSession();
    if(error) {$('auth-status').textContent=error.message;return;}
    await signedIn(data.session?.user||null).catch(showInboxError);
  });
})();
