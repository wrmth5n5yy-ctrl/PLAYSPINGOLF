import {pinFlight} from './pin.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error=(message,status=400)=>json({error:message},status);
const text=(s,n)=>String(s||'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,n);
const week=604800000;
const validID=s=>typeof s==='string'&&/^[a-z0-9_-]{1,36}$/i.test(s);
const read=async(kv,key)=>JSON.parse(await kv.get('ul:'+key)||'null');
const write=(kv,key,v,ttl)=>kv.put('ul:'+key,JSON.stringify(v),ttl?{expirationTtl:ttl}:undefined);
async function entries(kv,prefix){
 const rows=[];let cursor;
 do {
  const page=await kv.list({prefix:'ul:'+prefix,cursor,limit:1000});
  for(const k of page.keys) if(k.metadata)rows.push({...k.metadata,key:k.name});
  cursor=page.list_complete?null:page.cursor;
 }while(cursor);
 return rows;
}
async function config(kv){
 const now=Date.now(),start=Math.floor((now+3*86400000)/week)*week-3*86400000;
 const scheduled=await read(kv,'event');
 const event=(scheduled && scheduled.end>now?scheduled:null)||{title:'Weekly Pin Cup',start,end:start+week,id:'w'+start,paused:false,wind:5};
 const rounds=Array.from({length:4},(_,i)=>{
  const v=Math.floor(event.start/86400000)*17+i*31;
  return {x:(v%23)-11,y:85+v%63,wind:Math.round(Math.sin(v)*event.wind*10)/10,rain:v%3===0};
 });
 return {...event,rounds,open:!event.paused&&now>=event.start&&now<event.end};
}
function board(rows){
 const best=new Map();
 for(const r of rows)if(!best.has(r.player)||best.get(r.player).total>r.total)best.set(r.player,r);
 const sorted=[...best.values()].sort((a,b)=>a.total-b.total||a.time-b.time);
 let bracket=sorted.slice().sort((a,b)=>a.misses[0]-b.misses[0]||a.time-b.time).slice(0,8);
 const stages=[];
 for(let i=1;i<4&&bracket.length>1;i++){
  const next=[],pairs=[];
  while(bracket.length){
   const a=bracket.shift(),b=bracket.pop();
   const winner=!b||a.misses[i]<=b.misses[i]?a:b;
   next.push(winner);
   pairs.push({a:a.name,b:b?.name||'Bye',winner:winner.name});
  }
  stages.push(pairs);bracket=next;
 }
 return {stages,champion:bracket[0]?.name,rows:sorted.slice(0,50).map(({name,total,shots,misses},i)=>({name,total,shots,misses,medal:['Gold','Silver','Bronze'][i]||''}))};
}
export async function ultra(req,env,uidRE,isBanned){
 const kv=env.BANS;
 if(!kv)return error('Storage unavailable',503);
 const path=new URL(req.url).pathname;
 if(req.method==='GET'){
  if(path==='/api/ultra/courses')return json(await read(kv,'courses')||{});
  if(path!=='/api/ultra/cup')return error('Unknown route',404);
  const event=await config(kv);
  return json({event,...board(await entries(kv,'cup:'+event.id+':'))});
 }
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return error('Expected JSON',415);
 if(Number(req.headers.get('content-length'))>2048)return error('Too large',413);
 const raw=await req.text();
 if(raw.length>2048)return error('Too large',413);
 let b;
 try{b=JSON.parse(raw)}catch{return error('Invalid JSON')}
 if(!b||typeof b.uid!=='string'||!uidRE.test(b.uid)||await isBanned(env,b.uid,String(b.did||''),req.headers.get('cf-connecting-ip')))return error('Player unavailable',403);
 if(path==='/api/ultra/report'||path==='/api/ultra/presence'){
  const report=path.endsWith('report'),now=Date.now();
  const key=report?'ul:report:'+b.uid+':'+(b.kind==='error'?'error:':'note:')+Math.floor(now/60000):'ul:online:'+b.uid;
  const metadata=report?{uid:b.uid,time:now,message:text(b.message,180),kind:b.kind==='error'?'error':'report'}:{uid:b.uid,time:now,name:text(b.name,18),room:typeof b.room==='string'&&/^[A-Z0-9]{5}$/.test(b.room)?b.room:''};
  if(report&&!metadata.message)return error('Empty report');
  await kv.put(key,'1',{metadata,expirationTtl:report?604800:180});
  return json({ok:true});
 }
 if(path!=='/api/ultra/cup')return error('Unknown route',404);
 const event=await config(kv);
 if(!event.open||event.id!==b.id)return error('Event closed or changed',409);
 if(b.uid===env.OWNER_UID||b.modified!==false||await kv.get('ul:practice:'+b.uid))return error('Practice only',403);
 if(!Array.isArray(b.shots)||b.shots.length!==4||!b.shots.every(s=>Array.isArray(s)&&s.length===2&&s.every(Number.isInteger)&&s[0]>=350&&s[0]<=1000&&Math.abs(s[1])<=200))return error('Invalid shot card');
 const misses=event.rounds.map((r,i)=>pinFlight(r,b.shots[i]).miss);
 const total=misses.reduce((a,b)=>a+b,0);
 const row={player:b.uid,name:text(b.name,16)||'Guest',total,misses,shots:b.shots,time:Date.now()};
 const key='ul:cup:'+event.id+':'+b.uid;
 const previous=await kv.get(key);
 if(previous===null||Number(previous)>total)await kv.put(key,String(total),{metadata:row,expirationTtl:Math.max(week/1000,Math.ceil((event.end-Date.now())/1000)+86400)});
 return json({ok:true,total,misses});
}
export async function ultraAdmin(b,env,audit){
 const kv=env.BANS;
 if(!kv)return error('Storage unavailable',503);
 const event=await config(kv);
 if(b.act==='ultraStatus'){
  const [players,reports,scores,courses]=await Promise.all([entries(kv,'online:'),entries(kv,'report:'),entries(kv,'cup:'+event.id+':'),read(kv,'courses')]);
  const practice=(await entries(kv,'practice:')).map(v=>v.uid);
  return json({event,courses:courses||{},practice,players,reports,scores:scores.sort((a,b)=>a.total-b.total),now:Date.now()});
 }
 if(b.act==='ultraCourse'){
  const c=b.course;
  if(!c||!validID(c.id)||['constructor','prototype','__proto__'].includes(c.id)||!Number.isFinite(c.wind)||c.wind<0||c.wind>3||!Number.isInteger(c.hole)||c.hole<1||c.hole>18||![0,3,4,5].includes(c.par)||![c.x,c.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=8))return error('Invalid course settings');
  const courses=await read(kv,'courses')||{};
  const prev=Object.hasOwn(courses,c.id)?courses[c.id]:{};
  courses[c.id]={disabled:!!c.disabled,wind:c.wind,holes:{...prev.holes,[c.hole]:{par:c.par,x:c.x,y:c.y}}};
  await write(kv,'courses',courses);
 }else if(b.act==='ultraEvent'){
  const e=b.event;
  if(!e||!text(e.title,50)||!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<0||e.end<=Date.now()||e.start>Date.now()+week*52||e.end<=e.start||e.end-e.start>week*4||!Number.isFinite(e.wind)||e.wind<0||e.wind>15)return error('Invalid schedule or wind');
  const reset=b.reset||event.start!==e.start||event.wind!==e.wind;
  await write(kv,'event',{title:text(e.title,50),start:e.start,end:e.end,wind:e.wind,paused:!!e.paused,id:reset?crypto.randomUUID():event.id});
 }else if(b.act==='ultraAccess'){
  if(!/^p[a-z0-9]{12,30}$/.test(b.player)||b.player===env.OWNER_UID||typeof b.practice!=='boolean')return error('Invalid player');
  if(b.practice)await kv.put('ul:practice:'+b.player,'1',{metadata:{uid:b.player}});
  else await kv.delete('ul:practice:'+b.player);
 }else if(b.act==='ultraRemove'){
  if(typeof b.entry!=='string'||!(b.entry.startsWith('ul:report:')||b.entry.startsWith('ul:cup:'+event.id+':')))return error('Invalid entry');
  await kv.delete(b.entry);
 }else return error('Unknown action');
 await audit(env,b.act);
 return json({ok:true});
}
