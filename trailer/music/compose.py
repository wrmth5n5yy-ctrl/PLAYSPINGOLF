"""compose.py · original score for "Shape It": a 96 BPM folk-pop strum in G major (4/4, bar 2.5 s), 13.5 bars.
Shape: hook (solo nylon guitar, one strum per pull) → Meadow (bass + brushes join) → Cliffs (harmonica tune, shaker) →
North Pole (sleigh bells replace the shaker) → everything stops for the loose-layer silence → the snap is the loudest downbeat →
the wall (full band, harmonica returns, the last G rings). The glockenspiel answers only the accent ink (ball, flags, landings, title).
Instruments (CC0): guitar_nylon (FreePats), jazz_bass (Karoryfer), harmonica, glockenspiel, snare2 taps, shaker (VCSL), sleighbells (VSCO 2 CE).
Run from the library root: .venv/bin/python films/spin-golf-trailer/music/compose.py → music/score.wav"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE)
ROOT = os.environ.get('LIB') or os.path.abspath(os.path.join(D, '../..'))
sys.path.insert(0, ROOT)
import numpy as np, soundfile as sf
from core.audio import sampler as S
from core.audio.sfx import SR, add

BPM = 96; B = 60 / BPM; BAR = 4 * B
def bt(bar, beat=0.): return bar * BAR + beat * B
EV = json.load(open(os.path.join(D, 'events.json')))['ev']
def evs(tp, **kw): return [e for e in EV if e['type'] == tp and all(e.get(k) == v for k, v in kw.items())]
TOT = 33.75 + 3.0
N = int(TOT * SR)
S.seed(7); rng = np.random.default_rng(7)
stem = {k: np.zeros((N, 2), np.float32) for k in ['guitar', 'bass', 'perc', 'harp', 'glock']}

def g(p, at, dur=1.4, vel=.55, pan=.15): add(stem['guitar'], S.note('guitar_nylon', p, dur, vel), at + rng.normal(0, .003), 1., pan)
def strum(ch, at, vel=.5, up=False, dur=.9):
    order = ch[::-1] if up else ch
    for i, p in enumerate(order): g(p, at + i * (.009 if up else .012), dur, vel * (.82 if up else 1) * (1 - .05 * i), .12 + .04 * i)
def bass(p, at, dur=.55, vel=.65): add(stem['bass'], S.note('jazz_bass', p, dur, vel), at, 1.15, 0)
def brush(at, vel=.32): add(stem['perc'], S.hit('snare2', 'taps', vel), at, .5, -.2)
def shake(at, vel=.25): add(stem['perc'], S.hit('shaker', 'down', vel), at, .32, .35)
def bells(at, vel=.35): add(stem['perc'], S.hit('sleighbells', None, vel), at, .28, .3)
def harm(p, at, dur, vel=.55): add(stem['harp'], S.note('harmonica', p, dur, vel, attack=.04, release=.25), at - .03, .9, -.1)
def glock(p, at, vel=.5): add(stem['glock'], S.note('glockenspiel', p, 2.2, vel), at, .8, .3)

G = ('G2', ['G3', 'B3', 'D4', 'G4']); Em = ('E2', ['E3', 'B3', 'E4', 'G4']); C = ('C3', ['C3', 'G3', 'C4', 'E4']); Dm = ('D2', ['D3', 'A3', 'D4', 'F#4']); Am = ('A2', ['A3', 'C4', 'E4', 'A4'])
HARM = [G, G, Em, C, Dm, G, Em, C, Dm, G, G, C, Dm, G]
SIL = evs('silence')[0]; S0, S1 = SIL['t'], SIL['t'] + SIL['dur']; SNAP = evs('snap')[0]['t']
FIVE = {'G2': 'D3', 'E2': 'B2', 'C3': 'G2', 'D2': 'A2', 'A2': 'E2'}

for bar, (root, ch) in enumerate(HARM):
    t0 = bt(bar)
    for k in range(8):                                       # eighth notes
        at = t0 + k * B / 2
        if S0 - .02 <= at < S1 - .02: continue                # the silence: nothing at all
        if bar == 0:                                         # hook: two single strums (they land with the ball and the title)
            if k in (0, 4): strum(ch, t0 + .3 if k == 0 else 1.25, .42, dur=2.2)
            continue
        if bar == 1 and k < 6:
            if k == 4: strum(ch, at, .4, dur=1.2)
            continue
        if bar == 13:
            if k == 0: strum(ch, at, .7, dur=3.6); bass(root, at, 3.0, .7)
            continue
        strum(ch, at, (.5 if k % 2 == 0 else .3) * (1.15 if k == 0 else 1), up=k % 2 == 1, dur=.55 if k % 2 else .8)
        if k % 2 == 0: bass(root if k in (0, 4) else (FIVE[root] if k == 2 else root), at, .5, .62 if k == 0 else .5)
        if bar >= 2 and k in (2, 6): brush(at, .34)
        if bar >= 5 and t0 < bt(7, 3): shake(at, .22 if k % 2 else .3)
        if bar >= 8 and bar < 13 and k % 2 == 0: bells(at, .3)
# the snap: loudest downbeat of the film (bar 10, beat 2)
strum(G[1], SNAP, .8, dur=1.6); bass('G1', SNAP, 1.2, .9); add(stem['perc'], S.hit('snare2', 'taps', .7), SNAP, .8, 0)

# harmonica: an original tune over Cliffs (bars 5-7) and again on the wall (bars 11-12)
TUNE = [(0, 'D5', 1), (1, 'B4', .5), (1.5, 'D5', .5), (2, 'E5', 1.5), (4, 'D5', 1), (5, 'B4', .5), (5.5, 'A4', .5), (6, 'G4', 2),
        (8, 'E5', 1), (9, 'D5', .5), (9.5, 'B4', .5), (10, 'A4', 1.5), (12, 'B4', .5), (12.5, 'D5', .5), (13, 'E5', 1), (14, 'D5', 2)]
for b0, p, d in TUNE: harm(p, bt(5) + b0 * B, d * B * .95, .5)
for b0, p, d in TUNE[:8]: harm(p, bt(11) + b0 * B, d * B * .95, .55)
harm('G4', bt(13), 3.2, .5)

# glockenspiel answers the accent ink
for e in evs('pull', accent=1): glock('D6', e['t'] + e['dur'] * .7, .45)
for e in evs('land'): glock('G6' if e.get('r', 0) == 0 else 'B5', e['t'], .5)
for e in evs('item', k=1): glock('B5', e['t'] + .1, .35)

mix = sum(S.room(stem[k], size=.35, mix=.12) * gn for k, gn in [('guitar', .9), ('bass', 1.0), ('perc', .8), ('harp', .75), ('glock', .55)])
tt = np.arange(N) / SR                                            # true silence (tails included) from S0 until the snap
gate = np.clip(np.maximum((S0 + .06 - tt) / .06, (tt - (S1 - .004)) / .004), 0, 1); mix = mix * gate[:, None]
mix = mix / max(1e-6, np.abs(mix).max()) * .8
os.makedirs(os.path.join(HERE, 'stems'), exist_ok=True)
sf.write(os.path.join(HERE, 'score.wav'), mix, SR)
print('score.wav', round(N / SR, 2), 's')
