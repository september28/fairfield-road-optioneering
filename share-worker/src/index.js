// Short links for the Fairfield Road optioneering tool.
//   POST /s        body: a packed layout ("z.<base64url>")  ->  { "id": "k7f2qpx" }
//   GET  /s/<id>   ->  the packed layout, as plain text
//   POST /p        body: an architect's plan image (WebP, PNG or JPEG)  ->  { "id": "<24 hex>" }
//   GET  /p/<id>   ->  the image
// Everything is stored in Workers KV and never changes. The same layout or image always gets the same id.

const ALLOWED_ORIGINS = [
  'https://september28.github.io',
  'http://127.0.0.1:8767',
  'http://localhost:8767',
];
const MAX_BYTES = 200_000;                         // a large multi-option layout is ~10 KB
const MAX_PLAN_BYTES = 8_000_000;                  // a cropped site plan at 3200 px is ~0.5–2 MB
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
async function sha256(data) {
  const d = await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data);
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('');
}
// Only real images are kept: the declared type must match the file's own signature.
function imageType(buf, declared) {
  const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
  const ascii = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  const sniffed = ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP' ? 'image/webp'
    : b[0] === 0x89 && ascii(1, 3) === 'PNG' ? 'image/png'
    : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : null;
  return sniffed && sniffed === declared ? sniffed : null;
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

    if (request.method === 'POST' && url.pathname === '/p') {
      if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'Not allowed from this site' }, 403, cors);
      const declared = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (+(request.headers.get('Content-Length') || 0) > MAX_PLAN_BYTES) return json({ error: 'Image too large' }, 413, cors);
      const buf = await request.arrayBuffer();
      if (buf.byteLength > MAX_PLAN_BYTES) return json({ error: 'Image too large' }, 413, cors);
      const type = buf.byteLength ? imageType(buf, declared) : null;
      if (!type) return json({ error: 'Not an image' }, 400, cors);

      const id = (await sha256(buf)).slice(0, 24);
      const existing = await env.SHARES.get('p:' + id, 'stream');
      if (existing) { await existing.cancel(); return json({ id }, 200, cors); }
      await env.SHARES.put('p:' + id, buf, { metadata: { type, created: new Date().toISOString() } });
      return json({ id }, 201, cors);
    }

    const m = url.pathname.match(/^\/s\/([a-z0-9]{4,16})$/);
    if (request.method === 'GET' && m) {
      const value = await env.SHARES.get('s:' + m[1]);
      if (!value) return json({ error: 'No layout with that link' }, 404, cors);
      return new Response(value, { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }

    const p = url.pathname.match(/^\/p\/([a-f0-9]{24})$/);
    if (request.method === 'GET' && p) {
      const { value, metadata } = await env.SHARES.getWithMetadata('p:' + p[1], 'arrayBuffer');
      if (!value) return json({ error: 'No plan with that id' }, 404, cors);
      return new Response(value, { headers: { ...cors, 'Content-Type': (metadata && metadata.type) || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }

    return json({ error: 'Not found' }, 404, cors);
  },
};
