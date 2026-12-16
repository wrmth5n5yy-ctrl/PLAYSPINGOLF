'use strict';
(() => {
 const cf=$('uCourse'),ef=$('uEvent'),c=cf.elements,e=ef.elements;
 const local=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16);
 let state;
 for(const [id,name] of [...CAT.courses,['northpole','North Pole Pines'],['yosemite','Granite Falls Valley'],['zion','Crimson Mesa Canyon'],['scotlinks','Seastack Links'],['fuji','Snowpeak Sakura Lake']])c.namedItem('id').add(new Option(name,id));
 function fill(){
  const cfg=state?.courses?.[c.namedItem('id').value],h=cfg?.holes?.[c.hole.value];
  c.wind.value=cfg?.wind??1;c.disabled.checked=!!cfg?.disabled;
  for(const k of ['x','y','par'])c[k].value=h?.[k]??0;
 }
 c.namedItem('id').onchange=c.hole.onchange=fill;
 $('uImport').onchange=async ev=>{
  try{
   const file=ev.target.files[0];if(!file)return;if(file.size>4096)throw Error();
   const data=JSON.parse(await file.text());
   if(![...c.namedItem('id').options].some(o=>o.value===data.id)||!['hole','wind','par','x','y'].every(k=>Number.isFinite(data[k])))throw Error();
   for(const k of ['id','hole','wind','par','x','y'])c.namedItem(k).value=data[k];
   c.disabled.checked=data.disabled===true;
   toast('Imported for review');
  }catch{toast('Expected id, hole, wind, par, x and y',true)}
 };
 function list(id,items,format,action,run){
  const host=$(id);host.replaceChildren();
  if(!items.length)host.textContent='No entries';
  for(const row of items){
   const div=document.createElement('div'),button=document.createElement('button');
   div.className='uRow';div.textContent=format(row);button.className='btn';button.textContent=action;
   button.onclick=()=>busy(button,()=>run(row));div.append(button);host.append(div);
  }
 }
 async function loadStatus(forms=true){
  const data=await api('ultraStatus');
  if(!A.key)return;
  state=data;
  $('uHealth').textContent='Worker online · '+new Date(data.now).toLocaleTimeString()+' · '+data.players.length+' recently active · '+new Set(data.players.map(p=>p.room).filter(Boolean)).size+' rooms';
  if(forms){
   fill();const v=data.event;
   e.title.value=v.title;e.start.value=local(v.start);e.end.value=local(v.end);e.wind.value=v.wind;e.paused.checked=v.paused;e.reset.checked=false;
  }
  const remove=async r=>{if(confirm('Remove this entry?')){await api('ultraRemove',{entry:r.key});await loadStatus(false)}};
  list('uScores',data.scores,r=>r.name+' · '+r.total/100+' yd · '+r.player,'Remove',remove);
  $('uPractice').textContent='Practice only · '+(data.practice.join(', ')||'None');
  list('uReports',data.reports,r=>r.kind+' · '+new Date(r.time).toLocaleString()+' · '+r.uid+' · '+r.message,'Resolve',remove);
  list('uPlayers',data.players,r=>r.name+' · '+r.uid+(r.room?' · Room '+r.room:''),'Review ban',r=>{
   document.querySelector('[data-v="bans"]').click();$('bd').value=r.uid;$('bn').value=r.name;
  });
 }
 $('uAccess').onsubmit=ev=>{
  ev.preventDefault();const f=ev.target.elements;
  busy(ev.submitter,async()=>{await api('ultraAccess',{player:f.player.value.trim(),practice:f.access.value==='practice'});toast('Tournament access saved');await loadStatus(false)});
 };
 $('uNow').onclick=()=>{e.start.value=local(Date.now());e.end.value=local(Date.now()+7*86400000)};
 cf.onsubmit=ev=>{
  ev.preventDefault();
  const course={id:c.namedItem('id').value,disabled:c.disabled.checked};
  for(const k of ['hole','wind','par','x','y'])course[k]=+c[k].value;
  busy(ev.submitter,async()=>{await api('ultraCourse',{course});state.courses[course.id]={...course,holes:{...state.courses[course.id]?.holes,[course.hole]:course}};toast('Course saved')});
 };
 ef.onsubmit=ev=>{
  ev.preventDefault();
  const event={title:e.title.value,start:Date.parse(e.start.value),end:Date.parse(e.end.value),wind:+e.wind.value,paused:e.paused.checked};
  if((e.reset.checked||event.start!==state?.event.start||event.wind!==state?.event.wind)&&!confirm('Start a fresh leaderboard for these conditions?'))return;
  busy(ev.submitter,async()=>{await api('ultraEvent',{event,reset:e.reset.checked});toast('Event saved');e.reset.checked=false});
 };
 $('uRefresh').onclick=()=>busy($('uRefresh'),()=>loadStatus());
 document.querySelector('[data-v="ultra"]').addEventListener('click',()=>$('uRefresh').click());
 setInterval(()=>{if(!document.hidden&&$('v-ultra').offsetParent&&A.key)loadStatus(false).catch(()=>{$('uHealth').textContent='Status refresh failed'})},30000);
})();
