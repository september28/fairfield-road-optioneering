// Short links for the Fairfield Road optioneering tool.
//   POST /s        body: a packed layout ("z.<base64url>")  ->  { "id": "k7f2qpx" }
//   GET  /s/<id>   ->  the packed layout, as plain text
// Layouts are stored in Workers KV and never change. The same layout always gets the same id.

const ALLOWED_ORIGINS = [
  'https://september28.github.io',
  'http://127.0.0.1:8767',
  'http://localhost:8767',
];
const MAX_BYTES = 200_000;                         // a large multi-option layout is ~10 KB
const ID_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no 0/o, 1/l/i, to read aloud safely
const ID_LEN = 7;

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}
const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LEN));
  return Array.from(bytes, b => ID_CHARS[b % ID_CHARS.length]).join('');
}
async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (request.method === 'POST' && url.pathname === '/s') {
      if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'Not allowed from this site' }, 403, cors);
      const body = await request.text();
      if (body.length > MAX_BYTES || !/^[zj]\.[A-Za-z0-9_-]+$/.test(body)) return json({ error: 'Not a layout' }, 400, cors);

      const hashKey = 'h:' + await sha256(body);
      const existing = await env.SHARES.get(hashKey);
      if (existing) return json({ id: existing }, 200, cors);

      for (let i = 0; i < 5; i++) {
        const id = randomId();
        if (await env.SHARES.get('s:' + id)) continue;
        await env.SHARES.put('s:' + id, body, { metadata: { created: new Date().toISOString() } });
        await env.SHARES.put(hashKey, id);
        return json({ id }, 201, cors);
      }
      return json({ error: 'Try again' }, 503, cors);
    }

    const m = url.pathname.match(/^\/s\/([a-z0-9]{4,16})$/);
    if (request.method === 'GET' && m) {
      const value = await env.SHARES.get('s:' + m[1]);
      if (!value) return json({ error: 'No layout with that link' }, 404, cors);
      return new Response(value, { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }

    return json({ error: 'Not found' }, 404, cors);
  },
};
