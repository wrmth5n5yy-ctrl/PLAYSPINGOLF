// Page contract for the render tools: DUR, render(t), EV, TEXTS(t), READY.
import { setup, render, texts } from './film.js';
await Promise.all(['900 40px BigShoulders', '600 40px Outfit', '700 40px Outfit'].map(f => document.fonts.load(f, 'A')));
const TL = setup(document.getElementById('c'));
window.DUR = TL.dur; window.EV = TL.ev; window.render = render; window.TEXTS = texts; window.READY = true;
