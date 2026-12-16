import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.argv[3]||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:800,height:480}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(0,128))});
 await page.addInitScript(()=>{
  window.losses=[];
  window.addEventListener('webglcontextlost',e=>losses.push(e.target.id||'offscreen'),true);
 });
 await page.goto(process.argv[2]||'http://127.0.0.1:4175/');
 await page.waitForFunction(()=>window.__golf);
 await page.evaluate(()=>{const g=window.__golf;Object.assign(g.S,{quality:3,mode:'stroke',course:0});g.startRound()});
 page.setDefaultTimeout(120000);
 await page.waitForFunction(()=>window.__g3on&&G3D.info()?.calls>0);
 console.log(await page.evaluate(()=>[G3D.info(),losses]));
 await page.evaluate(()=>{window.restoreExt=G3D.ext._core().renderer.getContext().getExtension('WEBGL_lose_context');restoreExt.loseContext()});
 await page.waitForFunction(()=>!G3D.ok()&&!window.__g3on);
 await page.evaluate(()=>restoreExt.restoreContext());
 await page.waitForFunction(()=>G3D.ok()&&window.__g3on&&G3D.info().calls>0);
 assert.deepEqual(await page.evaluate(()=>losses),['cv3']);
 assert.deepEqual(errors,[]);
 console.log('3D recovery passed');
}finally{await browser.close()}
