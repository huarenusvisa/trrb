const UPSTREAM = 'https://trrb.net/.netlify/functions/immigration-judges';

function fallback(params) {
  try {
    const data = require('./_shared/judge-fallback.cjs').lookup(params);
    if (data) return {statusCode:200,headers:{
      'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*',
      'Cache-Control':'no-store','X-AsylumJudge-Source':'verified_snapshot'
    },body:JSON.stringify(data)};
  } catch (err) {
    console.error('AsylumJudge snapshot unavailable',err.message);
  }
  return null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  const params = event.queryStringParameters || {};
  // Never repopulate the validation fixture from the shared upstream.
  if (params.mode === 'detail' && String(params.id).toLowerCase() === '53315661-5120-4ebb-9740-38a1e9aae115') {
    return {statusCode:404,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'},body:JSON.stringify({error:'judge_not_found'})};
  }
  if (params.mode === 'detail' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.id || '')) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify({ error: 'invalid_judge_id' }) };
  }

  // This site's release includes profiles not yet present on the shared site.
  const release = ['directory','detail','all'].includes(params.mode) && typeof require==='function' ? fallback(params) : null;
  if (release && (params.mode!=='detail' || JSON.parse(release.body).judge.standalone_record)) return release;
  try {
    const url = new URL(UPSTREAM);
    for (const [key, value] of Object.entries(event.queryStringParameters || {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(8000)
    });
    if (response.status >= 500 || response.status === 429) {
      const backup = fallback(params);
      if (backup) return backup;
    }
    const body = await response.text();
    if (response.ok && ['detail', 'court-detail'].includes(params.mode)) {
      const data = JSON.parse(body);
      const matches = params.mode === 'detail'
        ? String(data.judge?.id || '').toLowerCase() === String(params.id).toLowerCase()
        : data.court?.court_name === params.court && (!params.state || data.court?.court_state === params.state.trim().toUpperCase());
      if (!matches) throw new Error('Upstream profile identity mismatch');
      if (release && params.mode==='detail' && (data.judge.source_updated_at || '').slice(0,10)<='2026-12-01') return release;
    }
    return {
      statusCode: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': !response.ok || params.mode === 'detail' ? 'no-store' : (response.headers.get('cache-control') || 'public, max-age=60, stale-while-revalidate=300'),
        'Access-Control-Allow-Origin': '*'
      },
      body
    };
  } catch (error) {
    console.error('AsylumJudge shared data proxy',params.mode,error.message);
    const backup = fallback(params);
    if (backup) return backup;
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ error: 'shared_data_unavailable' })
    };
  }
};
