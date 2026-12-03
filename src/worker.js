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

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (url.pathname === '/api/config') {
        if (!env.STRIPE_KEY) return json({ ok: false, why: 'payments not configured' });
        return json({ ok: true, test: /^(sk|rk)_test_/.test(env.STRIPE_KEY) });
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
