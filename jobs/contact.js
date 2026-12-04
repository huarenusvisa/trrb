(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
  const client = globalThis.supabaseClient;
  const listingId = new URLSearchParams(location.search).get('id');
  let user = null;
  let listing = null;
  let conversation = null;
  let opening = false;

  async function loadListing() {
    if (!listingId || !client) { $('contact-state').textContent = '岗位参数无效。'; return; }
    const result = await client.from('job_listings').select('id,employer_user_id,title,state_code,city,contact_method,contact_value,contact_public,status,moderation_hold').eq('id', listingId).maybeSingle();
    if (result.error || !result.data) { $('contact-state').textContent = '岗位不存在或不可访问。'; return; }
    listing = result.data;
    $('contact-title').textContent = listing.title;
    $('contact-location').textContent = `${listing.state_code} ${listing.city}`;
    $('contact-card').classList.remove('hidden');
    await renderActions();
  }

  async function renderActions() {
    if (!listing) return;
    const actions = [];
    if (listing.status !== 'open' || listing.moderation_hold) {
      $('contact-actions').innerHTML = '<span class="muted">该岗位已关闭或暂停联系。</span>';
      $('auth-card').classList.add('hidden');
      $('message-section').classList.add('hidden');
      $('contact-state').textContent = '请返回列表查看仍在招聘的岗位。';
      return;
    }
    const ownsListing = user && listing.employer_user_id === user.id;
    if (listing.employer_user_id && !ownsListing) actions.push('<button type="button" data-method="platform">发送站内信</button>');
    if (listing.contact_public && listing.contact_value && listing.contact_method === 'phone') {
      actions.push(`<a data-method="phone" href="tel:${encodeURIComponent(listing.contact_value)}">拨打电话</a>`, `<a data-method="sms" href="sms:${encodeURIComponent(listing.contact_value)}">发送短信</a>`);
    }
    if (listing.contact_public && listing.contact_value && listing.contact_method === 'email') actions.push(`<a data-method="email" href="mailto:${encodeURIComponent(listing.contact_value)}">发送Email</a>`);
    if (ownsListing) actions.push('<a href="/jobs/messages.html">查看收到的站内信</a>');
    $('contact-actions').innerHTML = actions.join(' ') || '<span class="muted">该招聘暂未提供公开联系方式。</span>';
    $('auth-card').classList.toggle('hidden', Boolean(user) || !listing.employer_user_id || ownsListing);
    $('contact-state').textContent = ownsListing ? '这是你发布的招聘，可进入站内信回复求职者。' : (user ? '可以发送站内信或使用招聘方公开的联系方式。' : '登录后可向招聘方发送站内信。');
  }

  async function login() {
    $('login').disabled = true;
    $('auth-status').textContent = '正在登录；新账号会自动创建…';
    try {
      const result = await globalThis.TRUnifiedAccount.loginOrRegister(client, $('identifier').value, $('password').value);
      user = result.user;
      $('auth-status').textContent = result.created ? '账号已自动创建并登录。' : '登录成功。';
      await renderActions();
    } catch (error) { $('auth-status').textContent = error.message; }
    finally { $('login').disabled = false; }
  }

  async function ensureConversation() {
    if (!user) throw new Error('请先登录');
    if (!listing?.employer_user_id) throw new Error('该招聘没有可接收站内信的用户账号');
    if (listing.employer_user_id === user.id) throw new Error('不能给自己发送站内信');
    const found = await client.from('job_conversations').select('id,status').eq('listing_id', listing.id).eq('employer_user_id', listing.employer_user_id).eq('seeker_user_id', user.id).maybeSingle();
    if (found.error) throw found.error;
    if (found.data) { conversation = found.data; return conversation; }
    const created = await client.from('job_conversations').insert({listing_id:listing.id, employer_user_id:listing.employer_user_id, seeker_user_id:user.id}).select('id,status').single();
    if (created.error?.code === '23505') {
      const retry = await client.from('job_conversations').select('id,status').eq('listing_id',listing.id).eq('employer_user_id',listing.employer_user_id).eq('seeker_user_id',user.id).single();
      if (retry.error) throw retry.error;
      conversation=retry.data; return conversation;
    }
    if (created.error) throw created.error;
    conversation = created.data;
    await client.from('job_contact_events').insert({listing_id:listing.id, actor_user_id:user.id, employer_user_id:listing.employer_user_id, method:'platform', conversation_id:conversation.id});
    return conversation;
  }

  async function openPlatform() {
    if (!user) { $('auth-card').classList.remove('hidden'); $('identifier').focus(); return; }
    if (opening) return;
    opening=true;
    try {
      await ensureConversation();
      location.assign(`/jobs/messages.html?conversation=${encodeURIComponent(conversation.id)}`);
    } catch (error) { $('contact-state').textContent=`打开站内信失败：${error.message}`; }
    finally { opening=false; }
  }

  $('login').addEventListener('click', login);
  $('contact-actions').addEventListener('click', async (event) => {
    const target = event.target.closest('[data-method]');
    if (!target) return;
    if (target.dataset.method === 'platform') { event.preventDefault(); await openPlatform(); return; }
    if (user && listing?.employer_user_id) await client.from('job_contact_events').insert({listing_id:listing.id, actor_user_id:user.id, employer_user_id:listing.employer_user_id, method:target.dataset.method});
  });
  document.addEventListener('DOMContentLoaded', async () => {
    const session = await client?.auth.getSession();
    user = session?.data?.session?.user || null;
    await loadListing();
  });
})();
