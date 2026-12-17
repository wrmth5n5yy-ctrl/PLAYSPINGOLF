// Separate fixed-equipment tournament. No client-supplied scores.
;(() => {
/*@@PIN_FLIGHT@@*/
const dlg=$('pinCup'), hit=$('pinHit'), aim=$('pinAim'), power=$('pinPower'), ctx=$('pinMap').getContext('2d');
let event, shots=[], timer, animation=0, busy=false, practice=false, session=0;
const status=t=>$('pinStatus').textContent=t;
const controls=()=>[+power.value,+aim.value];
async function api(route,body){
 const r=await fetch('/api/ultra/'+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,uid:SAVE.uid,did:myDid(),name:myName()})}:{cache:'no-store'});
 const data=await r.json().catch(()=>({error:'Tournament server unavailable'}));
 if(!r.ok||data.error)throw Error(data.error||'Connection failed');
 return data;
}
function draw(r,trace=[],progress=1){
 const c=ctx, X=x=>320+x*2,Y=y=>382-y*2;
 const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 c.fillStyle=r.rain?'#28544a':'#226043';c.fillRect(0,0,640,408);
 c.save();c.translate(320,382);c.rotate(Math.atan2(r.x,r.y));
 c.beginPath();c.roundRect(-95,-365,190,390,86);c.clip();
 for(let j=0;j<20;j++){c.fillStyle=j%2?'#4b9954':'#549f59';c.fillRect(-96,-j*22,192,22)}
 c.restore();
 for(let i=0;i<44;i++)for(const s of [-1,1]){
  const x=320+s*(150+Math.sin(i*133)*30+(i%3)*42),y=(i*107)%421;
  circle(x+6,y+8,22,'#0b342988');circle(x,y,20,i%2?'#184735':'#123e30');circle(x-4,y-6,13,'#2e7550');
 }
 c.font='600 17px Fredoka,sans-serif';c.fillStyle='white';
 for(const d of [50,100,150])c.fillText(d+' yd',16,Y(d));
 const x=X(r.x),y=Y(r.y);
 for(const [radius,col] of [[51,'#97d563'],[34,'#e0ec87'],[18,'#fbea90'],[6,'#dc5739']])circle(x,y,radius,col);
 c.fillStyle='#fff';c.fillRect(x-1,y-34,2,34);c.fillStyle='#fb5632';c.fillRect(x,y-34,19,11);
 if(!trace.length){
  c.setLineDash([7,7]);c.strokeStyle='#ffffffbb';c.beginPath();c.moveTo(320,382);c.lineTo(320+Math.tan(+aim.value*Math.PI/1800)*350,32);c.stroke();c.setLineDash([]);circle(320,382,6,'white');
 }else{
  c.beginPath();c.lineWidth=3;c.strokeStyle='white';
  let last=trace[0];
  for(let i=0;i<=Math.floor((trace.length-1)*progress);i++){last=trace[i];c.lineTo(X(last[0]),Y(last[1]))}
  c.stroke();circle(X(last[0]),Y(last[1]),5+last[2]*.16,'white');
 }
}
function update(){
 const r=event?.rounds[shots.length];
 $('pinAngle').textContent=(+aim.value/10).toFixed(1)+'°';
 $('pinPct').textContent=(+power.value/10).toFixed(1)+'%';
 if(!r||busy)return;
 draw(r);
 $('pinRound').textContent='Shot '+(shots.length+1)+'/4 · '+r.y+' yd · '+Math.abs(r.wind)+' yd/s '+(r.wind<0?'←':'→')+' · '+(r.rain?'Rain':'Clear');
 hit.textContent='Take shot';hit.disabled=!event.open;
}
aim.oninput=power.oninput=update;
function animate(r,input){
 const f=pinFlight(r,input), start=performance.now(),id=++animation;
 return new Promise(resolve=>{
  function frame(now){
   if(id!==animation)return resolve(null);
   const t=Math.max(0,Math.min(1,(now-start)/1300)); // rAF time can precede start on the first frame
   draw(r,f.trace,t);
   if(t<1)requestAnimationFrame(frame);else resolve(f.miss);
  }
  requestAnimationFrame(frame);
 });
}
async function replay(row){
 if(busy)return;
 const id=session;
 busy=true;hit.disabled=true;
 for(const [i,shot] of row.shots.entries()){
  status('Ghost · '+row.name+' · Shot '+(i+1)+' · '+row.misses[i]/100+' yd');
  await animate(event.rounds[i],shot);
  if(session!==id)return;
 }
 busy=false;hit.disabled=!event.open;update();status('Replay finished');
}
async function refresh(){
 const id=session,data=await api('cup');
 if(!dlg.open||id!==session)return;
 if(event&&event.id!==data.event.id){animation++;shots=[];busy=false;session++;status('New event · card reset')}
 event=data.event;
 $('pinTitle').textContent=event.title;
 $('pinRows').replaceChildren();
 if(!data.rows.length)$('pinRows').textContent='No scores yet. Set the mark!';
 for(const [i,row] of data.rows.entries()){
  const button=document.createElement('button');
  button.textContent='▷ '+(i+1)+'  '+row.name+' · '+row.total/100+' yd '+row.medal;
  button.onclick=()=>replay(row);$('pinRows').append(button);
 }
 $('pinDraw').textContent=data.stages.map((stage,i)=>'Round '+(i+1)+'\n'+stage.map(p=>p.a+' / '+p.b+' → '+p.winner).join('\n')).join('\n\n')||'Waiting for another player';
 if(!event.open){hit.disabled=true;status(event.paused?'Event paused':Date.now()<event.start?'Opens '+new Date(event.start).toLocaleString():'Closed · Winner '+(data.champion||'—'))}
 else if(!busy&&shots.length<4)hit.disabled=false;
}
hit.onclick=async()=>{
 if(busy||!event?.open)return;
 if(shots.length===4){shots=[];practice=false;status('New card');update();return}
 const id=session,input=controls();
 if(Date.now()>=event.end){hit.disabled=true;status('Event closed');return}
 practice ||= hkAny()||isOwnerDev();
 busy=true;hit.disabled=true;
 const miss=await animate(event.rounds[shots.length],input);
 if(id!==session||miss==null)return;
 if(!event.open){busy=false;hit.disabled=true;return}
 shots.push(input);status('Landed '+miss/100+' yd from the flag');
 if(shots.length===4){
  $('pinRound').textContent='Card complete';hit.textContent='Play again';
  try{
   if(practice)status('Practice only · Owner tools excluded');
   else{
    const result=await api('cup',{id:event.id,modified:practice||hkAny(),shots});
    if(id!==session)return;
    status('Verified card · '+result.total/100+' yd total');await refresh();
   }
  }catch(e){if(id===session)status(e.message)}
 }
 if(id===session){busy=false;hit.disabled=!event.open;update()}
};
$('pinOpen').onclick=async()=>{
 dlg.showModal();session++;shots=[];event=null;busy=false;practice=false;hit.disabled=true;status('Loading tournament…');
 try{await refresh();if(!dlg.open||!event)return;update();if(event.open)status('Closes '+new Date(event.end).toLocaleString());timer=setInterval(()=>refresh().catch(e=>status(e.message)),20000)}
 catch(e){status(e.message)}
};
$('pinClose').onclick=()=>dlg.close();
dlg.onclose=()=>{session++;animation++;clearInterval(timer)};
dlg.addEventListener('keydown',e=>e.stopPropagation());
$('pinReport').onsubmit=async e=>{
 e.preventDefault();const input=e.target.querySelector('input');
 try{await api('report',{message:input.value});input.value='';status('Report sent')}catch(err){status(err.message)}
};
const winds=COURSES.map(c=>c.gen.wind);
async function applyCourses(){
 try{
  const config=await api('courses');
  COURSES.forEach((course,i)=>{
   const edit=config[course.id];
   course.liveHoles=edit?.holes;
   course.gen={...course.gen,wind:winds[i]*(edit?.wind??1)};
   course.unavailable=!!edit?.disabled;
   const card=document.querySelector('[data-course-id="'+course.id+'"]');
   if(card){card.toggleAttribute('inert',course.unavailable);card.style.opacity=course.unavailable?'.4':'';card.title=course.unavailable?'Temporarily unavailable':''}
  });
 }catch{}
}
applyCourses();setInterval(()=>{if(S.menu&&!document.hidden)applyCourses()},60000);
// Only send presence for active multiplayer sessions. Avoid idle KV writes.
let lastRoom='';
setInterval(()=>{
 const room=CO.on?Net.code:'';
 if(room && room!==lastRoom && !document.hidden){
  lastRoom=room;api('presence',{room}).catch(()=>{lastRoom=''});
 }
 if(!room)lastRoom='';
},5000);
setInterval(()=>{lastRoom=''},120000);
// Never send raw exceptions, URLs or stack traces.
let logged=false;
window.addEventListener('error',e=>{
 if(logged||!e.error||!e.filename||!e.filename.startsWith(location.origin+'/'))return;
 logged=true;
 api('report',{kind:'error',message:'Client error · '+(e.filename.includes('engine.js')?'engine':'game')+' line '+(e.lineno|0)}).catch(()=>{});
});
})();
