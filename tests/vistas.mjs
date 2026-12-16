import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=process.argv[4]||'../checks';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:process.argv[3],args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:880,height:500}});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(/INVALID_OPERATION|shader error|context lost/i.test(m.text()))errors.push(m.text().slice(0,120))});
 p.setDefaultTimeout(120000);
 await p.goto(process.argv[2]||'http://127.0.0.1:4175/');
 await p.waitForFunction(()=>window.__golf);
 for(const id of ['yosemite','zion','scotlinks','fuji']){
  await p.evaluate(id=>{
   const g=window.__golf; g.feShow("off"); Object.assign(g.S,{mode:'stroke',quality:3,nHoles:3,course:g.COURSES.findIndex(c=>c.id===id),wxSel:1,tmSel:2});g.startRound();
  },id);
  await p.waitForFunction(id=>window.__g3on&&G3D.ext._core().scene.getObjectByName('vista:'+id)&&window.__golf.S.state!=='loading',id);
  await p.evaluate(()=>{window.__golf.CAM.mode='off';window.__golf.feShow('off')});
  await p.screenshot({path:dir+'/'+id+'.png',timeout:120000});
  console.log(id,await p.evaluate(id=>[G3D.ext._core().scene.getObjectByName('vista:'+id).userData.vista.tris,G3D.info().calls],id));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
