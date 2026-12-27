// รัน: node gold/entry.test.js
require('./engine.js'); require('./entry.js'); const A = require('assert'), E = globalThis.GoldEntry;
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bar = (o, h, l, c, i) => ({ t: i * 36e5, o, h, l, c });
A.deepEqual(E.minors(3600, 100, 3500, 3700), [3525, 3550, 3575, 3625, 3650, 3675]); console.log('ok   แนวรอง');
A.equal(E.firstBreak([{ status: 'confirmed', breakIdx: 9 }, { status: 'confirmed', breakIdx: 8 }, { status: 'forming', breakIdx: null }], 10).length, 1);
const o = { id: 'flag', dir: 1, level: 110, stop: 100, target: 130, atr: 5 }, run = (x, dir = 1, any) => { const C = [[108, 113, 107, 112], ...x].map((v, i) => bar(...v, i)); return E.sim(C, C.map((_, i) => i ? { f: [] } : { dir, f: [o] }), 1, any); };
let t = run([[112, 118, 109, 117], [117, 131, 116, 130]])[0]; A(t.i === 1 && t.entry === 112 && t.why === 'target' && Math.abs(t.r - (18 - 112 * .00012) / 12) < 1e-9);
A.equal(run([[112, 131, 99, 120]])[0].why, 'stop');                                                        // แท่งเดียวชนหมด นับว่าแพ้
A.equal(run([[112, 118, 109, 117]], -1).hold, null); A(run([[112, 118, 109, 117]], -1, true).hold);         // สวนทิศ ไม่เข้า
A.equal(run([[129.8, 135, 128, 131]]).length, 0); A.equal(run([[99, 101, 95, 98]]).length, 0);              // เปิดกระโดดเลยเป้าหรือจุดหยุด ไม่เข้า
console.log('ok   กติกาเข้าออก');
const walk = n => { let p = 3600; return Array.from({ length: n }, (_, i) => { const o = p; let h = p, l = p; for (let j = 0; j < 40; j++) { p += (r() - .5) * 2; h = Math.max(h, p); l = Math.min(l, p); } return bar(o, h, l, p, i); }); };
const all = []; for (let k = 0; k < 8; k++) {
  const C = walk(1000), S = C.map((_, i) => i < 59 ? null : E.state(C, i)), T = E.sim(C, S, 60, true); all.push(...T);
  if (!k) { const D = C.slice(0, 700); A.deepEqual(E.sim(D, D.map((_, i) => i < 59 ? null : E.state(D, i)), 60, true), T.filter(x => x.j < 700)); console.log('ok   ไม่เห็นอนาคต'); }
}
const q = E.stat(all); console.log('     ราคาสุ่ม', q.n, 'ไม้', q.r.toFixed(3) + 'R ±' + q.se.toFixed(2)); A(q.n > 20 && Math.abs(q.r) < 2.5 * q.se + .05 && E.grade(q) !== 'pass'); console.log('ผ่านทั้งหมด');
