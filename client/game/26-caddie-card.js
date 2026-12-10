// ---------------- caddie card ----------------
const RISK_COL = { green: '#5fe08a', fairway: '#9be15d', rough: '#c9a94a', sand: '#f0dc9a', water: '#4aa6e8', tree: '#2f7d4a' };
const RISK_LAB = { green: 'Green', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', water: 'Water', tree: 'Trees' };
function renderCaddie() {
  const el = $('caddie'), on = (S.state === 'aim' || S.state === 'power' || S.state === 'acc') && !S.menu && S.mode !== 'range';
  el.classList.toggle('show', on); if (!on) return;
  const key = [S.state === 'aim' ? 'a' : 'p', S.club, S.cKey, S.assist, S.hi, S.strokes].join('|'); if (key === S.advKey) return; S.advKey = key;
  const a = buildAdvice(); if (!a) return;
  const wd = (v, pos, neg) => Math.abs(v) < .5 ? '' : Math.abs(Math.round(v)) + ' mph ' + (v > 0 ? pos : neg);
  let h = '';
  if (a.putt) {
    const sa = a.slopeAlong, ss = a.slopeSide, ab = Math.abs(ss) < .35 ? 'Flat' : (Math.abs(ss) < 1 ? 'Slight' : Math.abs(ss) < 2 ? 'Moderate' : 'Big') + (ss > 0 ? ' left-to-right' : ' right-to-left');
    h = `<div class="cr"><span>Putt</span><b>${Math.round(a.ft)} ft</b></div><div class="cr"><span>Read</span><b>${Math.abs(ss) < .35 ? 'Flat' : ab.replace(' right-to-left', ' ◂').replace(' left-to-right', ' ▸')}</b></div><div class="cr"><span>Slope</span><b>${Math.abs(sa) < .3 ? 'Level' : (sa > 0 ? 'Downhill ' : 'Uphill ') + Math.abs(sa).toFixed(1) + '%'}</b></div><div class="cr"><span>Aim</span><b>${Math.abs(a.off) * 3 < .4 ? 'At the cup' : Math.round(Math.abs(a.off) * 3 * 10) / 10 + ' ft ' + (a.off > 0 ? 'right' : 'left')}</b></div><div class="cr"><span>Power</span><b>${Math.round(a.pw * 100)}%</b></div>`;
  } else {
    const wtxt = [wd(a.head, 'tailwind', 'headwind'), wd(a.cross, 'from the left', 'from the right')].filter(Boolean).join(' · ') || 'Calm';
    const rk = Object.entries(a.risk).filter(([, v]) => v > .04).sort((x, y) => y[1] - x[1]);
    h = `<div class="cr"><span>Distance</span><b>${Math.round(a.d)} yd${Math.abs(a.plays - a.d) > 2 ? ' · plays ' + Math.round(a.plays) : ''}</b></div>
      <div class="cr"><span>Club</span><b>${a.club} · ${Math.round(a.pw * 100)}%${a.short ? ' <em class="w">short</em>' : ''}</b></div>
      <div class="cr"><span>Wind</span><b>${wtxt}</b></div>
      <div class="cr"><span>Lie</span><b>${LIES[a.lk] ? LIES[a.lk].name : a.lk}</b></div>
      <div class="rbar">${rk.map(([k, v]) => `<i style="flex:${v};background:${RISK_COL[k]}" title="${RISK_LAB[k]} ${Math.round(v * 100)}%"></i>`).join('')}</div>
      <div class="rlab">${rk.slice(0, 3).map(([k, v]) => `<span><u style="background:${RISK_COL[k]}"></u>${RISK_LAB[k]} ${Math.round(v * 100)}%</span>`).join('')}</div>`;
    if (a.water) h += `<div class="cwarn">💧 ${a.water[0] >= a.d - 3 ? 'Water behind the green — don\'t go long' : 'Water ' + Math.round(a.water[0]) + '–' + Math.round(a.water[1]) + ' yd out · ' + (a.clears ? 'you clear it' : 'you will not clear it')}</div>`;
    else if (a.haz > .3) h += `<div class="cwarn">⚠ ${Math.round(a.haz * 100)}% trouble — tap Take advice for a safer line</div>`;
  }
  $('cBody').innerHTML = h;
}

