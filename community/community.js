(() => {
  const sharedOrigin = /^(?:www\.)?asylumjudge\.com$/i.test(window.location.hostname) ? 'https://trrb.net' : '';
  const apiUrl = `${sharedOrigin}/.netlify/functions/community-api`;
  const accountUrl = `${sharedOrigin}/.netlify/functions/unified-account-login`;
  const categoryNames = {
    hot_discussion: '热门讨论', immigration_help: '移民互助', court_experience: '上庭交流',
    uscis_interview: 'USCIS 面谈', ice_experience: 'ICE 经历', lawyer_review: '律师点评', tipoff: '投稿爆料'
  };
  const labelNames = { official_policy: '官方政策', personal_experience: '个人经历', community_summary: '社区整理', question: '问题求助' };
  const REQUEST_TIMEOUT_MS = 15000;
  const state = { session: null, profile: null, category: '', mode: 'latest', posts: [], profilePosts: [], editorialArticles: [], biaPage: 1, biaHasMore: false, followingIds: new Set() };
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char]));
  const initial = (post) => String(post?.profiles?.display_name || '唐').trim().slice(0, 1).toUpperCase();
  const dateText = (value) => value ? new Intl.DateTimeFormat('zh-CN', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }).format(new Date(value)) : '';

  async function token() {
    const { data } = await window.supabaseClient.auth.getSession();
    state.session = data.session || null;
    return state.session?.access_token || '';
  }

  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
      REQUEST_TIMEOUT_MS
    );
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (error) {
      if (error.name === 'TimeoutError') throw new Error('请求超时，请重试。');
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function api(method = 'GET', body, query = '') {
    const accessToken = await token();
    const response = await fetchWithTimeout(`${apiUrl}${query}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
    return data;
  }

  function syncAccountUi() {
    $('login-open').classList.toggle('hidden', Boolean(state.session));
    $('logout-button').classList.toggle('hidden', !state.session);
    $('account-label').textContent = state.profile?.display_name || (state.session ? '已登录' : '');
    const mine=$('my-public-profile');
    if(mine){mine.classList.toggle('hidden',!state.session);mine.href=window.TrrbSocial.profileHref(state.session?.user?.id);}
  }

  function requireLogin(next) {
    if (state.session) return next();
    $('auth-message').textContent = '登录后即可发布和互动。';
    $('auth-dialog').showModal();
  }

  function openComposer(category = 'uscis_interview') {
    requireLogin(() => {
      $('post-category').value = categoryNames[category] ? category : 'uscis_interview';
      renderStructuredFields();
      state.composer?.prepareForAccount();
      $('composer-dialog').showModal();
    });
  }

  function renderStructuredFields() {
    const category = $('post-category').value;
    const box = $('structured-fields');
    if(!box){$('review-note').textContent=['lawyer_review','tipoff'].includes(category)?'请勿泄露他人隐私；本板块保留人工审核。':'请勿泄露他人隐私；敏感内容保留审核。';return;}
    const field = (label, id, placeholder = '', type = 'text') => `<label>${label}<input id="${id}" type="${type}" placeholder="${esc(placeholder)}" /></label>`;
    if (category === 'uscis_interview') {
      box.innerHTML = `${field('州/地区','field-state','例如 NY')}${field('面谈办公室','field-office','例如 New York Asylum Office')}${field('申请类型','field-case','庇护、婚姻绿卡、入籍等')}${field('面谈日期','field-date','', 'date')}<label>目前结果<select id="field-outcome"><option value="">尚未公布</option><option>通过</option><option>等待决定</option><option>补件/RFE</option><option>二次面谈</option><option>转移民法庭</option><option>其他</option></select></label>${field('城市','field-city','可选')}`;
    } else if (category === 'court_experience') {
      box.innerHTML = `${field('州/地区','field-state','例如 CA')}${field('移民法庭','field-office','例如 San Francisco Immigration Court')}${field('法官姓名','field-judge','可选')}${field('案件类型','field-case','庇护个案听证等')}${field('上庭日期','field-date','', 'date')}<label>结果<select id="field-outcome"><option value="">请选择</option><option>批准</option><option>拒绝</option><option>延期</option><option>保留决定</option><option>其他</option></select></label>`;
    } else if (category === 'lawyer_review') {
      box.innerHTML = `${field('律师或律所','field-lawyer','请填写公开执业名称')}${field('州/地区','field-state','例如 NY')}${field('城市','field-city','可选')}${field('服务类型','field-case','庇护、上庭、绿卡等')}`;
    } else if (category === 'ice_experience') {
      box.innerHTML = `${field('州/地区','field-state','例如 TX')}${field('城市','field-city','可选')}${field('ICE办公室','field-office','可选')}${field('发生日期','field-date','', 'date')}`;
    } else {
      box.innerHTML = `${field('州/地区','field-state','可选')}${field('城市','field-city','可选')}`;
    }
    $('review-note').textContent = ['lawyer_review','tipoff'].includes(category)
      ? '这个板块默认进入人工审核。涉及指控时，平台可能联系双方核对；请不要公开隐私或未经核实的身份信息。'
      : '普通低风险内容通过基础规则检查后可发布；敏感指控或隐私信息会进入人工审核。';
  }

  function fieldValue(id) { return $(id)?.value?.trim() || null; }

  function postMeta(post) {
    const bits = [];
    if (post.location_state) bits.push(post.location_state);
    if (post.location_city) bits.push(post.location_city);
    if (post.agency_office) bits.push(post.agency_office);
    if (post.case_type) bits.push(post.case_type);
    if (post.outcome) bits.push(`结果：${post.outcome}`);
    if (post.event_date) bits.push(post.event_date);
    if (post.judge_name) bits.push(`法官：${post.judge_name}`);
    if (post.lawyer_or_firm) bits.push(post.lawyer_or_firm);
    return bits;
  }

  function card(post) { return window.TrrbSocial.card(post,'community',{client:window.supabaseClient}); }

  const topicKeywords = {
    life: ['生活','日常','美食','旅行','家庭','vlog'],
    jobs: ['工作','招聘','求职','职场'],
    property: ['房产','买房','租房','地产']
  };

  async function loadFollowingIds() {
    state.followingIds = new Set();
    if (!state.session?.user?.id) return;
    const { data, error } = await window.supabaseClient
      .from('user_follows')
      .select('followed_user_id')
      .eq('follower_user_id', state.session.user.id)
      .eq('status', 'accepted')
      .limit(500);
    if (!error) state.followingIds = new Set((data || []).map((row) => row.followed_user_id));
  }

  async function signedDynamicMedia(path) {
    if (!path) return '';
    const { data, error } = await window.supabaseClient.storage.from('profile-post-media').createSignedUrl(path, 3600);
    return error ? '' : (data?.signedUrl || '');
  }

  async function loadProfilePosts() {
    let query = window.supabaseClient
      .from('profile_posts')
      .select('id,user_id,caption,tags,status,created_at,updated_at,profiles!profile_posts_user_id_fkey(display_name,avatar_key,avatar_path),profile_post_media(id,post_id,owner_user_id,media_type,storage_path,mime_type,width,height,duration_ms,sort_order)')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(40);
    if (state.mode === 'following') {
      if (!state.session) return [];
      if (!state.followingIds.size) return [];
      query = query.in('user_id', Array.from(state.followingIds));
    } else if (state.mode === 'mine') {
      if (!state.session) return [];
      query = query.eq('user_id', state.session.user.id);
    }
    const { data, error } = await query;
    if (error) throw error;
    const rows = data || [];
    for (const post of rows) {
      post.profile_post_media = (post.profile_post_media || []).sort((a,b) => a.sort_order - b.sort_order);
      for (const media of post.profile_post_media) media.signed_url = await signedDynamicMedia(media.storage_path);
    }
    if (state.category && topicKeywords[state.category]) {
      const keywords = topicKeywords[state.category];
      return rows.filter((post) => {
        const haystack = `${post.caption || ''} ${(post.tags || []).join(' ')}`.toLowerCase();
        return keywords.some((keyword) => haystack.includes(keyword.toLowerCase()));
      });
    }
    return state.category && categoryNames[state.category] ? [] : rows;
  }

  function profileCard(post) { return window.TrrbSocial.card(post,'profile',{client:window.supabaseClient}); }

  function editorialCard(article) {
    return `<article class="community-card editorial-case-card"><p class="eyebrow">唐人日报 · BIA判例实时解析</p><h2><a href="${esc(article.url)}">${esc(article.title)}</a></h2><a href="${esc(article.url)}" tabindex="-1" aria-hidden="true"><img src="${esc(article.cover_image)}" alt="" loading="lazy" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px" /></a><p>${esc(article.summary)}</p><small>${esc(dateText(article.published_at))}</small><p><a href="${esc(article.url)}">阅读全文 →</a></p></article>`;
  }
  async function loadEditorialArticles() {
    if (['following','mine'].includes(state.mode) || (state.category && state.category !== 'bia')) return {articles:[],has_more:false};
    const response=await fetchWithTimeout(`${sharedOrigin}/.netlify/functions/bia-articles?page=${state.biaPage}&limit=${state.category==='bia'?20:10}`,{cache:'no-store'});
    if(!response.ok)throw new Error('BIA判例解析暂时无法读取');
    return response.json();
  }
  function mergedFeedItems() {
    const communityItems = state.posts.map((post) => ({ type:'community', created_at:post.created_at, post }));
    const profileItems = state.profilePosts.map((post) => ({ type:'profile', created_at:post.created_at, post }));
    const editorialItems=state.editorialArticles.map(article=>({type:'editorial',created_at:article.published_at,post:article}));
    if (state.mode === 'community') return [...editorialItems,...communityItems].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    return [...editorialItems,...communityItems, ...profileItems].sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
  }

  function renderFeed() {
    const items = mergedFeedItems();
    $('post-feed').classList.toggle('community-only', state.mode === 'community');
    $('post-feed').innerHTML = items.length
      ? items.map((item) => item.type === 'editorial' ? editorialCard(item.post) : item.type === 'community' ? card(item.post) : profileCard(item.post)).join('')
      : '<div class="empty">这里暂时还没有公开内容。</div>';
    if(state.category==='bia')$('post-feed').insertAdjacentHTML('beforeend',`<nav class="bia-pagination" aria-label="BIA判例分页">${state.biaPage>1?'<button type="button" data-bia-page="'+(state.biaPage-1)+'">上一页</button>':''}<span>第 ${state.biaPage} 页</span>${state.biaHasMore?'<button type="button" data-bia-page="'+(state.biaPage+1)+'">下一页</button>':''}</nav>`);
    else if(state.editorialArticles.length)$('post-feed').insertAdjacentHTML('beforeend','<p><a href="/community/?category=bia">查看全部BIA判例解析 →</a></p>');
  }

  async function loadFeed() {
    $('feed-message').className = 'notice';
    $('feed-message').textContent = '正在读取内容…';
    try {
      await token();
      await loadFollowingIds();
      const communityCategory = state.category && categoryNames[state.category] ? state.category : '';
      const communityPromise = state.category === 'bia' || (state.category && topicKeywords[state.category])
        ? Promise.resolve({ posts: [] })
        : api('GET', null, communityCategory ? `?category=${encodeURIComponent(communityCategory)}` : '');
      const [communityData, profilePosts, editorialData] = await Promise.all([
        communityPromise,
        state.mode === 'community' || state.category === 'bia' ? Promise.resolve([]) : loadProfilePosts(),
        loadEditorialArticles()
      ]);
      let communityPosts = communityData.posts || [];
      if (state.mode === 'following') {
        if (!state.session) communityPosts = [];
        else communityPosts = communityPosts.filter((post) => state.followingIds.has(post.user_id));
      } else if (state.mode === 'mine') {
        if (!state.session) communityPosts = [];
        else communityPosts = communityPosts.filter((post) => post.user_id === state.session.user.id);
      }
      await window.TrrbSocial.hydrateCommunityMedia(communityPosts,window.supabaseClient);
      state.posts = communityPosts;
      state.profilePosts = profilePosts;
      state.editorialArticles = editorialData.articles || [];
      state.biaHasMore = editorialData.has_more === true;
      $('feed-message').classList.add('hidden');
      renderFeed();
    } catch (error) {
      $('feed-message').className = 'notice error';
      $('feed-message').textContent = `暂时无法读取：${error.message}`;
    }
  }

  let communityDetailVersion=0;
  async function openPost(postId) {
    if (!window.TrrbSocial.uuid(postId)) return;
    const version=++communityDetailVersion;
    window.TrrbDetail.prepare($('post-dialog'),postId);
    $('post-detail').innerHTML='<div class="notice">正在打开内容…</div>';
    if (!$('post-dialog').open) $('post-dialog').showModal();
    try {
      const data = await api('GET', null, `?post_id=${encodeURIComponent(postId)}`);
      if(version!==communityDetailVersion||!$('post-dialog').open)return;
      const post = data.posts?.[0];
      if (!post) throw new Error('帖子不存在或仍在审核');
      const comments = data.comments || [];
      await window.TrrbSocial.hydrateCommunityMedia([post],window.supabaseClient,{all:true});
      if(version!==communityDetailVersion||!$('post-dialog').open)return;
      $('post-detail').innerHTML = `<p class="eyebrow">${esc(categoryNames[post.category] || '')}</p><h2>${esc(post.title)}</h2><div class="author-line"><a class="profile-link" href="/user/?id=${encodeURIComponent(post.user_id)}">${window.TrrbSocial.avatar(post.profiles,window.supabaseClient)}</a><div><a class="profile-name" href="/user/?id=${encodeURIComponent(post.user_id)}">${esc(post.profiles?.display_name || '唐人用户')}</a><small>${esc(dateText(post.created_at))}</small></div></div>${window.TrrbSocial.communityMediaHtml(post)}<div class="post-meta">${postMeta(post).map((item) => `<span>${esc(item)}</span>`).join('')}</div><p class="detail-body">${window.TrrbSocial.linkify(post.content)}</p><div class="comment-list"><h3>评论</h3>${comments.length ? comments.map((comment) => `<article class="comment"><b>${esc(comment.profiles?.display_name || '唐人用户')}</b><p>${esc(comment.content)}</p><small>${esc(dateText(comment.created_at))}${comment.status !== 'published' ? ' · 审核中' : ''}</small></article>`).join('') : '<p>暂无评论</p>'}</div><form class="comment-form" data-comment-form="${esc(post.id)}"><textarea name="content" maxlength="3000" placeholder="写下你的回复（需要登录）" required></textarea><button type="submit">发表评论</button><div class="form-message"></div></form>`;
      window.TrrbDetail.enhance($('post-dialog'),{postId});
    } catch (error) { if(version!==communityDetailVersion)return; $('post-detail').innerHTML=`<div class="notice error">${esc(error.message || '内容暂不可用')}</div>`; }
  }

  async function handleAuth(event) {
    event.preventDefault();
    const button = event.submitter || event.currentTarget.querySelector('button[type="submit"]');
    if (!button) return;
    button.disabled = true;
    $('auth-message').textContent = '正在验证账号…';
    try {
      const response = await fetchWithTimeout(accountUrl, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ identifier:$('auth-identifier').value, password:$('auth-password').value })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '登录失败');
      const session = data.session;
      const result = await window.supabaseClient.auth.setSession({ access_token:session.access_token, refresh_token:session.refresh_token });
      if (result.error) throw result.error;
      state.session = result.data.session;
      state.profile = null;
      syncAccountUi();
      $('auth-dialog').close();
      $('auth-form').reset();
      await loadFeed();
    } catch (error) { $('auth-message').textContent = error.message; }
    finally { button.disabled = false; }
  }

  async function handleCompose(event) {
    event.preventDefault();
    const button = event.submitter || event.currentTarget.querySelector('button[type="submit"]');
    if (!button) return;
    button.disabled = true;
    $('composer-message').textContent = '正在检查并提交…';
    try {
      const data = state.composer ? await state.composer.submit(api) : await api('POST', {
        action:'create_post', category:$('post-category').value, content_label:$('post-label').value,
        title:$('post-title').value, content:$('post-content').value,
        location_state:fieldValue('field-state'), location_city:fieldValue('field-city'), agency_office:fieldValue('field-office'),
        case_type:fieldValue('field-case'), event_date:fieldValue('field-date'), outcome:fieldValue('field-outcome'),
        judge_name:fieldValue('field-judge'), lawyer_or_firm:fieldValue('field-lawyer')
      });
      state.profile = data.profile || state.profile;
      syncAccountUi();
      $('composer-dialog').close();
      state.composer?.reset();
      $('composer-form').reset();
      renderStructuredFields();
      if(data.post?.status==='published'&&state.composer){state.category=data.post.category;state.mode='community';document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===state.category));document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode==='community'));$('feed-title').textContent=categoryNames[state.category]||'社区帖子';}
      await loadFeed();
      $('feed-message').className = 'notice success';
      $('feed-message').textContent = data.message === '发布成功' ? '发布成功，帖子已经显示在下方。' : data.message;
      const createdCard = data.post?.id ? document.querySelector(`[data-post-id="${CSS.escape(String(data.post.id))}"]`) : null;
      createdCard?.classList.add('just-published');
      createdCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) { $('composer-message').textContent = error.message; }
    finally { button.disabled = false; }
  }

  async function mutatePost(action, postId, extra = {}) {
    return api('POST', { action, post_id:postId, ...extra });
  }

  function bind() {
    if($('post-media-picker')&&window.TrrbCommunityComposer)state.composer=window.TrrbCommunityComposer.create({client:window.supabaseClient,getSession:()=>state.session});
    window.TrrbDetail.bind($('post-dialog'),()=>{communityDetailVersion++;});
    $('login-open').addEventListener('click', () => $('auth-dialog').showModal());
    $('publish-open').addEventListener('click', () => openComposer(state.category || 'uscis_interview'));
    $('auth-form').addEventListener('submit', handleAuth);
    $('composer-form').addEventListener('submit', handleCompose);
    $('post-category').addEventListener('change', renderStructuredFields);
    $('feed-refresh').addEventListener('click', loadFeed);
    $('post-feed').addEventListener('click',event=>{
      const button=event.target.closest('[data-bia-page]');if(!button)return;
      state.biaPage=Number(button.dataset.biaPage);loadFeed();
    });
    $('show-all').addEventListener('click', () => {
      state.category='';
      document.querySelectorAll('[data-category]').forEach((item)=>item.classList.toggle('active', item.dataset.category === ''));
      $('feed-title').textContent = state.mode === 'community' ? '社区帖子' : state.mode === 'following' ? '关注动态' : state.mode === 'mine' ? '我的主页' : '推荐内容';
      loadFeed();
    });
    $('category-grid').addEventListener('click', (event) => {
      const button = event.target.closest('[data-category]'); if (!button) return;
      state.biaPage=1; state.category = button.dataset.category || '';
      $('feed-title').textContent = state.category ? ((state.category==='bia'?'BIA判例实时解析':categoryNames[state.category]) || button.textContent.trim()) : (state.mode === 'community' ? '社区帖子' : state.mode === 'following' ? '关注动态' : state.mode === 'mine' ? '我的主页' : '推荐内容');
      document.querySelectorAll('[data-category]').forEach((item)=>item.classList.toggle('active', item === button));
      loadFeed();
    });
    document.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => {
      state.mode = button.dataset.mode || 'latest';
      document.querySelectorAll('[data-mode]').forEach((item) => item.classList.toggle('active', item === button));
      $('feed-title').textContent = state.mode === 'community' ? '社区帖子' : state.mode === 'following' ? '关注动态' : state.mode === 'mine' ? '我的主页' : '推荐内容';
      if ((state.mode === 'following' || state.mode === 'mine') && !state.session) return requireLogin(() => loadFeed());
      loadFeed();
    }));

    document.addEventListener('click', async (event) => {
      const close = event.target.closest('[data-close]'); if (close) $(close.dataset.close)?.close();
      const open = event.target.closest('[data-open-post]'); if (open) { event.preventDefault(); void openPost(open.dataset.openPost); }
      const like = event.target.closest('[data-like-post]'); if (like) requireLogin(async () => { try { await mutatePost('toggle_like', like.dataset.likePost); await loadFeed(); } catch (error) { alert(error.message); } });
      const report = event.target.closest('[data-report-post]'); if (report) requireLogin(async () => { const reason=prompt('请简要填写举报理由'); if (!reason) return; try { await mutatePost('report_post', report.dataset.reportPost, {reason}); alert('举报已提交'); } catch (error) { alert(error.message); } });
      const remove = event.target.closest('[data-delete-post]'); if (remove && confirm('确定下架这篇帖子吗？')) { try { await mutatePost('unpublish_post', remove.dataset.deletePost); await loadFeed(); } catch (error) { alert(error.message); } }
    });
    $('post-detail').addEventListener('submit', (event) => {
      const form = event.target.closest('[data-comment-form]'); if (!form) return;
      event.preventDefault(); requireLogin(async () => { const message=form.querySelector('.form-message'); try { const data=await mutatePost('create_comment', form.dataset.commentForm, {content:form.elements.content.value}); message.textContent=data.pending?'评论已提交审核':'评论成功'; form.reset(); if($('post-dialog').open)await openPost(form.dataset.commentForm); } catch (error) { message.textContent=error.message; } });
    });
    $('logout-button').addEventListener('click', async () => { if(state.composer?.isBusy())return;state.composer?.clearForLogout();await window.supabaseClient.auth.signOut(); state.session=null; state.profile=null; syncAccountUi(); loadFeed(); });
  }

  async function init() {
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && (requestedCategory==='bia' || categoryNames[requestedCategory])) {
      state.category = requestedCategory;
      $('feed-title').textContent = (requestedCategory==='bia'?'BIA判例实时解析':categoryNames[requestedCategory]) || '推荐内容';
      document.querySelectorAll('[data-category]').forEach(button=>button.classList.toggle('active',button.dataset.category===requestedCategory));
    }
    renderStructuredFields(); bind(); await token(); syncAccountUi(); await loadFeed();
    const requestedPost=new URLSearchParams(location.search).get('post');
    if(requestedPost) await openPost(requestedPost);
    window.supabaseClient.auth.onAuthStateChange((_event, session) => { state.session=session; syncAccountUi(); });
  }
  init().catch((error) => { $('feed-message').textContent = error.message; });
})();
