import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.argv[2]||'http://127.0.0.1:4175/';
const db=new Map(),key=crypto.randomUUID(),owner='p12345678901234',uid='p09876543210987';
const env={ADMIN_KEY:key,OWNER_UID:owner,BANS:{
 get:async k=>db.get(k)?.value??null,put:async(k,value,o)=>db.set(k,{value,metadata:o?.metadata}),
 delete:async k=>db.delete(k),list:async({prefix})=>({list_complete:true,keys:[...db].filter(([k])=>k.startsWith(prefix)).map(([name,v])=>({name,metadata:v.metadata}))})
}};
async function call(path,data){
 const req=new Request(new URL('/api/'+path,url),data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{});
 return worker.fetch(req,env);
}
const admin=(act,extra={})=>call('admin',{act,key,owner,...extra});
assert.equal((await admin('ultraStatus',{owner:uid})).status,403);
assert.equal((await admin('ultraStatus',{key:'wrong'})).status,403);
assert.equal((await admin('ultraAccess',{player:uid,practice:true})).status,200);
const {event}=await (await call('ultra/cup')).json();
const card={uid,id:event.id,shots:[[700,0],[710,22],[740,-20],[880,40]],modified:false,total:0};
assert.equal((await call('ultra/cup',card)).status,403);
assert.equal((await admin('ultraAccess',{player:uid,practice:false})).status,200);
for(const bad of [{uid:owner},{modified:true},{shots:[]},{shots:[[2000,0],...card.shots.slice(1)]}])assert.ok((await call('ultra/cup',{...card,...bad})).status>=400);
db.set('b:'+uid,{value:'1'});assert.equal((await call('ultra/cup',card)).status,403);db.delete('b:'+uid);
for(let i=0;i<8;i++){
 const result=await (await call('ultra/cup',{...card,name:'Test '+i,uid:uid+i})).json();
 assert.ok(result.total>0);
}
const board=await (await call('ultra/cup')).json();
assert.deepEqual(board.stages.map(s=>s.length),[4,2,1]);
assert.equal((await admin('ultraEvent',{event:{...event,paused:true}})).status,200);
assert.equal((await call('ultra/cup',card)).status,409);
await admin('ultraEvent',{event});
console.log('Worker guards, recomputation, pause and knockout passed');
const browser=await chromium.launch({channel:process.argv[3],args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1090,height:760}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());
  const r=await call(u.pathname.slice(5)+u.search,req.postDataJSON());
  await route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
 });
 await page.goto(url+'admin.html');
 await page.fill('#lk',key);await page.fill('#lu',owner);await page.click('#lgo');await page.click('[data-v="ultra"]');
 await page.waitForFunction(()=>document.querySelector('#uHealth').textContent.includes('online'));
 await page.selectOption('#uCourse select[name=id]','fuji');
 await page.fill('#uCourse input[name=x]','2');
 await page.click('#uCourse button');
 await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Course saved');
 assert.equal((await (await call('ultra/courses')).json()).fuji.holes[1].x,2);
 console.log('Admin sign-in, dashboard and pin edit passed');
 await page.addInitScript(()=>{window.__noGL=true});
 await page.goto(url);
 await page.waitForFunction(()=>window.__golf?.COURSES.find(c=>c.id==='fuji')?.liveHoles);
 await page.evaluate(()=>window.__golf.feShow('title'));
 await page.click('#fePress');
 await page.waitForFunction(()=>window.__golf.FE.screen==='hub');
 await page.evaluate(()=>window.__golf.feShow('setup'));
 await page.evaluate(()=>document.querySelector('[data-course-id="palm"]').click());
 await page.waitForSelector('#toast.show',{state:'visible'});
 await page.evaluate(()=>window.__golf.feShow('hub'));
 await page.click('[data-fe="chal"]');
 await page.click('[data-ch="cup"]');await page.waitForFunction(()=>!document.querySelector('#pinHit').disabled);
 await page.screenshot({path:'../checks/cup.png'});
 for(let i=0;i<4;i++)await page.click('#pinHit');
 await page.waitForFunction(()=>document.querySelector('#pinStatus').textContent.includes('Verified card'));
 await page.click('#pinRows button:first-child');await page.waitForFunction(()=>document.querySelector('#pinStatus').textContent.includes('Replay finished'));
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>{const d=document.querySelector('#pinCup');return d.scrollWidth<=d.clientWidth+1}));
 await page.click('#pinClose');
 await page.evaluate(()=>{const g=window.__golf;g.feShow('off');Object.assign(g.S,{quality:2,mode:'stroke',course:0});g.startRound()});
 await page.waitForFunction(()=>window.__golf.S.state==='aim');
 for(const [width,height] of [[390,844],[880,500],[1024,640],[1366,768],[1440,900]]){
  await page.setViewportSize({width,height});
  const info=await page.evaluate(()=>{
   const box=id=>document.getElementById(id).getBoundingClientRect();
   return {right:box('swing').right,pad:box('pad').left,spin:box('spinSec').left,panel:box('panel').bottom};
  });
  console.log(width,info);
  assert.ok(info.right<=width+1 && info.pad>=info.spin && info.panel<=height+1);
 }

 assert.deepEqual(errors,[]);
 console.log('Pin Cup card, ghost, phone layout passed');
}finally{await browser.close()}
