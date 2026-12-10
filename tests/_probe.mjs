import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__golf && window.__golf.startRound, null, { timeout: 90000 });
const t0 = Date.now(); const fps = await p.evaluate(() => new Promise(r => { let n = 0; const s = performance.now(); (function f() { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else r(n / 2); })(); }));
console.log('fps', fps);
try { await p.click('#mShop', { timeout: 4000, force: true }); console.log('click ok', Date.now() - t0); } catch (e) { console.log('ERR', e.message.split('\n').slice(0,6).join(' | ')); }
console.log(await p.evaluate(() => ({ shop: document.getElementById('shop')?.className, r: JSON.stringify(document.getElementById('mShop').getBoundingClientRect()) })));
await b.close();
