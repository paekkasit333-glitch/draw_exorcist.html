// รัน: node gold/entry.test.js
require('./engine.js'); require('./entry.js'); const A = require('assert'), E = globalThis.GoldEntry;
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bar = (o, h, l, c, i) => ({ t: i * 36e5, o, h, l, c });
const run = (x, dir = 1, pat = 'flag', any) => { const C = [[110, 111, 109, 110], ...x].map((v, i) => bar(...v, i)); return E.sim(C, C.map(() => ({ dir, pat })), 1, 100, 80, any); };
A.deepEqual(E.order(1, 3600, 100, 3639), { dir: 1, level: 3625, stop: 3575, target: 3725 }); A.deepEqual(E.order(-1, 3600, 100, 3639), { dir: -1, level: 3650, stop: 3700, target: 3550 }); A.equal(E.order(1, 3600, 100, 3610).level, 3600);
A.deepEqual(E.minors(3600, 100, 3500, 3700), [3525, 3550, 3575, 3625, 3650, 3675]); A(E.isMain(3600, 100, 3900) && !E.isMain(3600, 100, 3625)); console.log('ok   แนวรอง');
// แนวรองห่าง 20 หยุด 40 เป้า 80 (แนวหลักห่าง 80)
let t = run([[110, 111, 99, 105], [105, 181, 104, 170]])[0]; A(t.dir === 1 && t.entry === 100 && t.why === 'target' && Math.abs(t.r - (80 - .012) / 40) < 1e-9);
t = run([[110, 121, 109, 118], [118, 119, 39, 60]], -1)[0]; A(t.dir === -1 && t.entry === 120 && t.why === 'target');
A.equal(run([[110, 185, 59, 100]])[0].why, 'stop');                                                        // แท่งเดียวชนหมด นับว่าแพ้
A(!run([[110, 121, 99, 100]], 1, null).hold && !run([[110, 121, 99, 100]], 1, null).length);                 // ไม่มีแพทเทิร์น ไม่เข้า
A(!run([[110, 121, 109, 119]], 1).hold); A(run([[110, 111, 99, 105]]).hold.entry === 100);                   // ขาขึ้นไม่ Sell ที่แนวต้าน
A.equal(E.match([{ dir: 1, status: 'done' }, { dir: -1, status: 'forming' }, { dir: -1, both: true, status: 'confirmed' }], 1).length, 0); A.equal(E.match([{ dir: -1, both: true, status: 'forming' }], 1).length, 1);
console.log('ok   กติกาเข้าออก');
const walk = n => { let p = 3600; return Array.from({ length: n }, (_, i) => { const o = p; let h = p, l = p; for (let j = 0; j < 40; j++) { p += (r() - .5) * 2; h = Math.max(h, p); l = Math.min(l, p); } return bar(o, h, l, p, i); }); };
const all = [], grade = {}; for (let k = 0; k < 12; k++) {
  const C = walk(900), S = C.map((_, i) => i < 59 ? null : E.state(C, i)), x = E.analyze(C, S, 60, 3600, 25); all.push(...x.T); grade[x.grade] = (grade[x.grade] || 0) + 1;
  if (!k) { const D = C.slice(0, 600); A.deepEqual(E.sim(D, D.map((_, i) => i < 59 ? null : E.state(D, i)), 60, 3600, 25), x.T.filter(t => t.j < 600)); console.log('ok   ไม่เห็นอนาคต'); }
}
const q = E.stat(all); console.log('     ราคาสุ่ม', q.n, 'ไม้', q.r.toFixed(3) + 'R', JSON.stringify(grade)); A(q.r < .1 && q.r > -.3 && (grade.pass || 0) <= 1); console.log('ผ่านทั้งหมด');
