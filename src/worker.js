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

// ---- live settings (announcements, events, sale, maintenance, gift for everyone), stored in the BANS KV under key 'cfg' ----
const CFG0 = { ann: { id: '', text: '', kind: 'info', until: 0 }, tokMult: 1, sale: 0, maint: { on: false, msg: '' }, motd: '', gift: null, verT: 0, ver: 0 };
const getCfg = async (env) => { if (!env.BANS) return { ...CFG0 }; try { const v = JSON.parse((await env.BANS.get('cfg')) || 'null'); return { ...CFG0, ...(v || {}), ann: { ...CFG0.ann, ...((v || {}).ann || {}) }, maint: { ...CFG0.maint, ...((v || {}).maint || {}) } }; } catch (e) { return { ...CFG0 }; } };
const audit = async (env, what) => { if (!env.BANS) return; try { const l = JSON.parse((await env.BANS.get('audit')) || '[]'); l.unshift({ t: Date.now(), w: String(what).slice(0, 200) }); await env.BANS.put('audit', JSON.stringify(l.slice(0, 100))); } catch (e) { } };
const nonce = () => b64u(crypto.getRandomValues(new Uint8Array(6)));
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v) || 0)));
// validate a gift: tokens, Pass levels, Pass XP, Pass Plus, one club/apparel id, one course id
const cleanGift = (g) => {
  g = g || {}; const o = { tokens: num(g.tokens, 0, 1000000), lv: num(g.lv, 0, 450), xp: num(g.xp, 0, 1000000), plus: !!g.plus, item: /^[A-Za-z0-9:_]{1,40}$/.test(String(g.item || '')) ? String(g.item) : '', course: /^[a-z0-9_-]{1,30}$/.test(String(g.course || '')) ? String(g.course) : '', note: String(g.note || '').replace(/[<>]/g, '').slice(0, 80) };
  o.empty = !(o.tokens || o.lv || o.xp || o.plus || o.item || o.course); return o;
};
const gentry = (g) => { const { empty, ...r } = g; return r; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (url.pathname === '/api/live') { // what every game reads on start: announcement, events, sale, maintenance, gift for everyone
        const c = await getCfg(env), now = Date.now(), live = (x) => x && x.text && (!x.until || x.until > now);
        return json({ ok: true, ann: live(c.ann) ? c.ann : null, tokMult: c.tokMult, sale: c.sale, maint: c.maint && c.maint.on ? c.maint : null, motd: c.motd || '', gift: c.gift && (!c.gift.until || c.gift.until > now) ? c.gift : null, verT: c.verT || 0, ver: c.ver || 0, t: now });
      }
      if (url.pathname === '/api/inbox') { // gifts the owner sent straight to one Player ID
        const uid = url.searchParams.get('uid') || ''; if (!UID_RE.test(uid) || !env.BANS) return json({ gifts: [] });
        let list = []; try { list = JSON.parse((await env.BANS.get('in:' + uid)) || '[]'); } catch (e) { }
        const ack = (url.searchParams.get('ack') || '').split(',').filter(Boolean);
        if (ack.length) { list = list.filter(g => !ack.includes(g.id)); if (list.length) await env.BANS.put('in:' + uid, JSON.stringify(list), { expirationTtl: 60 * 86400 }); else await env.BANS.delete('in:' + uid); return json({ ok: true }); }
        return json({ gifts: list.slice(0, 20) });
      }
      if (url.pathname === '/api/config') {
        if (!env.STRIPE_KEY) return json({ ok: false, why: 'payments not configured' });
        return json({ ok: true, test: /^(sk|rk)_test_/.test(env.STRIPE_KEY) });
      }
      // ---- Owner tools (need the ADMIN_KEY secret) ----
      if (url.pathname === '/api/admin' && req.method === 'POST') {
        if (!env.ADMIN_KEY) return json({ error: 'admin not set up yet (add the ADMIN_KEY secret)' }, 503);
        const b = await req.json().catch(() => ({}));
        const ip = req.headers.get('cf-connecting-ip') || 'x', fk = 'fail:' + ip.replace(/[^a-zA-Z0-9:.]/g, '').slice(0, 45);
        if (env.BANS) { const n = Number(await env.BANS.get(fk)) || 0; if (n >= 10) return json({ error: 'too many wrong keys, wait 15 minutes' }, 429); }
        if (!same(b.key || '', env.ADMIN_KEY)) { if (env.BANS) { try { await env.BANS.put(fk, String((Number(await env.BANS.get(fk)) || 0) + 1), { expirationTtl: 900 }); } catch (e) { } } return json({ error: 'wrong admin key' }, 403); }
        // Optional extra lock: set OWNER_UID to your Player ID and only that Player ID can use the owner tools.
        const ownerId = String(b.owner != null ? b.owner : (b.act === 'gift' ? '' : (b.uid || '')));
        if (env.OWNER_UID && ownerId !== String(env.OWNER_UID)) return json({ error: 'this Player ID is not the owner' }, 403);
        if (b.act === 'verify') return json({ ok: true, uidLock: !!env.OWNER_UID, kv: !!env.BANS });
        if (b.act === 'overview') {
          const cfg = await getCfg(env); let bans = 0, pending = 0, log = [];
          if (env.BANS) { try { bans = (await env.BANS.list({ prefix: 'b:' })).keys.length; pending = (await env.BANS.list({ prefix: 'in:' })).keys.length; log = JSON.parse((await env.BANS.get('audit')) || '[]'); } catch (e) { } }
          return json({ ok: true, uidLock: !!env.OWNER_UID, kv: !!env.BANS, stripe: !env.STRIPE_KEY ? 'off' : /^(sk|rk)_test_/.test(env.STRIPE_KEY) ? 'test' : 'live', cfg, bans, pending, audit: log.slice(0, 40), now: Date.now() });
        }
        if (b.act === 'cfgset') {
          if (!env.BANS) return json({ error: 'live settings need the BANS KV binding' }, 503);
          const cur = await getCfg(env), c = b.cfg || {}, now = Date.now(), notes = [];
          if (c.ann) { if (c.ann.clear || !String(c.ann.text || '').trim()) { cur.ann = { ...CFG0.ann }; notes.push('announcement cleared'); } else { const mins = num(c.ann.minutes, 0, 60 * 24 * 30); cur.ann = { id: nonce(), text: String(c.ann.text).replace(/[<>]/g, '').slice(0, 200), kind: ['info', 'event', 'warn'].includes(c.ann.kind) ? c.ann.kind : 'info', until: mins ? now + mins * 60000 : 0 }; notes.push('announcement: ' + cur.ann.text.slice(0, 60)); } }
          if (c.tokMult != null) { cur.tokMult = Math.round(Math.min(10, Math.max(.5, Number(c.tokMult) || 1)) * 100) / 100; notes.push('token multiplier x' + cur.tokMult); }
          if (c.sale != null) { cur.sale = num(c.sale, 0, 90); notes.push('shop sale ' + cur.sale + '%'); }
          if (c.maint) { cur.maint = { on: !!c.maint.on, msg: String(c.maint.msg || '').replace(/[<>]/g, '').slice(0, 200) }; notes.push('maintenance ' + (cur.maint.on ? 'ON' : 'off')); }
          if (c.push) { cur.verT = now; cur.ver = Math.max(0, Math.floor(Number(c.ver) || 0)); notes.push('pushed the new version to everyone'); }
          if (c.motd != null) { cur.motd = String(c.motd).replace(/[<>]/g, '').slice(0, 120); notes.push('message of the day'); }
          if (c.gift) { if (c.gift.clear) { cur.gift = null; notes.push('gift for everyone removed'); } else { const g = cleanGift(c.gift); if (g.empty) return json({ error: 'pick something to gift' }, 400); const mins = num(c.gift.minutes, 0, 60 * 24 * 90); cur.gift = { id: 'g' + nonce(), ...gentry(g), text: g.note || 'A gift from the owner', until: mins ? now + mins * 60000 : 0 }; notes.push('gift for everyone'); } }
          await env.BANS.put('cfg', JSON.stringify(cur)); await audit(env, 'settings: ' + notes.join(', '));
          return json({ ok: true, cfg: cur });
        }
        if (b.act === 'inboxadd' || b.act === 'inboxlist' || b.act === 'inboxdel') {
          if (!env.BANS) return json({ error: 'direct gifts need the BANS KV binding' }, 503);
          const uid = String(b.uid || ''); if (!UID_RE.test(uid)) return json({ error: 'that does not look like a Player ID' }, 400);
          let list = []; try { list = JSON.parse((await env.BANS.get('in:' + uid)) || '[]'); } catch (e) { }
          if (b.act === 'inboxlist') return json({ gifts: list });
          if (b.act === 'inboxdel') { list = list.filter(g => g.id !== b.id); if (list.length) await env.BANS.put('in:' + uid, JSON.stringify(list), { expirationTtl: 60 * 86400 }); else await env.BANS.delete('in:' + uid); await audit(env, 'removed a pending gift for ' + uid.slice(0, 8) + '…'); return json({ ok: true, gifts: list }); }
          const g = cleanGift(b.gift); if (g.empty) return json({ error: 'pick something to gift' }, 400); if (list.length >= 20) return json({ error: 'that player already has 20 gifts waiting' }, 400);
          list.push({ id: 'i' + nonce(), t: Date.now(), ...gentry(g) }); await env.BANS.put('in:' + uid, JSON.stringify(list), { expirationTtl: 60 * 86400 });
          await audit(env, 'gift sent to ' + uid.slice(0, 8) + '…: ' + [g.tokens && g.tokens + ' tokens', g.lv && g.lv + ' levels', g.xp && g.xp + ' xp', g.plus && 'Pass Plus', g.item, g.course].filter(Boolean).join(', '));
          return json({ ok: true, gifts: list });
        }
        if (b.act === 'modtoken') { // short-lived pass that other players' games accept as "this is the owner"
          const exp = Date.now() + 3 * 3600 * 1000, nonce = b64u(crypto.getRandomValues(new Uint8Array(6))), body = ['m', exp, nonce].join('.');
          return json({ token: b64u(new TextEncoder().encode(body)) + '~' + await sign(env.ADMIN_KEY, 'mod:' + body), exp });
        }
        if (b.act === 'ban' || b.act === 'unban' || b.act === 'banlist') { // global ban list (needs the optional BANS KV binding)
          if (!env.BANS) return json({ error: 'no ban list storage yet (bind a KV namespace named BANS)', kv: false }, 503);
          if (b.act === 'banlist') { const l = await env.BANS.list({ prefix: 'b:' }); const out = []; for (const k of l.keys) { try { out.push({ did: k.name.slice(2), ...(JSON.parse(await env.BANS.get(k.name)) || {}) }); } catch (e) { } } return json({ bans: out }); }
          const did = String(b.did || ''); if (!/^[a-z0-9]{6,24}$/.test(did)) return json({ error: 'bad device id' }, 400);
          if (b.act === 'ban') await env.BANS.put('b:' + did, JSON.stringify({ name: String(b.name || '').slice(0, 20), why: String(b.why || '').replace(/[<>]/g, '').slice(0, 80), t: Date.now() })); else await env.BANS.delete('b:' + did);
          await audit(env, (b.act === 'ban' ? 'banned ' : 'unbanned ') + did + (b.name ? ' (' + String(b.name).slice(0, 20) + ')' : ''));
          return json({ ok: true });
        }
        if (b.act === 'gift') {
          const uid = String(b.uid || ''), tokens = Math.floor(Number(b.tokens) || 0), plus = !!b.plus, lv = Math.floor(Number(b.lv) || 0);
          if (!UID_RE.test(uid)) return json({ error: 'that does not look like a Player ID' }, 400);
          if (tokens < 0 || tokens > 1000000) return json({ error: 'tokens must be 0 to 1,000,000' }, 400);
          if (lv < 0 || lv > 450) return json({ error: 'levels must be 0 to 450' }, 400);
          if (!tokens && !plus && !lv) return json({ error: 'pick tokens, Pass levels and/or Pass Plus' }, 400);
          const nn = nonce();
          const body = [uid, tokens, plus ? 1 : 0, lv, nn].join('.');
          await audit(env, 'gift code made for ' + uid.slice(0, 8) + '…');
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
