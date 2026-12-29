// Smart Calculator helper (Cloudflare Worker).
// Renews Google Drive access so people sign in once. It keeps no data and never sees anyone's history.
// Needs one secret in Cloudflare settings: GOOGLE_CLIENT_SECRET. Never write it in this file.
const APP_ORIGIN = 'https://swamymekala1111.github.io';
const REDIRECT_URI = APP_ORIGIN + '/my-first-project/';
const CLIENT_ID = '642388052377-133oumm1bdtsdgv68qgrchbr1j3o7rqg.apps.googleusercontent.com';

const reply = (status, body) => new Response(body === null ? null : JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Vary': 'Origin',
    'Access-Control-Allow-Origin': APP_ORIGIN, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400'
  }
});
const text = v => typeof v === 'string' && v.length > 0 && v.length < 2048;

export default {
  async fetch(request, env) {
    if (request.method === 'GET') return reply(200, { helper: 'Smart Calculator', ready: !!env.GOOGLE_CLIENT_SECRET });
    if (request.headers.get('Origin') !== APP_ORIGIN) return reply(403, { error: 'not_allowed' });
    if (request.method === 'OPTIONS') return reply(204, null);
    if (request.method !== 'POST') return reply(405, { error: 'not_allowed' });

    let body; try { body = JSON.parse((await request.text()).slice(0, 8192)); } catch { return reply(400, { error: 'bad_request' }); }
    const path = new URL(request.url).pathname, form = new URLSearchParams({ client_id: CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET || '' });
    if (path === '/start' && text(body?.code) && text(body?.verifier)) {
      form.set('grant_type', 'authorization_code'); form.set('code', body.code); form.set('code_verifier', body.verifier); form.set('redirect_uri', REDIRECT_URI);
    } else if (path === '/renew' && text(body?.key)) {
      form.set('grant_type', 'refresh_token'); form.set('refresh_token', body.key);
    } else return reply(400, { error: 'bad_request' });

    let res, data;
    try { res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: form }); data = await res.json(); }
    catch { return reply(502, { error: 'google_unreachable' }); }
    if (data.error === 'invalid_grant') return reply(401, { error: 'sign_in_again' });
    if (!res.ok) return reply(502, { error: data.error || 'google_error' });
    return reply(200, { access: data.access_token, expires: data.expires_in, key: data.refresh_token });
  }
};
