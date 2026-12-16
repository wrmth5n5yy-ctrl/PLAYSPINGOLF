// UI audit: finds every visible clickable element on each screen of the game and clicks it, one at a time, checking
// that something real happens: the visible page changes (beyond what animates by itself), saved data changes, or the
// game state changes. Elements where nothing happens are reported as DEAD; page errors are reported per click.
// Usage: serve public/ (python3 -m http.server 8123 -d public), then
//   node tests/ui-audit.mjs [baseUrl] [reportJson]
// Exit code 1 if any dead element or page error was found.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123/';
const reportPath = process.argv[3] || null;

const PANELS = ['shop', 'pass', 'prof', 'daily', 'career', 'rtg', 'coop', 'mod', 'dev', 'pause', 'overlay', 'gift', 'giftBox'];

// how to reach each screen from a fresh menu (runs in the page)
// entries are opened with DOM clicks: the software renderer in CI draws 1-2 frames a second, too slow for pointer clicks
const dom = (p, sel) => p.evaluate(sel => document.querySelector(sel).click(), sel);
const CONTEXTS = {
  hub: async (p) => {},
  title: async (p) => p.evaluate(() => window.__golf.feShow('title')),
  settings: async (p) => dom(p, '[data-fe="set"]'),
  challenges: async (p) => dom(p, '[data-fe="chal"]'),
  setup: async (p) => dom(p, '[data-fe="play"]'),
  shop: async (p) => {
    await dom(p, '#mShop'); await dom(p, '#tabClubs');
    await dom(p, '#shBody [data-act=slot][data-id=DR]');
    await dom(p, '#shBody [data-act=brand][data-id=all]');
  },
  pass: async (p) => dom(p, '#mPass'),
  profile: async (p) => dom(p, '#mProf'),
  daily: async (p) => dom(p, '#mDaily'),
  career: async (p) => dom(p, '#mCareer'),
  roadToGlory: async (p) => dom(p, '#mRtg'),
  coop: async (p) => dom(p, '#mCoop'),
  game: async (p) => { await dom(p, '#startBtn'); await p.waitForFunction(() => window.__golf.S.state === 'aim' && !window.__golf.S.menu, null, { timeout: 90000 }); },
  pause: async (p) => { await CONTEXTS.game(p); await dom(p, '#btnPause'); },
};

async function toMenu(p) {
  await p.evaluate((panels) => {
    document.querySelectorAll("dialog[open]").forEach(d=>d.close());
    const g = window.__golf;
    if (document.body.classList.contains('shopon')) g.closeShop();
    for (const id of panels) { const e = document.getElementById(id); if (e) e.classList.remove('show'); }
    document.querySelectorAll('.show').forEach(e => { if (e.id !== 'menu' && !e.closest('#menu')) e.classList.remove('show'); });
    // reopening the menu rebuilds the 3D hole (slow); only do it when a round or another screen replaced the menu
    if (!g.S.menu || g.S.state !== 'menu' || !document.getElementById('menu').classList.contains('show')) g.openMenu();
    g.feShow('hub');
    const m = document.getElementById('menu'); if (m) m.scrollTop = 0;
  }, PANELS);
  await p.waitForTimeout(process.env.DOM_AUDIT?25:250);
}

// visible, top-most clickable elements with a stable selector and a label
const ENUM = () => {
  const vis = (el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight * 3 || r.left > innerWidth) return false;
    return true;
  };
  const top = (el) => {
    const r = el.getBoundingClientRect(); const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = r.top + r.height / 2;
    if (y < 0 || y > innerHeight) return true;      // below the fold in a scrolling panel: Playwright scrolls it into view
    const t = document.elementFromPoint(x, y); return !t || t === el || el.contains(t) || t.contains(el);
  };
  const path = (el) => {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.id) { parts.unshift('#' + CSS.escape(e.id)); break; }
      const sib = [...e.parentElement.children].filter(s => s.tagName === e.tagName);
      parts.unshift(e.tagName.toLowerCase() + (sib.length > 1 ? `:nth-of-type(${sib.indexOf(e) + 1})` : ''));
    }
    return parts.join(' > ');
  };
  const sel = 'button, a[href], input, select, summary, [onclick], [role=button], [data-id], [data-i], [data-act], [data-p], [data-s], .mcard, .ccard, label';
  const out = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('canvas, svg text')) continue;
    const pointer = getComputedStyle(el).cursor === 'pointer' && !(el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer');
    if (!(el.matches(sel) || pointer)) continue;
    if (el.matches('label') && (el.querySelector('input') || !el.htmlFor)) continue;   // plain caption labels are not controls
    if (!vis(el) || !top(el)) continue;
    // a clickable inside another clickable: keep the inner one only if it has its own handler/data
    const p = path(el);
    const label = (el.getAttribute('aria-label') || el.title || el.textContent || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    out.set(p, { sel: p, tag: el.tagName.toLowerCase(), type: el.type || '', label, disabled: !!el.disabled });
  }
  return [...out.values()];
};

// a snapshot of what the player can see and what the game remembers
const SNAP = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const parts = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.tagName === 'CANVAS' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
    if (!vis(el)) continue;
    const own = el.childElementCount ? '' : (el.textContent || '').trim().slice(0, 40);
    parts.push(`${el.tagName}#${el.id}[${el.dataset.arch||el.dataset.hs||el.dataset.id||el.dataset.nat||''}].${typeof el.className === 'string' ? el.className : ''}:${own}${el.value !== undefined ? '=' + el.value : ''}${el.checked ? '*' : ''}${el.open ? '^' : ''}`);
  }
  const S = window.__golf && window.__golf.S;
  const st = S ? JSON.stringify({ screen: window.__golf.FE.screen, menu: S.menu, state: S.state, mode: S.mode, course: S.course, club: S.club, view: S.view, paused: S.paused, sound: S.sound, assist: S.assist, quality: S.quality, shot: S.shot, spinB: S.spinB, spinS: S.spinS, cam: window.__golf.CAM && window.__golf.CAM.mode }) : '';
  let ls = ''; try { ls = JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])); } catch (e) { }
  return { dom: parts, st, ls };
};

let browser = null, page = null, errs = [];
// a fresh browser and page; the software renderer used in CI can crash the whole browser, so this also recovers
async function fresh() {
  try { if (browser) await browser.close(); } catch (e) { }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  // lowest graphics so the software renderer keeps up (the audit is about buttons, not pixels)
  await page.addInitScript(() => { window.__noGL=true; try { if (!localStorage.getItem('sg2:set')) localStorage.setItem('sg2:set', JSON.stringify({ quality: 2, resMul: .7, grassMul: 0, sound: false })); localStorage.setItem('sg2:fe:seen', '1'); } catch (e) { } });
  if(process.env.DOM_AUDIT==='1'){
    // Exercise UI handlers independently of GPU frame pacing.
    await page.addInitScript(()=>{
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
    });
    await page.route('**/api/**', route=>route.fulfill({json:{ok:false,banned:false,rows:[],gifts:[]}}));
    await page.route('**/peerjs*', route=>route.abort());
  }
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  page.on('crash', () => console.log('   (page crashed)'));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 90000 });
  await page.waitForTimeout(1200);
}
await fresh();

const results = [];
const retry = process.env.RECHECK_UI ? JSON.parse(fs.readFileSync(process.env.RECHECK_UI,'utf8')).filter(r=>!['OK','INPUT','SELECTED','DISABLED'].includes(r.verdict)) : null;
for (const [ctx, enter] of Object.entries(CONTEXTS)) {
  if (retry && !retry.some(r=>r.ctx===ctx)) continue;
  if (process.env.PANELS && !process.env.PANELS.split(',').includes(ctx)) continue;
  await toMenu(page);
  try { await enter(page); } catch (e) { results.push({ ctx, sel: '(enter)', label: ctx, verdict: 'CANNOT-OPEN', note: e.message.slice(0, 120) }); continue; }
  await page.waitForTimeout(700);
  const items = retry ? retry.filter(r=>r.ctx===ctx) : await page.evaluate(ENUM);
  console.log(`== ${ctx}: ${items.length} clickable elements`);
  for (const it of items) {
    try {
    // restore the screen, then measure what changes on its own over the same wait
    await toMenu(page);
    try { await enter(page); } catch (e) { await fresh(); await enter(page).catch(() => {}); }
    await page.waitForTimeout(process.env.DOM_AUDIT?35:300);
    const a = await page.evaluate(SNAP); await page.waitForTimeout(process.env.DOM_AUDIT?35:600); const a2 = await page.evaluate(SNAP);
    const volatile = new Set([...a.dom.filter(x => !a2.dom.includes(x)), ...a2.dom.filter(x => !a.dom.includes(x))]);
    errs = [];
    let note = '';
    const beforeControl = await page.evaluate(sel=>{
      const el=document.querySelector(sel);
      return {active:!!el?.matches('.on,.sel,[aria-selected=true],[aria-pressed=true]'),expanded:el?.closest('details')?.open};
    },it.sel);
    try {
      if (it.tag === 'select') {
        const v = await page.$eval(it.sel, el => { const o = [...el.options].find(o => !o.selected && !o.disabled); return o ? o.value : null; });
        if (v !== null) await page.selectOption(it.sel, v); else note = 'no other option';
      } else if (it.tag === 'input' && it.type === 'range') {
        await page.$eval(it.sel, el => { el.value = el.value == el.max ? el.min : el.max; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
      } else if (it.tag === 'input' && /text|search|number|email|password|^$/.test(it.type)) {
        await page.fill(it.sel, it.type === 'number' ? '3' : 'test');
      } else {
        // force: several menu buttons animate continuously (shimmer/pulse), which Playwright would wait on forever;
        // the enumerator already checked that the element is the top-most thing at its centre
        await page.locator(it.sel).first().scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await page.$eval(it.sel, el => el.click());
      }
    } catch (e) { note = 'click failed: ' + e.message.split('\n')[0].slice(0, 100); }
    await page.waitForTimeout(process.env.DOM_AUDIT?90:700);
    const b = await page.evaluate(SNAP).catch(() => null);
    let verdict = 'OK';
    if (!b) verdict = 'PAGE-GONE';
    else {
      const domChange = [...a2.dom.filter(x => !b.dom.includes(x)), ...b.dom.filter(x => !a2.dom.includes(x))].filter(x => !volatile.has(x));
      const changed = domChange.length > 0 || a2.st !== b.st || a2.ls !== b.ls;
      if (!changed) {
        const afterControl=await page.evaluate(sel=>{
          const el=document.querySelector(sel);
          return {active:!!el?.matches('.on,.sel,[aria-selected=true],[aria-pressed=true]'),expanded:el?.closest('details')?.open};
        },it.sel);
        if(it.disabled) verdict='DISABLED';
        else if(beforeControl.active && afterControl.active) verdict='SELECTED';
        else if(beforeControl.expanded===afterControl.expanded && beforeControl.active===afterControl.active) verdict='DEAD';
      }
      if (it.tag === 'input' && /text|search|number|email|password|^$/.test(it.type)) verdict = 'INPUT';
      if (!note && changed) note = domChange.slice(0, 2).join(' / ').slice(0, 140);
    }
    if (errs.length) verdict = verdict === 'OK' ? 'ERROR' : verdict + '+ERROR';
    if (note.startsWith('click failed')) verdict = 'UNCLICKABLE';
    results.push({ ctx, sel: it.sel, label: it.label, tag: it.tag, verdict, note, errors: errs.slice(0, 2) });
    console.log(`${verdict.padEnd(12)} ${ctx.padEnd(11)} ${it.label.padEnd(34)} ${it.sel}${errs.length ? '  ERR ' + errs[0] : ''}`);
    if (errs.length || !b) await fresh();
    } catch (e) {
      results.push({ ctx, sel: it.sel, label: it.label, tag: it.tag, verdict: 'CRAWLER-ERROR', note: e.message.split('\n')[0].slice(0, 120) });
      console.log(`CRAWLER-ERR  ${ctx.padEnd(11)} ${it.label.padEnd(34)} ${e.message.split('\n')[0].slice(0, 80)}`);
      await fresh();
    }
  }
}
await browser.close();
if (reportPath) fs.writeFileSync(reportPath, JSON.stringify(results, null, 1));
const bad = results.filter(r => !/^(OK|INPUT|DISABLED|SELECTED)$/.test(r.verdict));
console.log(`\n${results.length} elements checked, ${bad.length} problems`);
for (const r of bad) console.log(`  ${r.verdict} [${r.ctx}] ${r.label} (${r.sel}) ${r.note || ''} ${r.errors && r.errors.length ? r.errors[0] : ''}`);
process.exit(bad.length ? 1 : 0);
