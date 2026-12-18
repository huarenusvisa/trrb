(function enhanceArticlePageV31() {
  const root = document.querySelector("#article-root");
  if (!root) return;

  const enforcementPattern = /\bICE\b|移民与海关执法局|移民执法|遣返|驱逐|递解|自愿离境|非法移民|逮捕.{0,8}移民|拘捕.{0,8}移民/i;

  function escapeHtml(value) {
    return String(value || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function escapeAttribute(value) { return escapeHtml(value).replaceAll("`", "&#096;"); }

  function inferCategory(article) {
    if (typeof window.TRRB_inferArticleCategory === "function") return window.TRRB_inferArticleCategory(article);
    const raw = String(article?.category || "新闻").trim() || "新闻";
    const text = `${article?.title || ""} ${article?.excerpt || ""}`;
    if ((raw === "移民美国" || raw === "新闻" || raw === "ICE执法") && enforcementPattern.test(text)) return "驱逐快报";
    return raw;
  }

  function categoryHref(category) {
    const routes = {
      "重要新闻": "/",
      "热门头条": "/hot-headlines",
      "中国热门头条": "/hot-headlines",
      "美国时政": "/us-politics",
      "美国警情": "/iceandpolice?view=crime",
      "中国官场": "/china-politics",
      "移民美国": "/immigration",
      "ICE执法动态": "/iceandpolice?view=ice",
      "ICE执法": "/iceandpolice?view=ice",
      "驱逐快报": "/iceandpolice?view=ice",
      "庇护百科": "/asylum"
    };
    return routes[category] || "/";
  }

  function makeCategoryTagClickable(tag, category) {
    if (!tag) return null;
    // Preserve the canonical section already resolved by the server. Inferring
    // from a label used to turn newer sections (including /trump) into "/".
    const href = root.dataset.prerendered === "true" && tag.getAttribute("href")
      ? tag.getAttribute("href") : categoryHref(category);
    let link = tag;
    if (String(tag.tagName || "").toLowerCase() !== "a") {
      link = document.createElement("a");
      link.className = tag.className || "tag";
      tag.replaceWith(link);
    }
    link.classList.add("category-jump");
    const displayCategory = category === "热门头条" ? "中国热门头条" : category;
    link.textContent = displayCategory;
    link.href = href;
    link.setAttribute("aria-label", `查看${displayCategory}栏目`);
    link.setAttribute("title", `查看${displayCategory}栏目`);
    return link;
  }

  function resolveImage(value, category) {
    let text = String(value || "").replaceAll("\\u0026", "&").trim();
    if (!text || text.includes("image-placeholder.svg") || /^(?:javascript|vbscript):/i.test(text)) return "";
    if (text.startsWith("//")) text = "https:" + text;
    if (/^http:\/\//i.test(text)) text = text.replace(/^http:\/\//i, "https://");
    if (typeof window.TRRB_getImageUrl === "function") {
      const resolved = String(window.TRRB_getImageUrl(text, category) || "").trim();
      if (resolved && !resolved.includes("image-placeholder.svg")) return resolved;
    }
    if (text.startsWith("/assets/")) return "." + text;
    if (text.startsWith("assets/")) return "./" + text;
    return text;
  }

  function ensureRichArticleIndex() {
    if (Array.isArray(window.TRRB_ARTICLE_INDEX) && window.TRRB_ARTICLE_INDEX.some((item) => item?.title)) return Promise.resolve(window.TRRB_ARTICLE_INDEX);
    return new Promise((resolve) => {
      const existing = document.querySelector('script[data-trrb-rich-index="true"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window.TRRB_ARTICLE_INDEX || []), { once: true });
        existing.addEventListener("error", () => resolve([]), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "/articles-home-index.js?v=20260819-archive";
      script.async = true;
      script.dataset.trrbRichIndex = "true";
      script.addEventListener("load", () => resolve(window.TRRB_ARTICLE_INDEX || []), { once: true });
      script.addEventListener("error", () => resolve([]), { once: true });
      document.head.appendChild(script);
    });
  }

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function archiveHref(article) {
    const id = String(article?.id || "").trim();
    return id ? `/article.html?id=${encodeURIComponent(id)}` : "/";
  }

  function renderRelatedItem(article) {
    const category = inferCategory(article);
    const image = resolveImage(article.image || "", category);
    const fallback = typeof window.TRRB_categoryPlaceholder === "function" ? window.TRRB_categoryPlaceholder(category) : "/image-placeholder.svg";
    return `<a class="related-item${image ? "" : " has-no-image"}" href="${archiveHref(article)}" role="listitem">
      ${image ? `<img src="${escapeAttribute(image)}" width="500" height="281" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="if(!this.dataset.fallbackTried){this.dataset.fallbackTried='true';this.src='${escapeAttribute(fallback)}';}else{this.remove();}" alt="" />` : ""}
      <span>${escapeHtml(category === "热门头条" ? "中国热门头条" : category)}</span><strong>${escapeHtml(article.title || "")}</strong></a>`;
  }

  function renderNeighbor(article, direction) {
    if (!article) return `<span class="article-neighbor is-empty" aria-hidden="true"></span>`;
    const isPrevious = direction === "previous";
    return `<a class="article-neighbor ${isPrevious ? "is-previous" : "is-next"}" href="${archiveHref(article)}">
      <span>${isPrevious ? "Previous One" : "Next Article"}</span>
      <strong>${isPrevious ? "上一篇" : "下一篇"}：${escapeHtml(article.title || "")}</strong>
    </a>`;
  }

  async function rebuildArchiveNavigationAndRelated() {
    const richIndex = await ensureRichArticleIndex();
    if (root.dataset.relatedOwner === "continuous") return;
    const list = (Array.isArray(richIndex) ? richIndex : []).filter((item) => item && item.id && item.title);
    const currentId = new URLSearchParams(window.location.search).get("id") || "";
    const currentTitle = root.querySelector(".article-header h1")?.textContent?.trim() || "";
    const tag = root.querySelector(".article-header .tag");
    const currentCategory = inferCategory({ category: tag?.textContent || "新闻", title: currentTitle });
    makeCategoryTagClickable(tag, currentCategory);

    const currentIndex = list.findIndex((item) => String(item.id) === String(currentId));
    const previous = currentIndex > 0 ? list[currentIndex - 1] : null;
    const next = currentIndex >= 0 && currentIndex < list.length - 1 ? list[currentIndex + 1] : null;
    const neighbors = root.querySelector(".article-neighbors");
    if (neighbors) neighbors.innerHTML = `${renderNeighbor(previous, "previous")}${renderNeighbor(next, "next")}`;

    const section = root.querySelector(".related-news");
    const track = section?.querySelector(".related-track");
    if (!section || !track) return;
    const seen = new Set();
    const candidates = shuffle(list.filter((item) => String(item.id) !== String(currentId))).filter((item) => {
      const key = String(item.id || item.title);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 6);

    if (!candidates.length) { section.hidden = true; return; }
    track.setAttribute("role", "list");
    track.innerHTML = candidates.map(renderRelatedItem).join("");
    section.hidden = false;
    section.dataset.relatedCount = String(candidates.length);
  }

  function enhancePrerenderedArticle() {
    const currentTitle = root.querySelector(".article-header h1")?.textContent?.trim() || "";
    const tag = root.querySelector(".article-header .tag");
    const currentCategory = inferCategory({ category: tag?.textContent || "新闻", title: currentTitle });
    makeCategoryTagClickable(tag, currentCategory);
    // article-live-neighbors.js owns real-time previous/next/related links on
    // canonical pretty pages. Do not overwrite them with the historical index.
  }

  function createEngagementPanel() {
    if (root.querySelector(".article-engagement")) return;
    const panel = document.createElement("section");
    panel.className = "article-engagement";
    panel.setAttribute("aria-labelledby", "article-engagement-title");
    panel.innerHTML = `<header class="article-engagement-header"><h2 id="article-engagement-title">参与唐人日报</h2><p>加入读者群、提交线索或曝光经历，所有公开内容均经过人工审核。</p></header>
      <div class="article-engagement-grid">
        <a class="article-engagement-card is-primary" href="/index.html#community"><strong>加入读者群</strong><span>获取突发新闻与移民政策更新</span></a>
        <a class="article-engagement-card" href="/expose.html"><strong>曝光墙</strong><span>提交真实经历和相关证据</span></a>
        <a class="article-engagement-card" href="/index.html#submit"><strong>投稿爆料</strong><span>提交新闻线索、图片或视频</span></a>
        <a class="article-engagement-card" href="/index.html#daily"><strong>订阅每日快报</strong><span>每日精选新闻直达邮箱</span></a>
      </div>`;
    const related = root.querySelector(".related-news");
    if (related) related.insertAdjacentElement("afterend", panel); else root.appendChild(panel);
  }

  function enhance() {
    if (!root.querySelector(".article-header")) return false;
    if (root.dataset.v31Enhanced === "running" || root.dataset.v31Enhanced === "true") return true;
    root.dataset.v31Enhanced = "running";
    createEngagementPanel();

    if (root.dataset.prerendered === "true") {
      enhancePrerenderedArticle();
      root.dataset.v31Enhanced = "true";
      return true;
    }

    rebuildArchiveNavigationAndRelated()
      .catch((error) => console.warn("TRRB archive navigation/related rebuild failed", error))
      .finally(() => { root.dataset.v31Enhanced = "true"; });
    return true;
  }

  if (enhance()) return;
  const observer = new MutationObserver(() => { if (enhance()) observer.disconnect(); });
  observer.observe(root, { childList: true, subtree: true });
})();
