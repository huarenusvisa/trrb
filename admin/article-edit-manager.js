(function () {
  const tagTools = import("/article-tags.mjs");
  let activeArticle = null;
  let modal = null;
  let session = 0;
  let fallbackCover = '';
  let inlineCover = '';
  const field = name => document.getElementById('edit-article-' + name);

  const h = (value) => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  function ensureModal() {
    if (modal) return modal;
    const wrap = document.createElement('div');
    wrap.id = 'article-edit-modal';
    wrap.className = 'hidden';
    wrap.innerHTML = `
      <div class="article-edit-backdrop" data-close-edit></div>
      <section class="article-edit-panel" role="dialog" aria-modal="true" aria-labelledby="article-edit-heading">
        <header class="article-edit-head">
          <h2 id="article-edit-heading">编辑文章</h2>
          <button type="button" class="icon-btn" data-close-edit>×</button>
        </header>
        <div class="article-edit-body">
          <label>标题</label>
          <input id="edit-article-title" maxlength="220" />

          <label for="edit-article-content">正文</label>
          <div class="article-edit-note" id="edit-article-hint">在正文中粘贴图片（Ctrl / ⌘ + V），自动插入并设为首页封面。一次多张取首张，点缩略图可改选。</div>
          <textarea id="edit-article-content" rows="15" aria-describedby="edit-article-hint"></textarea>
          <div id="edit-article-paste-status" role="status" class="article-edit-note"></div>
          <div id="edit-article-pictures"></div>

          <section id="edit-article-gallery"></section>
          <label>封面图片</label>
          <input id="edit-article-cover" type="url" placeholder="https://..." />
          <input id="edit-article-cover-file" type="file" accept="image/*" />
          <div id="edit-article-cover-status" class="article-edit-note"></div>
          <img id="edit-article-cover-preview" alt="封面预览" class="article-edit-preview hidden" />

          <label>分类栏目</label>
          <select id="edit-article-category"></select>

          <label>发布状态</label>
          <select id="edit-article-status">
            <option value="published">立即发布</option>
            <option value="draft">保存草稿</option>
            <option value="hidden">隐藏 / 下线</option>
          </select>
          <div class="article-edit-note">新闻进入对应新闻栏目；知识解读进入移民知识库。社区帖子、人物专题和法官数据使用各自入口。修改分类后，原文章链接继续有效。</div>

          <label for="edit-article-tags">标签</label>
          <input id="edit-article-tags" placeholder="用逗号分隔，最多5个" aria-describedby="edit-article-tags-note" />
          <div id="edit-article-tags-note" class="article-edit-note">标签显示在正文下方，读者可点击查看同标签文章。</div>

          <div id="edit-article-tag-links"></div>
          <div id="edit-article-message" class="message"></div>
        </div>
        <footer class="article-edit-actions">
          <button type="button" class="secondary-btn" data-close-edit>取消</button>
          <button type="button" id="edit-article-save">保存修改</button>
        </footer>
      </section>`;
    document.body.appendChild(wrap);
    modal = wrap;

    if (!document.getElementById('article-edit-manager-style')) {
      const style = document.createElement('style');
      style.id = 'article-edit-manager-style';
      style.textContent = `
        #article-edit-modal{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px}
        #article-edit-modal.hidden{display:none}
        .article-edit-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.5)}
        .article-edit-panel{position:relative;width:min(920px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
        .article-edit-head,.article-edit-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #e5e7eb}
        .article-edit-actions{border-top:1px solid #e5e7eb;border-bottom:0;justify-content:flex-end}
        .article-edit-head h2{margin:0}
        .article-edit-body{display:grid;gap:9px;padding:20px}
        .article-edit-body label{font-weight:700;margin-top:6px}
        .article-edit-body input,.article-edit-body select,.article-edit-body textarea{width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font:inherit}
        .article-edit-body textarea{resize:vertical;min-height:280px}
        .article-edit-body{min-width:0;grid-template-columns:minmax(0,1fr)}
        #edit-article-gallery:empty{display:none}
        #edit-article-gallery>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(130px,100%),1fr));gap:10px;margin-top:10px}
        #edit-article-gallery a{font-size:13px;overflow-wrap:anywhere;color:#1749ad}
        #edit-article-gallery img{display:block;width:100%;height:138px;object-fit:contain;background:#f1f5f9;border-radius:8px;margin-bottom:5px}
        #edit-article-content:focus{outline:2px solid #2563eb;outline-offset:1px}
        #edit-article-paste-status:empty,#edit-article-pictures:empty{display:none}
        #edit-article-pictures{display:flex;gap:10px;flex-wrap:wrap}
        #edit-article-pictures button{display:block;font-size:13px;background:#fff;color:#234369;border:1px solid #cbd5e1;border-radius:8px;padding:5px;width:104px;cursor:pointer}
        #edit-article-pictures button[aria-pressed=true]{background:#eff6ff;border-color:#2563eb;color:#1749ad;font-weight:bold}
        #edit-article-pictures img{display:block;width:100%;height:68px;object-fit:contain;margin-bottom:4px}
        #edit-article-pictures button.remove{border:0;color:#a22222}
        .article-edit-preview{display:block;max-width:320px;max-height:180px;object-fit:cover;border-radius:8px;border:1px solid #e5e7eb}
        .article-edit-preview.hidden{display:none}
        #edit-article-tag-links nav{display:flex;flex-wrap:wrap;gap:6px}
        #edit-article-tag-links a{border:1px solid #d1d5db;border-radius:999px;padding:4px 10px;color:#263648}
        .article-edit-note{font-size:13px;color:#6b7280}
        .article-edit-btn,.article-delete-btn{margin-right:5px}
        .article-delete-btn{background:#991b1b!important;color:#fff!important;border-color:#991b1b!important}
        @media (max-width:700px){#article-edit-modal{padding:0}.article-edit-panel{width:100%;height:100%;max-height:none;border-radius:0}.article-edit-body textarea{min-height:38vh}}
      `;
      document.head.appendChild(style);
    }

    wrap.querySelectorAll('[data-close-edit]').forEach((node) => node.addEventListener('click', closeEditor));
    wrap.querySelector('#edit-article-save').addEventListener('click', saveArticle);
    wrap.querySelector('#edit-article-cover').addEventListener('input', updatePreview);
    wrap.querySelector('#edit-article-cover-file').addEventListener('change', handleImageFile);
    field('content').addEventListener('paste', pastePictures);
    field('content').addEventListener('input', renderPictures);
    field('cover').addEventListener('input', () => {
      inlineCover = '';
      fallbackCover = field('cover').value.trim();
      renderPictures();
    });
    return wrap;
  }

  function closeEditor() {
    if (!modal) return;
    session++;
    modal.classList.add('hidden');
    activeArticle = null;
  }

  function fillCategories(article) {
    const select = document.getElementById('edit-article-category');
    const list = Array.isArray(window.categories) ? window.categories : (typeof categories !== 'undefined' ? categories : []);
    select.innerHTML = window.TRRBArticleTaxonomy.options(list);
    if (article.category_id && Array.from(select.options).some((o) => o.value === String(article.category_id))) {
      select.value = String(article.category_id);
    } else {
      const matched = Array.from(select.options).find((o) => o.dataset.name === String(article.category_name || ''));
      if (matched) select.value = matched.value;
    }
  }

  function updatePreview() {
    const url = document.getElementById('edit-article-cover').value.trim();
    const img = document.getElementById('edit-article-cover-preview');
    if (!url) {
      img.removeAttribute('src');
      img.classList.add('hidden');
      return;
    }
    img.src = url;
    img.classList.remove('hidden');
  }

  function renderDraftGallery(article) {
    const box = field('gallery');
    box.replaceChildren();
    const meta = article?.metadata;
    if (article?.status !== 'draft' || !Array.isArray(meta?.gallery)) return;
    const grid = document.createElement('div');
    meta.gallery.forEach((url, i) => {
      if (typeof url !== 'string' || !/^https:\/\/(?:pbs\.twimg\.com\/media\/|fwiznbpsqkfgkvyznebz\.supabase\.co\/storage\/v1\/object\/public\/article-images\/)[\w./%-]+(?:\?[\w=&%-]+)?$/.test(url)) return;
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.alt = '第' + (i + 1) + '张';
      img.onerror = () => { img.alt = '加载失败，点此打开原图'; };
      img.src = url;
      const caption = meta.gallery_captions?.[i] || img.alt;
      link.append(img, caption);
      grid.append(link);
    });
    if (!grid.childElementCount) return;
    const heading = document.createElement('strong');
    heading.textContent = '草稿配图（' + grid.childElementCount + '张）· 点击查看原图';
    box.append(heading, grid);
  }

  function pictures() {
    return [...field('content').value.matchAll(/^!\[([^\[\]\n]{1,240})\]\((https:\/\/fwiznbpsqkfgkvyznebz\.supabase\.co\/storage\/v1\/object\/public\/article-images\/[A-Za-z0-9._~/%-]+)\)$/gm)];
  }

  function chooseCover(url, inline) {
    inlineCover = inline ? url : '';
    if (!inline) fallbackCover = url;
    field('cover').value = url;
    updatePreview();
  }

  function renderPictures() {
    const list = field('pictures');
    const matches = pictures();
    if (inlineCover && !matches.some(m => m[2] === inlineCover)) {
      chooseCover(matches[0]?.[2] || fallbackCover, !!matches.length);
      field('paste-status').textContent = '已更新封面预览。';
    }
    const key = JSON.stringify([field('cover').value, matches.map(m => m[0])]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren();
    matches.forEach((match, index) => {
      const url = match[2];
      const card = document.createElement('div');
      const pick = document.createElement('button');
      const remove = document.createElement('button');
      pick.type = remove.type = 'button';
      const selected = field('cover').value === url;
      pick.setAttribute('aria-pressed', String(selected));
      const img = new Image();
      img.src = url;
      img.alt = '正文图片 ' + (index + 1);
      pick.append(img, selected ? '首页封面' : '设为封面');
      pick.onclick = () => {
        chooseCover(url, true);
        renderPictures();
        field('paste-status').textContent = '已选择首页封面，保存修改后生效。';
      };
      remove.className = 'remove';
      remove.textContent = '移除';
      remove.setAttribute('aria-label', '移除正文图片 ' + (index + 1));
      remove.onclick = () => {
        const m = pictures()[index];
        if (!m || m[0] !== match[0]) return;
        field('content').setRangeText('', m.index, m.index + m[0].length, 'preserve');
        renderPictures();
      };
      card.append(pick, remove);
      list.appendChild(card);
    });
  }

  function pastePictures(event) {
    const clipboard = event.clipboardData;
    if (!clipboard || !activeArticle) return;
    let files = Array.from(clipboard.files || []).filter(f => f.type.startsWith('image/'));
    if (!files.length) files = Array.from(clipboard.items || [])
      .filter(i => i.kind === 'file' && i.type.startsWith('image/'))
      .map(i => i.getAsFile()).filter(Boolean);
    if (!files.length) return;
    event.preventDefault();
    uploadPictures(files, true);
  }

  function handleImageFile(event) {
    const file = event.target.files?.[0];
    if (file) uploadPictures([file], false);
  }

  async function uploadPictures(files, inline) {
    if (!activeArticle || field('save').disabled) return;
    const current = session;
    const content = field('content');
    const offset = content.selectionStart;
    const status = field(inline ? 'paste-status' : 'cover-status');
    const title = field('title').value.trim() || 'article';
    const urls = [];
    if (files.some(f => f.size > 15 * 1024 * 1024)) {
      status.textContent = '单张图片不能超过15MB，请缩小后重试。';
      return;
    }
    content.readOnly = true;
    field('save').disabled = field('cover-file').disabled = field('cover').disabled = true;
    field('pictures').inert = true;
    try {
      for (const file of files) {
        status.textContent = '正在上传图片 ' + (urls.length + 1) + ' / ' + files.length + '…';
        const url = await uploadCoverImage(file, title);
        if (current !== session) return;
        if (!url) throw new Error('未取得图片地址');
        urls.push(url);
      }
      if (inline) {
        const block = urls.map(url => '![配图](' + url + ')').join('\n\n');
        const left = offset && content.value[offset - 1] !== '\n' ? '\n\n' : '';
        content.setRangeText(left + block + '\n\n', offset, offset, 'end');
      }
      chooseCover(urls[0], inline);
      renderPictures();
      status.textContent = inline ? '已插入 ' + urls.length + ' 张图片，首张已设为首页封面。保存修改后生效。' : '封面上传完成。';
    } catch (error) {
      status.textContent = '图片未添加，请重试。' + (error?.message || error);
    } finally {
      if (current === session) {
        content.readOnly = false;
        field('cover-file').value = '';
        field('save').disabled = field('cover-file').disabled = field('cover').disabled = false;
        field('pictures').inert = false;
      }
    }
  }

  async function previewTags() {
    const { renderArticleTags } = await tagTools;
    const field = document.getElementById('edit-article-tags');
    const preview = document.getElementById('edit-article-tag-links');
    preview.innerHTML = renderArticleTags(field.value, h);
    preview.querySelectorAll('a').forEach(link => {
      link.target = '_blank';
      link.rel = 'noopener';
    });
  }

  async function editArticle(id) {
    ensureModal();
    renderDraftGallery(null);
    const current = ++session;
    activeArticle = null;
    field('save').disabled = true;
    modal.querySelector('.article-edit-body').inert = true;
    field('paste-status').textContent = '';
    const message = document.getElementById('edit-article-message');
    message.textContent = '正在读取文章...';
    modal.classList.remove('hidden');

    const { data, error } = await supabaseClient.from('articles').select('*').eq('id', id).single();
    if (current !== session) return;
    if (error) {
      message.textContent = `读取失败：${error.message}`;
      return;
    }

    const { articleTags, MAX_ARTICLE_TAGS } = await tagTools;
    document.getElementById('edit-article-tags').oninput = previewTags;
    if (current !== session) return;
    activeArticle = data;
    renderDraftGallery(data);
    modal.querySelector('.article-edit-body').inert = false;
    field('content').readOnly = false;
    field('save').disabled = field('cover-file').disabled = field('cover').disabled = false;
    field('pictures').inert = false;
    document.getElementById('edit-article-title').value = data.title || '';
    document.getElementById('edit-article-content').value = data.content || '';
    document.getElementById('edit-article-cover').value = data.cover_image || '';
    document.getElementById('edit-article-tags').value = articleTags(data.seo_keywords ?? data.tags).slice(0, MAX_ARTICLE_TAGS).join(', ');
    document.getElementById('edit-article-status').value = ['published', 'draft', 'hidden'].includes(String(data.status || '')) ? data.status : 'draft';
    document.getElementById('edit-article-cover-file').value = '';
    document.getElementById('edit-article-cover-status').textContent = '';
    inlineCover = pictures().some(m => m[2] === data.cover_image) ? data.cover_image : '';
    fallbackCover = inlineCover ? '' : data.cover_image || '';
    renderPictures();
    fillCategories(data);
    updatePreview();
    await previewTags();
    message.textContent = '';
  }

  async function saveArticle() {
    if (!activeArticle || field('save').disabled) return;
    const current = session;
    const save = document.getElementById('edit-article-save');
    const message = document.getElementById('edit-article-message');
    const categorySelect = document.getElementById('edit-article-category');
    const option = categorySelect.selectedOptions?.[0];
    const title = document.getElementById('edit-article-title').value.trim();
    const content = document.getElementById('edit-article-content').value.trim();
    const cover = document.getElementById('edit-article-cover').value.trim();
    const { articleTags, MAX_ARTICLE_TAGS } = await tagTools;
    if (session !== current || save.disabled) return;
    const enteredTags = articleTags(document.getElementById('edit-article-tags').value);
    if (enteredTags.length > MAX_ARTICLE_TAGS) {
      message.textContent = '每篇文章最多5个标签，请删除多余标签。';
      document.getElementById('edit-article-tags').focus();
      return;
    }
    const tags = enteredTags.join(', ');
    const status = document.getElementById('edit-article-status').value;

    if (!title || !content) {
      message.textContent = '标题和正文不能为空。';
      return;
    }

    const patch = {
      title,
      content,
      cover_image: cover,
      category_id: categorySelect.value || null,
      category_name: option?.textContent?.trim() || activeArticle.category_name || '',
      status
    };
    patch.seo_keywords = tags;
    const article = activeArticle;
    save.disabled = true;
    modal.querySelector('.article-edit-body').inert = true;
    message.textContent = status === 'published' ? '正在保存并发布新版...' : '正在保存...';
    try {
      if (status === 'published') {
        const token = await window.getAdminAccessToken();
        if (!token) throw new Error('登录已失效，请重新登录。');
        const response = await fetch('/.netlify/functions/admin-articles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            action: 'republish_article', article_id: article.id,
            expected_updated_at: article.updated_at, title, content,
            cover_image: cover, category_id: patch.category_id, tags
          }),
          signal: AbortSignal.timeout(25000)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.article?.id !== article.id || result.article?.status !== 'published' || result.article?.visibility !== 'public') {
          throw new Error(result.error || '未收到发布确认，请先核对文章列表。');
        }
      } else {
        patch.visibility = 'private';
        if ('updated_at' in article) patch.updated_at = new Date().toISOString();
        const { error } = await supabaseClient.from('articles').update(patch).eq('id', article.id);
        if (error) throw error;
      }
    } catch (error) {
      if (current !== session) return;
      message.textContent = error.name === 'TimeoutError'
        ? '未收到保存确认，请先核对文章列表；当前修改仍在编辑框中。'
        : `保存失败：${error.message}`;
      return;
    } finally {
      if (current === session) {
        save.disabled = false;
        modal.querySelector('.article-edit-body').inert = false;
      }
    }
    if (current !== session) return;
    message.textContent = status === 'published' ? '修改已保存，并按当前所选栏目发布。' : '修改已保存。';
    if (typeof loadArticles === 'function') await loadArticles();
    setTimeout(() => { if (current === session) closeEditor(); }, 450);
  }

  async function deleteArticle(id, title) {
    const safeTitle = String(title || '').trim();
    const confirmed = window.confirm(`永久删除这篇文章？\n\n${safeTitle || id}\n\n删除后将从数据库中移除，前台无法恢复。若只是暂时下线，请使用“隐藏”。`);
    if (!confirmed) return;

    const finalConfirmed = window.confirm('再次确认：这是永久删除，不是隐藏。确定继续吗？');
    if (!finalConfirmed) return;

    try {
      const { error } = await supabaseClient.from('articles').delete().eq('id', id);
      if (error) throw error;
      if (typeof loadArticles === 'function') await loadArticles();
      alert('文章已从数据库永久删除。站点地图会在下一次构建时自动移除该文章URL。');
    } catch (error) {
      alert(`删除失败：${error?.message || error}\n\n如果提示权限不足，需要为 articles 表补充管理员 DELETE 策略。`);
    }
  }

  function injectButtons() {
    document.querySelectorAll('#articles-tbody tr').forEach((row) => {
      const id = row.querySelector('small')?.textContent?.trim();
      const box = row.querySelector('td:last-child');
      if (!id || !box) return;
      const title = row.querySelector('td:first-child b')?.textContent?.trim() || '';

      if (!row.querySelector('.article-edit-btn')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'small-btn article-edit-btn';
        button.textContent = '编辑';
        button.addEventListener('click', () => editArticle(id));
        box.prepend(button);
      }

      if (!row.querySelector('.article-delete-btn')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'small-btn article-delete-btn';
        button.textContent = '删除';
        button.title = '永久从数据库删除';
        button.addEventListener('click', () => deleteArticle(id, title));
        box.appendChild(button);
      }
    });
  }

  window.editArticle = editArticle;
  window.deleteArticle = deleteArticle;
  const observer = new MutationObserver(injectButtons);
  document.addEventListener('DOMContentLoaded', () => {
    ensureModal();
    const tbody = document.getElementById('articles-tbody');
    if (tbody) observer.observe(tbody, { childList: true, subtree: true });
    injectButtons();
  });
})();
