// PLAYSPINGOLF store server (Cloudflare Worker).
// Serves the game from ./public and handles real-money checkout through Stripe.
// Secret needed: STRIPE_KEY (a Stripe secret or restricted key). Set it in the Cloudflare dashboard.

// Prices in US cents. If you change a price here, change the label in the game too (PACKS / PASSPLUS in the game code).
const SKUS = {
  tok500: { name: '500 Tokens', cents: 99 },
  tok1400: { name: '1,400 Tokens', cents: 299 },
  tok3200: { name: '3,200 Tokens', cents: 599 },
  tok8500: { name: '8,500 Tokens', cents: 1299 },
  passplus: { name: 'PLAYSPINGOLF Fairway Pass Plus', cents: 799 },
};
const UID_RE = /^p[a-z0-9]{12,30}$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const stripe = (env, path, init = {}) => fetch('https://api.stripe.com/v1' + path, { ...init, headers: { authorization: 'Bearer ' + env.STRIPE_KEY, ...(init.headers || {}) } });

const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sign = async (secret, msg) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return b64u(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))).slice(0, 24); };
const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (url.pathname === '/api/config') {
        if (!env.STRIPE_KEY) return json({ ok: false, why: 'payments not configured' });
        return json({ ok: true, test: /^(sk|rk)_test_/.test(env.STRIPE_KEY) });
      }
      // ---- Owner tools (need the ADMIN_KEY secret) ----
      if (url.pathname === '/api/admin' && req.method === 'POST') {
        if (!env.ADMIN_KEY) return json({ error: 'admin not set up yet (add the ADMIN_KEY secret)' }, 503);
        const b = await req.json().catch(() => ({}));
        if (!same(b.key || '', env.ADMIN_KEY)) return json({ error: 'wrong admin key' }, 403);
        // Optional extra lock: set OWNER_UID to your Player ID and only that Player ID can use the owner tools.
        const ownerId = String(b.owner != null ? b.owner : (b.act === 'gift' ? '' : (b.uid || '')));
        if (env.OWNER_UID && ownerId !== String(env.OWNER_UID)) return json({ error: 'this Player ID is not the owner' }, 403);
        if (b.act === 'verify') return json({ ok: true, uidLock: !!env.OWNER_UID, kv: !!env.BANS });
        if (b.act === 'modtoken') { // short-lived pass that other players' games accept as "this is the owner"
          const exp = Date.now() + 3 * 3600 * 1000, nonce = b64u(crypto.getRandomValues(new Uint8Array(6))), body = ['m', exp, nonce].join('.');
          return json({ token: b64u(new TextEncoder().encode(body)) + '~' + await sign(env.ADMIN_KEY, 'mod:' + body), exp });
        }
        if (b.act === 'ban' || b.act === 'unban' || b.act === 'banlist') { // global ban list (needs the optional BANS KV binding)
          if (!env.BANS) return json({ error: 'no ban list storage yet (bind a KV namespace named BANS)', kv: false }, 503);
          if (b.act === 'banlist') { const l = await env.BANS.list({ prefix: 'b:' }); const out = []; for (const k of l.keys) { try { out.push({ did: k.name.slice(2), ...(JSON.parse(await env.BANS.get(k.name)) || {}) }); } catch (e) { } } return json({ bans: out }); }
          const did = String(b.did || ''); if (!/^[a-z0-9]{6,24}$/.test(did)) return json({ error: 'bad device id' }, 400);
          if (b.act === 'ban') await env.BANS.put('b:' + did, JSON.stringify({ name: String(b.name || '').slice(0, 20), t: Date.now() })); else await env.BANS.delete('b:' + did);
          return json({ ok: true });
        }
        if (b.act === 'gift') {
          const uid = String(b.uid || ''), tokens = Math.floor(Number(b.tokens) || 0), plus = !!b.plus, lv = Math.floor(Number(b.lv) || 0);
          if (!UID_RE.test(uid)) return json({ error: 'that does not look like a Player ID' }, 400);
          if (tokens < 0 || tokens > 1000000) return json({ error: 'tokens must be 0 to 1,000,000' }, 400);
          if (lv < 0 || lv > 450) return json({ error: 'levels must be 0 to 450' }, 400);
          if (!tokens && !plus && !lv) return json({ error: 'pick tokens, Pass levels and/or Pass Plus' }, 400);
          const nonce = b64u(crypto.getRandomValues(new Uint8Array(6)));
          const body = [uid, tokens, plus ? 1 : 0, lv, nonce].join('.');
          return json({ code: b64u(new TextEncoder().encode(body)) + '~' + await sign(env.ADMIN_KEY, body) });
        }
        return json({ error: 'unknown action' }, 400);
      }
      if (url.pathname === '/api/modcheck') { // does this pass belong to the owner? (used by other players' games)
        if (!env.ADMIN_KEY) return json({ ok: false });
        const [enc, sig] = (url.searchParams.get('t') || '').split('~'); let body = '';
        try { body = new TextDecoder().decode(unb64u(enc || '')); } catch (e) { return json({ ok: false }); }
        const [m, exp] = body.split('.');
        return json({ ok: m === 'm' && Number(exp) > Date.now() && !!sig && same(sig, await sign(env.ADMIN_KEY, 'mod:' + body)) });
      }
      if (url.pathname === '/api/isbanned') {
        const did = url.searchParams.get('did') || ''; if (!env.BANS || !/^[a-z0-9]{6,24}$/.test(did)) return json({ banned: false });
        return json({ banned: (await env.BANS.get('b:' + did)) !== null });
      }
      if (url.pathname === '/api/redeem') {
        if (!env.ADMIN_KEY) return json({ error: 'gift codes are not set up yet' }, 503);
        const uid = url.searchParams.get('uid') || '', code = (url.searchParams.get('code') || '').trim();
        if (!UID_RE.test(uid)) return json({ error: 'bad player id' }, 400);
        const [enc, sig] = code.split('~');
        let body = '';
        try { body = new TextDecoder().decode(unb64u(enc || '')); } catch (e) { return json({ error: 'invalid gift code' }, 400); }
        if (!sig || !same(sig, await sign(env.ADMIN_KEY, body))) return json({ error: 'invalid gift code' }, 400);
        const parts = body.split('.'), u = parts[0], t = parts[1], p = parts[2], lv = parts.length >= 5 ? parts[3] : '0', n = parts[parts.length - 1];
        if (u !== uid) return json({ error: 'this gift code is for a different Player ID' }, 403);
        return json({ purchases: [{ id: 'gift-' + n, sku: 'gift', tokens: Number(t) || 0, plus: p === '1', lv: Math.min(450, Number(lv) || 0) }] });
      }
      if (!env.STRIPE_KEY) return json({ error: 'payments not configured' }, 503);
      if (url.pathname === '/api/checkout' && req.method === 'POST') {
        const b = await req.json().catch(() => ({}));
        const sku = SKUS[b.sku], uid = String(b.uid || '');
        if (!sku) return json({ error: 'unknown item' }, 400);
        if (!UID_RE.test(uid)) return json({ error: 'bad player id' }, 400);
        const home = url.origin + '/';
        const f = new URLSearchParams({
          mode: 'payment', success_url: home + '?paid=1&sid={CHECKOUT_SESSION_ID}', cancel_url: home,
          'managed_payments[enabled]': 'false',
          'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'usd',
          'line_items[0][price_data][unit_amount]': String(sku.cents), 'line_items[0][price_data][product_data][name]': sku.name,
          'payment_intent_data[metadata][uid]': uid, 'payment_intent_data[metadata][sku]': b.sku, 'metadata[uid]': uid, 'metadata[sku]': b.sku,
        });
        const r = await stripe(env, '/checkout/sessions', { method: 'POST', body: f, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
        const j = await r.json();
        if (!r.ok || !j.url) return json({ error: (j.error && j.error.message) || 'Stripe error' }, 502);
        return json({ url: j.url });
      }
      if (url.pathname === '/api/claim') {
        const uid = url.searchParams.get('uid') || '';
        if (!UID_RE.test(uid)) return json({ error: 'bad player id' }, 400);
        const q = `metadata['uid']:'${uid}' AND status:'succeeded'`;
        const r = await stripe(env, '/payment_intents/search?limit=100&query=' + encodeURIComponent(q));
        const j = await r.json();
        if (!r.ok) return json({ error: (j.error && j.error.message) || 'Stripe error' }, 502);
        let purchases = (j.data || []).filter(p => p.metadata && p.metadata.uid === uid && SKUS[p.metadata.sku] && !(p.amount_received === 0)).map(p => ({ id: p.id, sku: p.metadata.sku }));
        // Look up the exact checkout session too: it is available instantly, unlike the search index.
        const sid = url.searchParams.get('sid') || '';
        if (/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) {
          const sr = await stripe(env, '/checkout/sessions/' + sid);
          const s = await sr.json();
          if (sr.ok && s.payment_status === 'paid' && s.metadata && s.metadata.uid === uid && SKUS[s.metadata.sku] && s.payment_intent && !purchases.some(p => p.id === s.payment_intent)) purchases.push({ id: s.payment_intent, sku: s.metadata.sku });
        }
        return json({ purchases });
      }
      return json({ error: 'not found' }, 404);
    } catch (e) { return json({ error: 'server error' }, 500); }
  },
};
