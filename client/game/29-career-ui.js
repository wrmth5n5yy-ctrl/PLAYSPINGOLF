// ---------------- career UI ----------------
let caTab = 'home', caSlot = 'DR', caNote = '', caStep = 'main';
function carOpen(tab, note) { caTab = tab || 'home'; caNote = note || ''; $('career').classList.add('show'); carRender(); }
function carMenuLabel() { const C = SAVE.car; $('mCareerT').textContent = C ? `${TOURS[C.tour].ic} Career · ${TOURS[C.tour].n}` : '🏆 Career mode'; }
function carRender() {
  const C = SAVE.car, B = $('carBody'); if (!C) { B.innerHTML = carCreateHTML(); carWireCreate(); $('carTabs').style.display = 'none'; return; }
  $('carTabs').style.display = ''; document.querySelectorAll('#carTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === caTab));
  const T = TOURS[C.tour]; $('carHead').innerHTML = `<div class="chd"><span class="chf">${C.nat}</span><div><b>${C.name}</b><small>${CAR_ARCH[C.arch].ic} ${CAR_ARCH[C.arch].n} · Level ${C.lvl} · Rating ${carRating()}</small></div></div><div class="chm"><b>${fmtM(C.money)}</b><small>${T.ic} ${T.n} · Season ${C.season}</small></div>`;
  B.innerHTML = (caNote || '') + ({ home: carHome, sched: carSched, stand: carStand, gear: carGear, skills: carSkills, spons: carSpons }[caTab] || carHome)();
  carWire(); carMenuLabel();
}
function carCreateHTML() {
  return `<div class="cacreate"><h3>Create your golfer</h3><label class="fl">Name <input id="ccName" maxlength="16" placeholder="Your name" value="${(SET.name || '').replace(/"/g, '')}"></label>
  <div class="fl">Nationality</div><div class="ccnat">${NATS.map((n, i) => `<button class="ib${i === 0 ? ' on' : ''}" data-nat="${n}">${n}</button>`).join('')}</div>
  <div class="fl">Playing style</div><div class="ccarch">${Object.entries(CAR_ARCH).map(([k, a], i) => `<button class="carch${i === 0 ? ' on' : ''}" data-arch="${k}"><b>${a.ic} ${a.n}</b><small>${a.d}</small></button>`).join('')}</div>
  <p class="sm">You start on the Amateur Series with 3 skill points to spend. Win events, earn money, buy better gear, build your skills and climb all four tours to the Elite Tour.</p><button id="ccGo" class="bigb">Start career</button></div>`;
}
function carWireCreate() {
  let nat = NATS[0], arch = 'allround';
  document.querySelectorAll('.ccnat button').forEach(b => b.onclick = () => { nat = b.dataset.nat; document.querySelectorAll('.ccnat button').forEach(x => x.classList.toggle('on', x === b)); });
  document.querySelectorAll('.ccarch button').forEach(b => b.onclick = () => { arch = b.dataset.arch; document.querySelectorAll('.ccarch button').forEach(x => x.classList.toggle('on', x === b)); });
  $('ccGo').onclick = () => { SAVE.car = carNew(($('ccName').value || '').trim() || 'Rookie', nat, arch); saveGame(); sfx.perfect(); caTab = 'home'; toast('🏆 Career started!'); carRender(); };
}
function posTxt(r) { return r.pos ? (r.tie ? 'T' : '') + r.pos : '–'; }
function carHome() {
  const C = SAVE.car, T = TOURS[C.tour], ev = carEvent(), need = carNeed(C.lvl), pool = carPool(C.tour).slice().sort((a, b) => b.r - a.r), rv = C.rival != null ? proById(C.rival) : null, sp = sponDef(C);
  let h = `<div class="cgrid"><div class="ccard"><h4>${T.ic} ${T.n}</h4><p>${T.blurb}</p><div class="cbar"><i style="width:${C.evRes.length / C.sched.length * 100}%"></i><span>Event ${Math.min(C.ev + 1, C.sched.length)} of ${C.sched.length}</span></div><div class="cstats"><div><b>${carRank()}</b><span>Season rank</span></div><div><b>${C.pts}</b><span>Points</span></div><div><b>${C.wins}</b><span>Wins</span></div><div><b>${C.top10}</b><span>Top 10s</span></div></div></div>
  <div class="ccard"><h4>⭐ Level ${C.lvl}</h4><div class="cbar"><i style="width:${C.xp / need * 100}%"></i><span>${C.xp} / ${need} XP</span></div><p>${C.sp ? `<b>${C.sp}</b> skill point${C.sp > 1 ? 's' : ''} to spend in Skills.` : 'Earn XP to level up and gain skill points.'}</p><p class="sm">Career earnings ${fmtM(C.earned)}${C.best ? ` · Best finish #${C.best}` : ''}</p></div></div>`;
  if (C.sdone) {
    h += `<div class="ccard big"><h4>🏁 Season ${C.season} complete</h4><p>You finished <b>#${carRank()}</b> in the ${T.n} standings.${T.promo && carRank() <= T.promo && C.tour < 3 ? ' You earned a promotion!' : ''}</p><button class="bigb" data-ca="endseason">Collect bonus and start next season</button></div>`;
  } else if (ev) {
    const c = COURSES.find(x => x.id === ev.course), top = pool.slice(0, 3).map(p => `${p.c} ${p.n}`).join(' · ');
    h += `<div class="ccard big ev"><div class="evt"><h4>${ev.major ? '🏆 ' : ''}${ev.name}</h4><span class="evp">First prize ${fmtM(carPrize(C, ev, 1))}</span></div><p>${c.name} · par ${carHoles(ev).reduce((a, b) => a + b.par, 0)} over ${C.len} holes · ${'●'.repeat(Math.min(4, c.diff))} · ${pool.length + 1} players</p><p class="sm">Field includes ${top}</p>
    <div class="cbtns"><button class="bigb" data-ca="play">▶ Play event</button><button class="ib" data-ca="sim">⏩ Quick sim</button><button class="ib" data-ca="len">Length: ${C.len} holes</button></div><div class="cbtns" style="margin-top:8px"><span class="sm" style="align-self:center">Difficulty:</span>${CAR_DL.map((d, i) => `<button class="ib${i === carDl() ? ' on' : ''}" data-ca="dl" data-id="${i}">${d.n}</button>`).join('')}</div><p class="sm">${CAR_DL[carDl()].n}: prize money ×${CAR_DL[carDl()].pay}, ${['weaker', 'normal', 'tougher', 'much tougher', 'brutal', 'impossible'][carDl()]} rivals and course conditions.</p><p class="sm">Quick sim plays the event for you using your rating (${carRating()}). It pays prize money and points but less XP.</p></div>`;
  }
  h += `<div class="cgrid">${rv ? `<div class="ccard"><h4>🔥 Rival</h4><div class="rvl"><span class="chf">${rv.c}</span><div><b>${rv.n}</b><small>${ARCH[rv.a][1]} ${ARCH[rv.a][0]} · Rating ${rv.r}</small></div></div><p class="sm">Head to head this season: <b>${C.h2h[0]}–${C.h2h[1]}</b></p></div>` : ''}
  <div class="ccard"><h4>🤝 Sponsor</h4>${sp && C.sponsor ? `<div class="rvl"><span class="chf">${sp.ic}</span><div><b>${sp.n}</b><small>${sp.label}</small></div></div><div class="cbar"><i style="width:${Math.min(100, C.sponsor.prog / sp.k * 100)}%"></i><span>${C.sponsor.done ? 'Completed ✓' : `${Math.min(C.sponsor.prog, sp.k)} / ${sp.k}`}</span></div>` : '<p>No sponsor yet. Sign a deal to earn bonus money.</p><button class="ib" data-ca="tab" data-t="spons">Browse offers</button>'}</div></div>`;
  return h;
}
function carSched() {
  const C = SAVE.car; return `<div class="cltab">${C.sched.map((e, i) => { const r = C.evRes[i], c = COURSES.find(x => x.id === e.course); return `<div class="clrow${i === C.ev ? ' now' : ''}${r ? ' done' : ''}"><em>${i + 1}</em><div><b>${e.major ? '🏆 ' : ''}${e.name}</b><small>${c.name} · first prize ${fmtM(carPrize(C, e, 1))}</small></div><span>${r ? `${r.tie ? 'T' : ''}${r.pos}${r.sim ? ' (sim)' : ''}<small>${fmtM(r.prize)}</small>` : i === C.ev ? 'Next' : ''}</span></div>`; }).join('')}</div>`;
}
function carStand() {
  const C = SAVE.car, T = TOURS[C.tour], rows = carPool(C.tour).map(p => ({ n: p.n, c: p.c, pts: C.std[p.id] || 0, r: p.r })); rows.push({ n: C.name, c: C.nat, pts: C.pts, you: 1, r: carRating() });
  rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : b.you ? 1 : b.r - a.r));
  return `<p class="sm">Top ${T.promo || '–'} at the end of the season ${T.promo ? 'earn promotion to the next tour.' : '(you are on the top tour).'}</p><table class="lb"><tr><th>#</th><th>Player</th><th>Rating</th><th>Points</th></tr>${rows.map((r, i) => `<tr class="${r.you ? 'you' : ''}${T.promo && i === T.promo - 1 ? ' cut' : ''}"><td>${i + 1}</td><td>${r.c} ${r.n}</td><td>${r.r}</td><td>${r.pts}</td></tr>`).join('')}</table>`;
}
function carGear() {
  const C = SAVE.car; let h = `<p class="sm">Spend career money on clubs from every brand. Gear works everywhere in the game. Pass and Plus clubs are earned on the Fairway Pass.</p><div class="slots">${CLUBS.map(c => `<button class="slot${c.id === caSlot ? ' on' : ''}" data-ca="slot" data-id="${c.id}"><b>${c.id}</b></button>`).join('')}</div><div class="items">`;
  for (const it of SLOT_ITEMS[caSlot]) {
    if (it.bp || it.plus || !it.cost) continue; const owned = !!SAVE.owned[it.id], eq = (SAVE.equip[caSlot] || caSlot + ':std') === it.id, pr = gearPrice(it), can = C.money >= pr, pu = caSlot === 'PT';
    h += `<div class="item${eq ? ' eq' : ''}"><div class="in"><b>${it.name}</b><span>${it.tag}</span></div>` + (pu ? '' : bar('Distance', it.dist / .09, pc(it.dist)) + bar('Spin', Math.max(0, it.spin) / .3, pc(it.spin))) + bar('Forgiveness', (it.fg + (1 - it.em)) / .6, pc(it.fg + (1 - it.em)))
      + (eq ? '<button class="buy" disabled>Equipped ✓</button>' : owned ? `<button class="buy ok" data-ca="equip" data-id="${it.id}">Equip</button>` : `<button class="buy${can ? '' : ' no'}" data-ca="buy" data-id="${it.id}" ${can ? '' : 'disabled'}>${fmtM(pr)}</button>`) + '</div>';
  }
  return h + '</div>';
}
function carSkills() {
  const C = SAVE.car, T = TOURS[C.tour], cost = Math.round(T.first * .7 / 100) * 100;
  let h = `<div class="ccard"><h4>🎓 Skill points: ${C.sp}</h4><p class="sm">Career skills only apply in Career mode. They are separate from token training.</p></div><div class="attrs">`;
  for (const a of ATTRS) { const l = C.attr[a.id], max = l >= 10; h += `<div class="attr"><div class="ai">${a.ic}</div><div class="am"><b>${a.name}</b><span>${a.desc}</span><div class="pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><em>${l ? 'Now: ' + a.fx(l) : 'Not trained'}${max ? '' : ' → ' + a.fx(l + 1)}</em></div>${max ? '<button class="buy" disabled>MAX</button>' : `<button class="buy${C.sp ? '' : ' no'}" data-ca="skill" data-id="${a.id}" ${C.sp ? '' : 'disabled'}>+1 · 1 pt</button>`}</div>`; }
  return h + `</div><div class="ccard"><h4>🧑‍🏫 Coaching</h4><p>Pay a coach to earn a skill point right now.</p><button class="buy${C.money >= cost ? '' : ' no'}" data-ca="coach" ${C.money >= cost ? '' : 'disabled'}>Buy 1 skill point · ${fmtM(cost)}</button></div>`;
}
function carSpons() {
  const C = SAVE.car; let h = '';
  if (C.sponsor) { const s = sponDef(C); h += `<div class="ccard"><h4>${s.ic} ${s.n}</h4><p>${s.label}</p><div class="cbar"><i style="width:${Math.min(100, C.sponsor.prog / s.k * 100)}%"></i><span>${C.sponsor.done ? 'Completed ✓' : `${Math.min(C.sponsor.prog, s.k)} / ${s.k}`}</span></div><p class="sm">Bonus ${fmtM(sponReward(C, s))} when completed this season.</p></div>`; }
  else h += `<p class="sm">Sign one sponsor per season. Finish the objective for a cash bonus.</p><div class="cgrid">${C.offers.map(id => { const s = SPONS.find(x => x.id === id); return `<div class="ccard"><h4>${s.ic} ${s.n}</h4><p>${s.label}</p><p class="sm">Bonus ${fmtM(sponReward(C, s))}</p><button class="bigb" data-ca="sign" data-id="${s.id}">Sign deal</button></div>`; }).join('')}</div>`;
  return h;
}
function carWire() {
  $('carBody').onclick = e => {
    const b = e.target.closest('[data-ca]'); if (!b) return; const C = SAVE.car, a = b.dataset.ca, id = b.dataset.id;
    if (a === 'play') return carPlay();
    if (a === 'sim') { sfx.tick(); return carSim(); }
    if (a === 'dl') { C.dl = clamp(+id, 0, 5); saveGame(); sfx.tick(); }
    else if (a === 'len') { C.len = C.len === 9 ? 18 : 9; saveGame(); }
    else if (a === 'tab') { caTab = b.dataset.t; }
    else if (a === 'endseason') { const m = carEndSeason(); caNote = `<div class="carres"><b>${m[0]}</b><div class="carlist">${m.slice(1).map(x => `<span>${x}</span>`).join('')}</div></div>`; carRender(); return; }
    else if (a === 'slot') caSlot = id;
    else if (a === 'buy') { const it = ITEMS[id], pr = gearPrice(it); if (C.money < pr) return; C.money -= pr; SAVE.owned[id] = true; SAVE.equip[it.slot] = id; saveGame(); refreshBuild(); sfx.cup(); }
    else if (a === 'equip') { SAVE.equip[ITEMS[id].slot] = id; saveGame(); refreshBuild(); sfx.tick(); }
    else if (a === 'skill') { if (C.sp > 0 && C.attr[id] < 10) { C.sp--; C.attr[id]++; saveGame(); sfx.perfect(); } }
    else if (a === 'coach') { const cost = Math.round(TOURS[C.tour].first * .7 / 100) * 100; if (C.money >= cost) { C.money -= cost; C.sp++; saveGame(); sfx.perfect(); } }
    else if (a === 'sign') { C.sponsor = { id, prog: 0, done: false }; saveGame(); sfx.perfect(); }
    caNote = ''; carRender();
  };
  document.querySelectorAll('#carTabs button').forEach(b => b.onclick = () => { caTab = b.dataset.t; caNote = ''; sfx.tick(); carRender(); });
}
$('mCareer').onclick = () => { ac(); carOpen('home'); };
$('carClose').onclick = () => $('career').classList.remove('show');
carMenuLabel();
