import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.argv[3],args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[];
try{
 const ctx=await browser.newContext({viewport:{width:720,height:480}});
 await ctx.addInitScript(()=>{
  window.__noGL=true;
  // Room logic uses timers. Skip continuous rendering on four software clients.
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
 });
 await ctx.route('**/api/**',r=>r.fulfill({json:{banned:false}}));
 const pages=[];
 for(let i=0;i<4;i++){
  const p=await ctx.newPage();pages.push(p);
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,190))});
  await p.goto(process.argv[2]);
  await p.waitForFunction(()=>window.__golf);
  await p.evaluate(()=>{const g=window.__golf;g.feShow('hub');g.Net.bcMode=true;document.getElementById('mCoop').click()});
  if(!i)await p.evaluate(()=>window.__golf.coHost());
  else{
   const code=await pages[0].evaluate(()=>window.__golf.Net.code);
   await p.evaluate(code=>{document.getElementById('coCode').value=code;return window.__golf.coJoin()},code);
  }
  await p.waitForFunction(n=>window.__golf.CO.players.length===n,i+1);
 }
 console.log('four players seated');
 const host=pages[0];
 const all=fn=>Promise.all(pages.map(fn));
 for(const fmt of ['scramble','alt','skins','solo']){
  await host.evaluate(fmt=>{
   const el=document.getElementById('coFmt');el.value=fmt;
   document.getElementById('coHoles').value='3';window.__golf.coGo();
  },fmt);
  await all(p=>p.waitForFunction(fmt=>{const {S,CO}=window.__golf;return (CO.cfg.fmt||'solo')===fmt&&S.coop&&['aim','teamwait'].includes(S.state)},fmt,{timeout:60000}));
  if(fmt==='alt')await pages[1].waitForFunction(()=>window.__golf.S.state==='aim');
  const states=await all(p=>p.evaluate(()=>{const {S,CO}=window.__golf;return [S.state,S.wind.x,CO.cfg.teams?.[CO.me]]}));
  console.log(fmt,states);
  if(fmt!=='solo')assert.equal(new Set(states.map(s=>s[1])).size,1);
  if(fmt==='alt')assert.equal(states.filter(s=>s[0]==='aim').length,2);
  if(fmt==='scramble'||fmt==='alt'){
   const finish=p=>p.evaluate(()=>{
    const g=window.__golf;g.CAM.mode='off';g.doSwing(.8,0,1);
    if(!g.S.flying)throw Error('No swing');
    const b=g.S.flying;for(let j=0;j<5000&&!b.done;j++)g.stepBall(b,1/120);
    g.finishShot();
   });
   await finish(host);
   if(fmt==='scramble'){
    await finish(pages[2]);
    await host.waitForSelector('#tmPanel button[data-p]',{state:'attached'});
    await host.evaluate(()=>document.querySelector('#tmPanel button[data-p]').click());
   }
   await pages[2].waitForFunction(()=>window.__golf.S.state==='aim'&&window.__golf.S.strokes===1);
   const balls=await all(p=>p.evaluate(()=>window.__golf.S.ball));
   assert.deepEqual(balls[0],balls[2]);
  }
 }
 assert.deepEqual(errors,[]);console.log('team transitions passed');
}finally{await browser.close()}
