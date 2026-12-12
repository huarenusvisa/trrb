const crypto = require('node:crypto');
const { rest } = require('./_shared/supabase-admin');

const origin = 'https://trrb.net';
const callback = origin + '/';
const scope = ['users.read', 'tweet.read', 'tweet.write', 'media.write', 'offline.access'];
const cookieName = '__Host-trrb_x_consent';
const cookieOptions = '; Path=/; Secure; HttpOnly; SameSite=Lax';
const noStore = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'Content-Type': 'text/plain; charset=utf-8' };
const random = () => crypto.randomBytes(32).toString('base64url');
const digest = value => crypto.createHash('sha256').update(value).digest('base64url');
const rpc = (name, body) => rest('rpc/' + name, { method: 'POST', body, timeoutMs: 10000 });

function signature(client, data) {
  return crypto.createHmac('sha256', client.client_secret).update('trrb-x-consent:' + data).digest('base64url');
}

exports.handler = async event => {
  const reply = (statusCode, body, headers = {}) => ({ statusCode, body, headers: { ...noStore, ...headers } });
  if (event.httpMethod !== 'GET' || event.headers.host !== 'trrb.net') return reply(404, 'Not found');
  const query = event.queryStringParameters || {};
  const clear = { 'Set-Cookie': cookieName + '=; Max-Age=0' + cookieOptions };
  try {
    if (query.error) return reply(400, 'X 授权没有完成。你可以关闭本页。', clear);
    const client = await rpc('social_x_oauth_client', {});
    if (!client?.client_id || !client?.client_secret) return reply(503, '授权服务准备中。');
    if (!query.state && !query.code) {
      const verifier = random();
      const state = 'trrbx-' + random();
      const data = [state, verifier, Date.now()].join('.');
      const link = new URL('https://x.com/i/oauth2/authorize');
      link.search = new URLSearchParams({ response_type: 'code', client_id: client.client_id,
        redirect_uri: callback, scope: scope.join(' '), state, code_challenge: digest(verifier),
        code_challenge_method: 'S256' }).toString();
      return reply(302, '', { Location: link.href, 'Set-Cookie': cookieName + '=' + data + '.' + signature(client, data) + '; Max-Age=600' + cookieOptions });
    }
    const cookies = (event.headers.cookie || '').split(';').map(s => s.trim());
    const value = cookies.find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1) || '';
    const [state, verifier, time, mac] = value.split('.');
    const data = [state, verifier, time].join('.');
    if (!query.code || state !== query.state || !mac || mac !== signature(client, data) ||
        !Number.isFinite(Number(time)) || Math.abs(Date.now() - Number(time)) > 600000) {
      return reply(400, '授权链接已过期或浏览器已切换，请从原入口重新开始。', clear);
    }
    const token = await fetch('https://api.x.com/2/oauth2/token', { method: 'POST',
      signal: AbortSignal.timeout(12000), headers: { Authorization: 'Basic ' + Buffer.from(client.client_id + ':' + client.client_secret).toString('base64') },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: query.code,
        redirect_uri: callback, code_verifier: verifier }) });
    if (!token.ok) return reply(502, 'X 未接受此次授权。请告知编辑后台 HTTP ' + token.status + '。', clear);
    const result = await token.json();
    if (!result.access_token || !result.refresh_token || !Number.isFinite(result.expires_in) ||
        !scope.every(s => (result.scope || '').split(' ').includes(s))) {
      return reply(403, 'X 返回的授权缺少发布、图片上传或续期权限。', clear);
    }
    const user = await fetch('https://api.x.com/2/users/me', { signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + result.access_token } });
    if (!user.ok) return reply(502, 'X 账号核验失败。', clear);
    if ((await user.json()).data?.username?.toLowerCase() !== 'tangrenribao') return reply(403, '请使用 @tangrenribao 授权。', clear);
    await rpc('social_x_save_tokens', { payload: { identity: 'web:' + client.client_id, access_token: result.access_token,
      refresh_token: result.refresh_token, expires_at: Date.now()/1000 + result.expires_in } });
    await rest('social_sync_start', { method:'POST', body:{platform:'x'}, prefer:'resolution=ignore-duplicates,return=minimal' });
    return reply(200, '@tangrenribao 已成功授权。唐人日报新稿将由定时任务发布，你可以关闭本页。', clear);
  } catch {
    return reply(503, '暂时无法完成 X 授权，请稍后从原入口重试。', clear);
  }
};
