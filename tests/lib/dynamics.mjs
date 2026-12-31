// Loads the game's own physics files (and club table) for the tests: no copies, so a test can never pass on old physics.
import fs from 'fs'; import vm from 'vm';
const dir = new URL('../../client/game/', import.meta.url);
export function load() {
  const X = {}; vm.createContext(X);
  const src = fs.readdirSync(dir).filter(f => f.startsWith('00-dyn-')).sort().map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const names = [...src.matchAll(/^(?:const|let|function) (\w+)/gm)].map(m => m[1]);
  vm.runInContext(src + '\nObject.assign(this,{' + names.join(',') + '});', X);
  const main = fs.readFileSync(new URL('00-physics.js', dir), 'utf8');
  X.CLUBS = vm.runInContext('(' + main.match(/const CLUBS = (\[[\s\S]*?\n\]);/)[1] + ')', X);
  X.LIES = vm.runInContext('(' + main.match(/const LIES = (\{[\s\S]*?\n\});/)[1] + ')', X);
  return X;
}
