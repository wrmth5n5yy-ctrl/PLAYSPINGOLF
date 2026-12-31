# PLAYSPIN Dynamics

The physics behind every shot. Updated 2026-12-31. The game and the tests load the same files.

| File in `client/game/` | What it does |
|---|---|
| `00-dyn-1-air.js` | Air density, wind by height, drag, lift, the flight step |
| `00-dyn-2-ground.js` | Surfaces, bounce, roll, putting, the cup |
| `00-dyn-3-impact.js` | Club meets ball: face, path, loft, attack, strike point, left- and right-handed |
| `00-dyn-4-objects.js` | Tree trunks, leaves, branches, the flagstick, holing out from the air |
| `00-dyn-6-swing.js` | PLAYSPIN Precision: reads a swing from finger, mouse or controller |
| `00-dyn-5-shot.js` | Units, launch-monitor launches, the test bench |

Units: yards, seconds, radians per second. Degrees only for impact inputs. The step is 1/120 s at any frame rate.

## Measured facts (from published sources)
- 23 Tour averages for ball speed, launch, spin, apex, landing angle and carry: [TrackMan averages](https://support.trackmangolf.com/hc/en-us/article_attachments/7349802113051). The newer 2023-season averages are a little longer ([Golf Monthly](https://www.golfmonthly.com/tour/how-far-pga-tour-players-hit-every-club-in-the-bag)) and were not used because we lack every column.
- Tour 6 iron in a 20 mph wind: 39 yd shorter into it, 23 yd longer with it ([summary of a TrackMan study](https://thegolfperformancecenter.com/?p=6507)).
- 155 mph drive: 2 to 2.5 yd per 10 F and 2.5 to 4.5 yd per 1,000 ft. Two write-ups of the same researcher's work disagree on altitude ([2018](https://golf.com/instruction/heat-altitude-affect-golf-ball-distance/), [2019](https://golf.com/instruction/weather-conditions-effect-golf-ball/)).

## Results of our tests
| Check | Before | Now | Real |
|---|---|---|---|
| Typical carry error, 23 Tour shots | 4.4 yd | 2.5 yd | |
| Worst carry error | about 11 yd | about 5 yd | |
| Typical landing-angle error | 4.3 deg | 2.5 deg | |
| PGA Tour driver carry | 264 yd | 271 yd | 275 yd |
| Flight step error on that drive, 10 mph headwind | 0.7 yd | under 0.05 yd | |
| Not used in the fit: Tour 6 iron, 20 mph headwind / tailwind | | -37 / +20 yd | -39 / +23 yd |
| Not used in the fit: per 1,000 ft / per 10 F | none | +4.1 / +2.5 yd | 2.5 to 4.5 / 2 to 2.5 yd |

Leaving each Tour shot out of the fit in turn gives a typical carry error of 3.6 yd on the one left out.

## Engineering assumptions (reasonable, not measured by us)
- Eight fitted drag and lift numbers. They match Tour shots, not a particular ball.
- Spin fades 3.5% per second. Wind follows the 1/7 power law from its 10 metre value.
- Bounce uses Penner's landing model with our own numbers for each surface.
- Cup capture follows Holmes (1991): about 1.63 m/s at most over the middle, less towards the edge. How a lipped ball turns is our own.
- Tree, branch and flagstick bounces are our own estimates.
- Course elevations and temperatures (`CLIMATE` in `02b-terrain.js`) are typical values for each setting.
- Impact effects such as gear effect and strike loss are simplified formulas, not a club and ball collision solver.

## PLAYSPIN Precision (the swing)
Measured from each swing: backswing length (power) and speed, downswing speed, tempo, pause at the top, line through impact (path), where it crosses the line (face), sideways wobble (toe or heel) and whether it slows into the ball (thin). No random numbers.
Good tempo is taken as 3 to 1, back to down. The tolerance and every penalty are our own game-design numbers.
Typical 7 iron miss in our made-up-hand test, 150 yd: steady hand 1.6 yd on Amateur and 2.5 on Simulation; shaky hand 8.7 and 14.1. These are simulated hands, not real players.

## Not modelled yet
Cold-ball speed loss, gusts during flight, wind on a rolling ball, shelter from trees, mud on the ball. Separate deep rough, first cut, fescue, cart path, dirt, mud and rock surfaces are planned for Phase 3.

## Running the tests
```
node tests/flight-benchmark.mjs
node tests/swing-physics.mjs
node tests/dynamics.mjs log.json
node tests/swing-input.mjs
python3 -m http.server 8123 -d public
NODE_PATH=<folder with playwright> node tests/dynamics-game.mjs http://localhost:8123/   (and swing-devices.mjs)
```
