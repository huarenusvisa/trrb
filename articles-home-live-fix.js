(() => {
  "use strict";

  const HOME_MAX_AGE_MS = 4 * 24 * 60 * 60 * 1000;
  const FOCUS_CACHE_MS = 45 * 1000;
  let lastFocusAt = 0;
  let focusPromise = null;
  let enhanced = false;

  function articleTime(item) {
    const raw = item?.published_at || item?.created_at || "";
    const t = new Date(raw).getTime();
    return Number.isFinite(t) ? t : 0;
  }

  function fresh(item) {
    const t = articleTime(item);
    return t > 0 && Date.now() - t <= HOME_MAX_AGE_MS;
  }

  function normalize(row) {
    return {
      id: row.id,
      homepage_pin: row.homepage_pin || null,
      editorial_topics: Array.isArray(row.editorial_topics) ? row.editorial_topics : [],
      publication_scope: row.publication_scope || "standard",
      body_character_count: row.body_character_count, editorial_policy_version: row.editorial_policy_version,
      longform_chars: Number(row.longform_chars || 0),
      title: row.title || "",
      slug: row.slug || "",
    publication_path: row.publication_path || "",
      category: row.category_name || row.category || "新闻",
      category_name: row.category_name || row.category || "新闻",
      topicKey: row.topic_key || row.topicKey || "",
      topic_key: row.topic_key || row.topicKey || "",
      excerpt: row.summary || String(row.content || "").replace(/\s+/g, " ").slice(0, 120),
      image: row.cover_image || row.image || "",
      cover_image: row.cover_image || row.image || "",
      author: row.author || "Tang Ren Daily",
      published_at: row.published_at || "",
      created_at: row.created_at || "",
      homepage_focus_score: Number(row.homepage_focus_score || 0),
      longform_chars: Number(row.longform_chars || 0),
      homepage_focus_source: row.homepage_focus_source || "",
      isLive: true
    };
  }

  function removeRetiredPeopleSurface(root = document) {
    if (!root?.querySelectorAll) return;
    const targets = new Set();
    root.querySelectorAll('[data-topic="people"], a[href="/people"], a[href="/people/"], a[href^="/people/"], a[href*="people/detail"]')
      .forEach((node) => targets.add(node));
    root.querySelectorAll('h1,h2,h3,h4,strong').forEach((node) => {
      const text = String(node.textContent || "").replace(/\s+/g, "").trim();
      if (text.includes("美国华人人物志") || text === "华人人物" || text === "华人人物志") targets.add(node);
    });
    targets.forEach((node) => {
      const card = node.closest('.topic-focus-card,.service-card,.feature-card,.news-box,article,a') || node;
      if (card && card !== document.body && card !== document.documentElement) card.remove();
    });
  }

  function removeImportantNewsNavigation(root = document) {
    if (!root?.querySelectorAll) return;
    root.querySelectorAll('a[href="/important-news"],a[href="/important-news/"]').forEach((node) => node.remove());
  }

  function markHeroAsDailyFocus(root = document) {
    root.querySelectorAll?.('#hero .hero-overlay .tag').forEach((tag) => {
      if (!["首页置顶", "自动推荐"].includes(tag.textContent)) tag.textContent = "自动推荐";
      tag.setAttribute("aria-label", tag.textContent);
    });
  }

  function heroHasSlides() {
    return Boolean(document.querySelector("#hero .hero-slide"));
  }

  function generalHeroFallback(reason = "general-home-fallback") {
    const hero = document.getElementById("hero");
    if (!hero) return false;

    if (heroHasSlides()) {
      markHeroAsDailyFocus(document);
      hero.dataset.recommendationMode = reason;
      hero.dataset.recommendationCount = String(hero.querySelectorAll(".hero-slide").length);
      return true;
    }

    const candidates = (Array.isArray(window.TRRB_LAST_HOME_ARTICLES) ? window.TRRB_LAST_HOME_ARTICLES : [])
      .filter(fresh)
      .filter((item) => String(item?.category || item?.category_name || "").trim() === "美国时政")
      .filter((item) => Number(item?.longform_chars || 0) >= 1500)
      .filter((item) => String(item?.image || item?.cover_image || "").trim())
      .slice(0, 5);

    if (candidates.length && typeof window.renderHeroCarousel === "function") {
      window.renderHeroCarousel(candidates);
      markHeroAsDailyFocus(document);
      hero.dataset.recommendationMode = reason;
      hero.dataset.recommendationCount = String(candidates.length);
      return true;
    }

    hero.dataset.recommendationMode = reason;
    hero.dataset.recommendationCount = "0";
    return false;
  }

  async function emergencyRefresh() {
    if (generalHeroFallback("existing-or-local-recovery")) return true;
    if (typeof window.TRRB_refreshHomeLive === "function") {
      return window.TRRB_refreshHomeLive({ forceRender: true });
    }
    return false;
  }

  async function fetchHomepageFocus(force = false) {
    if (!force && Date.now() - lastFocusAt < FOCUS_CACHE_MS) return false;
    if (focusPromise) return focusPromise;

    focusPromise = (async () => {
      try {
        const response = await fetch(`/.netlify/functions/public-home-focus?_=${Date.now()}`, {
          cache: "no-store",
          headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error(`今日要闻接口 ${response.status}`);
        const payload = await response.json();
        const focus = (Array.isArray(payload?.articles) ? payload.articles : [])
          .map(normalize)
          .filter((item) => item.id && item.title && (item.image || item.homepage_pin?.active))
          .filter((item) => window.TRRBEditorialPolicy?.focusEligible(item));

        const hero = document.getElementById("hero");
        if (!hero) return false;

        // The dedicated focus feed is authoritative. Replace any provisional
        // homepage hero so general or China-news fallbacks cannot leak into 今日要闻.
        if (focus.length && typeof window.renderHeroCarousel === "function") {
          window.renderHeroCarousel(focus.slice(0, 5));
          markHeroAsDailyFocus(document);
          hero.dataset.recommendationMode = "us-politics-or-editor-focus";
          hero.dataset.recommendationCount = String(focus.length);
          lastFocusAt = Date.now();
          return true;
        }

        lastFocusAt = Date.now();
        hero.innerHTML = '<div class="hero-focus-empty" role="status">今日暂无符合条件的美国时政要闻</div>';
        hero.dataset.recommendationMode = "focus-empty";
        hero.dataset.recommendationCount = "0";
        return false;
      } catch (error) {
        console.warn("今日要闻增强暂不可用：", error);
        return generalHeroFallback("focus-error-us-politics-recovery");
      } finally {
        focusPromise = null;
      }
    })();

    return focusPromise;
  }

  function enhanceOnce() {
    if (enhanced) return true;
    const current = Array.isArray(window.TRRB_LAST_HOME_ARTICLES) ? window.TRRB_LAST_HOME_ARTICLES : [];
    if (!current.length) return false;
    enhanced = true;
    removeRetiredPeopleSurface(document);
    removeImportantNewsNavigation(document);
    markHeroAsDailyFocus(document);
    if (document.documentElement.dataset.homeFocusAtomic !== "true") fetchHomepageFocus(true);
    document.documentElement.dataset.homeEnhancementsStable = "true";
    return true;
  }

  function waitForInitialRender() {
    const started = Date.now();
    const tick = () => {
      if (enhanceOnce()) return;
      if (Date.now() - started > 3600) {
        emergencyRefresh().finally(() => {
          enhanceOnce();
          document.documentElement.dataset.homeEnhancementsStable = "true";
        });
        return;
      }
      window.setTimeout(tick, 80);
    };
    tick();
  }

  window.TRRB_HOME_LIVE_COMPAT_SHIM = true;
  window.TRRB_refreshHomeLegacyCompat = emergencyRefresh;
  window.TRRB_refreshHomepageFocus = fetchHomepageFocus;
  window.TRRB_renderMixed24hRank = (articles) => window.TRRB_render24hRank?.(articles);

  window.addEventListener("storage", (event) => {
    if (event.key === "trrb-home-pins-updated") fetchHomepageFocus(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) fetchHomepageFocus(true);
  });

  function boot() {
    removeRetiredPeopleSurface(document);
    removeImportantNewsNavigation(document);
    waitForInitialRender();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
