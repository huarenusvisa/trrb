(() => {
  const $ = id => document.getElementById(id);
  const copies = {
    'zh-Hans': {back:'返回账户',heading:'删除账户',warning:'华人工作与唐人日报使用共用账户。删除会影响关联服务，并删除账户及关联招聘、站内信和工作圈资料。此操作不可撤销。',retention:'平台仅保留必要的删除完成凭证。若关联资料无法自动处理，页面会明确提示，不会将尚未完成的请求显示为已删除。',loginNeeded:'请先登录要删除的现有账户。',login:'登录账户',confirmLabel:'输入 DELETE 确认永久删除',delete:'永久删除账户',support:'联系平台支持',loading:'正在检查登录状态…',unavailable:'账户服务未加载，请刷新页面后重试。',account:'当前账户：',confirm:'永久删除此共用账户及关联资料？此操作不可撤销。',working:'正在删除，请勿重复提交…',failure:'未能确认删除完成，请重试或联系平台支持。',done:'账户已删除。你可以返回找工作继续以游客身份浏览。'},
    'zh-Hant': {back:'返回帳戶',heading:'刪除帳戶',warning:'華人工作與唐人日報使用共用帳戶。刪除會影響關聯服務，並刪除帳戶及關聯招聘、站內信和工作圈資料。此操作無法撤銷。',retention:'平台僅保留必要的刪除完成憑證。若關聯資料無法自動處理，頁面會明確提示，不會將尚未完成的請求顯示為已刪除。',loginNeeded:'請先登入要刪除的現有帳戶。',login:'登入帳戶',confirmLabel:'輸入 DELETE 確認永久刪除',delete:'永久刪除帳戶',support:'聯絡平台支援',loading:'正在檢查登入狀態…',unavailable:'帳戶服務未載入，請重新整理頁面後重試。',account:'目前帳戶：',confirm:'永久刪除此共用帳戶及關聯資料？此操作無法撤銷。',working:'正在刪除，請勿重複提交…',failure:'未能確認刪除完成，請重試或聯絡平台支援。',done:'帳戶已刪除。你可以返回找工作繼續以訪客身分瀏覽。'},
    en: {back:'Back to account',heading:'Delete account',warning:'Huaren Jobs and Tang Daily share this account. Deletion affects connected services and removes the account and associated recruiting, messaging and work-circle data. This cannot be undone.',retention:'Only necessary proof of deletion is retained. If associated data prevents automatic deletion, this page will show an error rather than report an incomplete deletion as successful.',loginNeeded:'Sign in to the existing account you want to delete.',login:'Sign in',confirmLabel:'Type DELETE to confirm permanent deletion',delete:'Permanently delete account',support:'Contact support',loading:'Checking your session…',unavailable:'Account services did not load. Reload this page and try again.',account:'Current account: ',confirm:'Permanently delete this shared account and associated data? This cannot be undone.',working:'Deleting your account. Do not submit again…',failure:'Deletion could not be confirmed. Try again or contact support.',done:'Your account has been deleted. You can return to browsing jobs as a guest.'}
  };
  const params = new URLSearchParams(location.search);
  let preferred = params.get('lang');
  try { preferred ||= localStorage.getItem('huarengongzuo-language'); } catch {}
  const language = Object.hasOwn(copies, preferred) ? preferred : 'zh-Hans';
  const t = copies[language]; document.documentElement.lang = language;
  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = t[node.dataset.copy]; });
  $('confirmation').setAttribute('aria-label',t.confirmLabel);
  const client = globalThis.supabaseClient;
  let token = null, busy = false, deleted = false;
  const updateButton = () => { $('delete').disabled = busy || deleted || !token || $('confirmation').value.trim() !== 'DELETE'; };
  $('confirmation').addEventListener('input',updateButton);
  async function displaySession() {
    if (deleted) return;
    try {
      if (!client) throw Error('unavailable');
      const {data,error} = await client.auth.getSession();
      if (error) throw error;
      const session = data.session;
      token = session?.access_token || null;
      $('guest').hidden = !!token; $('delete-form').hidden = !token;
      $('account').textContent = token ? t.account + (session.user.email || session.user.phone || '') : '';
      $('status').textContent = ''; updateButton();
    } catch { token = null; $('status').textContent = t.unavailable; updateButton(); }
  }
  $('delete-form').addEventListener('submit',async event => {
    event.preventDefault();
    if (busy || deleted || !token || $('confirmation').value.trim() !== 'DELETE') return;
    if (!globalThis.confirm(t.confirm)) return;
    busy = true; updateButton(); $('status').textContent = t.working;
    try {
      const source = params.get('source') === 'ios' ? 'ios' : 'web';
      const response = await fetch('/.netlify/functions/delete-account',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({confirm:'DELETE',source}),signal:AbortSignal.timeout(30000)});
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.deleted !== true) throw Error('not_completed');
      deleted = true; token = null; $('delete-form').hidden = true; $('guest').hidden = true;
      try { await client.auth.signOut({scope:'local'}); } catch {}
      $('status').textContent = t.done;
    } catch { $('status').textContent = t.failure; }
    finally { busy = false; updateButton(); }
  });
  $('status').textContent = t.loading;
  void displaySession();
})();
