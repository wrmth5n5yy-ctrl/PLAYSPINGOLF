import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const b=await chromium.launch({channel:process.argv[3],args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:600,height:440}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.__noGL=true});
 await p.goto(process.argv[2]||'http://localhost:8123/');
 await p.waitForFunction(()=>window.__golf);
 const result=await p.evaluate(()=>{
  const g=window.__golf,s=g.S,old=s.hole;
  s.sound=false;s.wind={x:0,y:0};s.particles=[];
  const stats={holes:0,shots:0,failures:[],results:{}};
  function run(x,y,vx,vy,vz,roll){
   const b={start:{x,y},x,y,z:0,vx,vy,vz,wx:roll?0:260,wy:0,wz:0,n:0,t:0,trail:[],side:[],hit:new Set(),apex:0,hx:1,hy:0,roll};
   while(!b.done&&b.n<5000)g.stepBall(b,1/120);
   stats.shots++;
   stats.results[b.done]=(stats.results[b.done]||0)+1;
   return b;
  }
  for(const course of g.COURSES){
   const hs=g.courseHoles(course,18);
   hs.forEach((h,i)=>{
    s.hole=h;g.buildTerrain(h);stats.holes++;
    const fail=why=>stats.failures.push([course.id,i+1,why]);
    if(run(h.px,h.py-.03,0,.4,0,true).done!=='holed')fail('cup');
    if(run(h.bounds.right+1,0,0,0,0,true).done!=='out')fail('bounds');
    for(const vx of [-7,0,7]){
     const ball=run(0,0,vx,54,18,false);
     if(!ball.done||!Number.isFinite(ball.x+ball.y+ball.z)||ball.t>40)fail('motion');
    }
    h.hf=null;
   });
  }
  s.hole=old;return stats;
 });
 console.log(JSON.stringify(result).slice(0,800));
 assert.equal(result.failures.length,0);assert.deepEqual(errors,[]);
}finally{await b.close()}
