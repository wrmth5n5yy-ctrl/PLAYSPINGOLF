// A banned player must not be able to get someone else banned. Run: node tests/ban-link.mjs
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
const kv=new Map(), BANS={get:async k=>kv.has(k)?kv.get(k):null,put:async(k,v)=>{kv.set(k,v)},delete:async k=>{kv.delete(k)},list:async({prefix})=>({keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true})};
globalThis.caches={default:{match:async()=>null,put:async()=>{},delete:async()=>{}}};
const ask=async q=>(await worker.fetch(new Request('https://x/api/isbanned?'+q),{BANS})).json();
const victim='pvictim0000001',vDev='victimdev001',bad='pcheater000001',badDev='cheaterdev01';
await ask(`did=${vDev}&uid=${victim}&pair=1`); await ask(`did=${badDev}&uid=${bad}&pair=1`);
kv.set('b:'+badDev,JSON.stringify({name:'cheater'}));
assert.equal((await ask(`did=${badDev}&uid=${bad}`)).banned,true);
assert.equal((await ask(`uid=${bad}`)).banned,true,'the cheater\'s own Player ID is covered too');
await ask(`did=${badDev}&uid=${victim}`); await ask(`did=${vDev}&uid=${bad}`);
assert.equal((await ask(`did=${vDev}&uid=${victim}`)).banned,false,'an innocent player stays unbanned');
await ask(`did=${badDev}&uid=${victim}&pair=1`);
assert.equal((await ask(`did=${vDev}&uid=${victim}`)).banned,false,'a pairing cannot be overwritten');
console.log('ban links are safe');
