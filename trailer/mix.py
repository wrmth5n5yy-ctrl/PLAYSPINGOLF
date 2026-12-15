"""mix.py · score + print-shop foley + ambience from inside each print → out/mix.wav.
Foley by material: squeegee = rubber blade over mesh (band-passed noise with a ~250 Hz mesh grain); ink = wet squelch; route dashes = ticks;
info rows = paper stamps; the snap = a wood-and-metal clamp. Ambience: room tone throughout; each course wakes up inside its print
(birds in the meadow, surf and wind at the cliffs, a hushed snowy wind at the North Pole); the silence keeps only the room tone."""
import json, os, sys
import numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('LIB') or os.path.abspath(os.path.join(D, '../..'))
sys.path.insert(0, os.path.join(ROOT, 'core/audio'))
from sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, brown, clack, thump, whoosh, compress, limit, add

EV = json.load(open(os.path.join(D, 'events.json')))['ev']
TOT = 33.75 + 1.5; N = int(TOT * SR); tt = np.arange(N) / SR
rng = np.random.default_rng(11)
amb = np.zeros((N, 2)); fol = np.zeros((N, 2))
def evs(tp, **kw): return [e for e in EV if e['type'] == tp and all(e.get(k) == v for k, v in kw.items())]
def scrape(d, bright=1.0, heavy=0.0, attack=.02):
    n = noise(d); x_t = t_(d)
    grain = .65 + .35 * np.abs(np.sin(2 * np.pi * (230 + 50 * bright) * x_t + rng.random() * 6)) ** 2
    x = bp(n, 700 * bright, min(9000, 5200 * bright), 2) * grain + lp(noise(d), 380) * (.5 + heavy) * .6
    e = np.minimum(1, x_t / max(attack, 1e-3)) * np.minimum(1, (d - x_t) / .06) * (1 - .25 * x_t / d)
    return norm(x * e)
def squelch(f=140):
    d = .16; x_t = t_(d); return norm(np.sin(2 * np.pi * f * x_t * (1 - .9 * x_t)) * env_exp(d, .05) + lp(noise(d), 900) * env_exp(d, .03) * .5)
def tick(f=3200):
    d = .03; x_t = t_(d); return norm(hp(noise(d), 2500) * env_exp(d, .003) + np.sin(2 * np.pi * f * x_t) * env_exp(d, .004) * .4)
def stamp():
    d = .14; x_t = t_(d); return norm(lp(noise(d), 1200) * env_exp(d, .012) + np.sin(2 * np.pi * 160 * x_t) * env_exp(d, .03) * .7 + bp(noise(d), 2500, 6000) * env_exp(d, .006) * .4)
def chirp(d=.09, f0=3800, f1=5200):
    x_t = t_(d); f = np.linspace(f0, f1, len(x_t)); return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * x_t / d) ** 2)
def seg_env(a, b, fi, fo): return np.clip(np.minimum((tt - a) / max(fi, 1e-3), (b - tt) / max(fo, 1e-3)), 0, 1)

# ---------------- foley ----------------
for e in evs('pull'):
    d = max(.12, e['dur']); q = e.get('quick', 0)
    add(fol, scrape(d, 1.3 if q else 1.0), e['t'], .10 if q else .14, -.1)
    add(fol, squelch(150 if e.get('accent') else 120), e['t'] + d - .04, .05, .1)
for e in evs('fountain'): add(fol, scrape(e['dur'] + .1, 1.1, .3), e['t'], .1, 0)
for e in evs('header'): add(fol, scrape(.32, 1.4), e['t'], .09, .2)
for e in evs('tick'): add(fol, tick(3000 + 140 * e['i']), e['t'], .11 if e['r'] == 0 else .08, (-.25 if e['r'] == 0 else .25) + e['i'] * .03)
for e in evs('land'): add(fol, thump(.6, 95), e['t'], .16, 0); add(fol, tick(2200), e['t'] + .02, .06, 0)
for e in evs('panel'): add(fol, scrape(e['dur'], .8, .4), e['t'], .12, .3)
for e in evs('item'): add(fol, stamp(), e['t'], .2 if e.get('accent') else .14, .25)
for e in evs('wipe'): add(fol, whoosh(e['dur'], .9), e['t'] - e['dur'] / 2, .16, 0)
for e in evs('sweep'): add(fol, scrape(e['dur'] + .15, 1.2, .5), e['t'], .2, 0)
for e in evs('loose'):
    d = .45; add(fol, norm(bp(noise(d), 1500, 7000) * np.sin(np.pi * t_(d) / d)), e['t'] + .05, .05, -.3)
for e in evs('snap'): add(fol, clack(1.0, 1.0), e['t'], .34, 0); add(fol, thump(1.0, 70), e['t'], .3, 0)
for e in evs('zoom'): add(fol, whoosh(e['dur'] * .8, .6), e['t'] + .1, .07, 0)
for e in evs('stamp'): add(fol, stamp(), e['t'], .22, 0)

# ---------------- ambience ----------------
room = lp(brown(TOT), 240) * .5 + bp(noise(TOT), 150, 900) * .07
amb[:, 0] += room * .045; amb[:, 1] += room * .043
WK = {e['place']: e['t'] for e in evs('wake')}
SIL = evs('silence')[0]
def bed(x, a, b, g, fi=.6, fo=.4, roll=700): en = seg_env(a, b, fi, fo); amb[:, 0] += x * en * g; amb[:, 1] += np.roll(x, roll) * en * g
air = (lp(noise(TOT), 900) * .6 + bp(noise(TOT), 1500, 5000) * .08) * (.55 + .45 * np.sin(2 * np.pi * .13 * tt + .7) ** 2)
bed(air, WK['meadow'], WK['cliffs'] + .45, .03)
r2 = np.random.default_rng(4)
for k in range(12):
    t0 = WK['meadow'] + .5 + k * .5 + r2.random() * .25
    if t0 > WK['cliffs']: break
    for j in range(1 + int(r2.random() * 3)): add(amb, chirp(.06 + .05 * r2.random(), 3000 + 1800 * r2.random(), 3600 + 2200 * r2.random()), t0 + j * .09, .006 + .004 * r2.random(), r2.uniform(-.8, .8))
swell = .5 + .5 * np.sin(2 * np.pi * .18 * tt + 1.2) ** 2
surf = (lp(noise(TOT), 650) * .7 + bp(noise(TOT), 1200, 4500) * .14) * swell
bed(surf, WK['cliffs'], WK['north'] + .5, .05, roll=1500)
snow = (lp(noise(TOT), 500) * .5 + bp(noise(TOT), 2000, 6000) * .04) * (.6 + .4 * np.sin(2 * np.pi * .09 * tt) ** 2)
bed(snow, WK['north'], SIL['t'] + .05, .03, fo=.08)

# ---------------- mix ----------------
score, sr = sf.read(os.path.join(D, 'music/score.wav'))
mus = np.zeros((N, 2)); n = min(N, len(score)); mus[:n] = score[:n]
fol = np.stack([compress(fol[:, i], .3, 3.0) for i in range(2)], 1)
out = mus * .85 + fol * 1.0 + amb * 1.0
out = out / max(1e-6, np.abs(out).max()) * .9; out = np.stack([limit(out[:, i], .95) for i in range(2)], 1)
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
sf.write(os.path.join(D, 'out/mix.wav'), out.astype(np.float32), SR)
print('mix.wav', round(N / SR, 2), 's')
