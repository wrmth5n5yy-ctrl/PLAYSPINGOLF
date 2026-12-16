// PLAYSPINGOLF build: bundles the 3D engine and assembles the game page.
//   node build.mjs         build public/engine.js and public/index.html
//   node build.mjs --check also confirm the committed public files are up to date
// The game files in client/game/ share one scope (they used to be one script), so they are joined in file-name order.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url));
const rd = p => fs.readFileSync(path.join(root, p), 'utf8');
const list = (d, ext) => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith(ext)).sort().map(f => path.join(d, f));

async function engine() {
  const { build } = await import(new URL('./engine/node_modules/esbuild/lib/main.js', import.meta.url));
  await build({ entryPoints: [path.join(root, 'engine/src/index.js')], bundle: true, format: 'iife', minify: true, target: 'es2020',
    outfile: path.join(root, 'public/engine.js'), legalComments: 'eof', logLevel: 'warning' });
}
function page() {
  const css = list('client/css', '.css').map(rd).join('\n');
  const game = list('client/game', '.js').map(rd).join('\n').replace('/*@@PIN_FLIGHT@@*/', () => rd('src/pin.mjs').replace('export function', 'function'));
  // version stamp on the engine link so browsers never pair a new page with an old cached engine
  const ev = createHash('sha1').update(fs.readFileSync(path.join(root, 'public/engine.js'))).digest('hex').slice(0, 10);
  const out = rd('client/index.html').replace('/*@@CSS@@*/', () => css).replace('/*@@GAME@@*/', () => game).replace('<script src="/engine.js"></script>', `<script src="/engine.js?v=${ev}"></script>`);
  fs.writeFileSync(path.join(root, 'public/index.html'), out);
  return out;
}
const check = process.argv.includes('--check');
const before = check ? { p: rd('public/index.html') } : null;
if (!process.argv.includes('--page-only')) await engine();
const out = page();
if (check && before.p !== out) { console.error('public/index.html was out of date; rebuilt it'); process.exitCode = 1; }
console.log('built public/index.html', (out.length / 1024 | 0) + ' KB' + (process.argv.includes('--page-only') ? '' : ', public/engine.js ' + (fs.statSync(path.join(root, 'public/engine.js')).size / 1024 | 0) + ' KB'));
