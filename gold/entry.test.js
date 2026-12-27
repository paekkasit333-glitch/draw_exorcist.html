// รัน: node gold/entry.test.js
require('./engine.js'); require('./entry.js'); const A = require('assert'), E = globalThis.GoldEntry;
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bar = (o, h, l, c, i) => ({ t: i * 36e5, o, h, l, c });
const flat = Array.from({ length: 60 }, (_, i) => bar(110, 111, 109, 110, i)), run = (x, f, b = 100, st = 20) => E.sim([...flat, ...x.map((v, i) => bar(...v, 60 + i))], new Int8Array(400), b, st, { sl: .5, tp: 1, follow: false, ...f });
let t = run([[110, 111, 99, 105], [105, 121, 104, 120]], { type: 'bounce' })[0]; A(t.dir === 1 && t.entry === 100 && t.why === 'target' && Math.abs(t.r - (20 - .012) / 10) < 1e-9);
t = run([[110, 121, 89, 100]], { type: 'bounce' })[0]; A(t.why === 'stop');                                  // แท่งเดียวชนหมด นับว่าแพ้
t = run([[110, 125, 109, 124], [124, 141, 123, 140]], { type: 'break' })[0]; A(t.dir === 1 && t.level === 120 && t.entry === 124 && t.why === 'target' && Math.abs(t.risk - 14) < 1e-9);
t = run([[110, 125, 109, 124], [124, 126, 119, 125], [125, 141, 124, 140]], { type: 'retest' })[0]; A(t.entry === 120 && t.why === 'target');
A.equal(run([[110, 125, 109, 124], [124, 126, 119, 125]], { type: 'break', follow: true }).length, 0); 
{ const n = run([[110, 125, 109, 124]], { type: 'retest' }).now, h = run([[110, 125, 109, 124], [124, 126, 119, 125]], { type: 'retest' }).now; A.deepEqual([n.dir, n.level, n.stop, n.target, !!n.hold], [1, 120, 110, 140, false]); A(h.hold && h.entry === 120); A.equal(run([[110, 112, 109, 111]], { type: 'break' }).now, null); }
console.log('ok   กติกาเข้าออก');
const walk = (n, v) => { let p = 3600; return Array.from({ length: n }, (_, i) => { const o = p; let h = p, l = p; for (let j = 0; j < 40; j++) { p += (r() - .5) * v; h = Math.max(h, p); l = Math.min(l, p); } return bar(o, h, l, p, i); }); };
const C = walk(3000, 2), tr = E.trends(C); for (const f of E.FORMULAS) { const full = E.sim(C, tr, 3600, 25, f), D = C.slice(0, 2000), part = E.sim(D, E.trends(D), 3600, 25, f); A.deepEqual(part, full.filter(x => x.j < 2000)); }
console.log('ok   ไม่เห็นอนาคต');
const g = {}; for (let k = 0; k < 12; k++) { const W = walk(4000, 2), q = E.trends(W); for (const f of E.FORMULAS) (g[f.type] ??= []).push(...E.sim(W, q, 3600, 25, f)); }
for (const k in g) { const x = E.stat(g[k]); console.log('     ราคาสุ่ม', k, x.n, x.r.toFixed(3) + 'R'); A(Math.abs(x.r) < .09, k); } console.log('ok   ราคาสุ่มไม่มีกำไรปลอม');
const grade = {}; for (let k = 0; k < 150; k++) { const x = E.analyze(walk(3000, 2), 3600, 25); if (x.grade === 'none') A(x.rank.every(y => y.train.r <= 0 && y.train.r <= x.best.train.r)); grade[x.grade || 'fewdata'] = (grade[x.grade || 'fewdata'] || 0) + 1; } A(grade.none > 0); console.log('     ราคาสุ่ม 150 ชุด ได้ผลตัดสิน', JSON.stringify(grade)); A((grade.pass || 0) <= 15);
A.deepEqual(E.plan({ type: 'bounce', sl: .5, tp: 1, follow: false }, 3600, 50, 3616, 0).map(o => [o.dir, o.level, o.stop, o.target]), [[-1, 3700, 3725, 3650], [-1, 3650, 3675, 3600], [1, 3600, 3575, 3650], [1, 3550, 3525, 3600]]); console.log('ผ่านทั้งหมด');
