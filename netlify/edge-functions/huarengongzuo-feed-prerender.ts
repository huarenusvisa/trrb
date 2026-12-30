const ORIGIN = 'https://huarengongzuo.com';
export const config = { path: ['/', '/jobs/'] };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

// The same public search function used by the app enforces expiry, moderation,
// deletion and contact visibility. No employer IDs or private fields are rendered.
export default async (request: Request, context: any) => {
  const url = new URL(request.url);
  if (url.hostname !== 'huarengongzuo.com' || !['GET','HEAD'].includes(request.method)) return context.next();
  if ([...url.searchParams.keys()].some(k => ['q','place','category','zip','employment','salary'].includes(k))) return context.next();
  const response = await context.next();
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return response;
  const base = (Netlify.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const key = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !key) return response;
  try {
    const feed = await fetch(`${base}/rest/v1/rpc/search_public_job_feed`, {
      method: 'POST', signal: AbortSignal.timeout(3000), cache: 'no-store',
      headers: {apikey:key, Authorization:`Bearer ${key}`, 'Content-Type':'application/json'},
      body: JSON.stringify({p_options:{limit:12,offset:0}})
    });
    if (!feed.ok) return response;
    const rows = await feed.json();
    if (!Array.isArray(rows) || !rows.length) return response;
    const jobs = rows.filter(j => /^[0-9a-f-]{36}$/i.test(j.id) && j.title).slice(0,12);
    const cards = jobs.map(j => `<article class="job-card" data-hg-ssr><div><h3 data-i18n-skip><a href="/jobs/listing.html?id=${encodeURIComponent(j.id)}">${esc(j.title)}</a></h3><p class="job-meta" data-i18n-skip>${esc([j.neighborhood,j.city,j.state_code].filter(Boolean).join(' · '))}</p><a class="job-preview-hint" href="/jobs/listing.html?id=${encodeURIComponent(j.id)}">查看岗位与联系方式</a></div></article>`).join('');
    let html = await response.text();
    html = html.replace(/(<div id="jobs-list"[^>]*>)<div class="loading">[^<]*<\/div>(<\/div>)/, (_match, before, after) => before + cards + after)
      .replace(/(<section id="jobs-results"[^>]*>)(<\/section>)/, (_match, before, after) => before + cards + after);
    const headers = new Headers(response.headers);
    headers.delete('content-length'); headers.delete('etag');
    headers.set('x-hg-feed-prerender', String(jobs.length));
    headers.set('cache-control','public, max-age=30, must-revalidate');
    headers.set('link', `<${ORIGIN}${url.pathname}>; rel="canonical"`);
    return new Response(request.method === 'HEAD' ? null : html, {status:response.status,headers});
  } catch { return response; }
};
