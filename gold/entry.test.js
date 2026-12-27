// รัน: node gold/entry.test.js
require('./engine.js'); require('./entry.js'); const A = require('assert'), E = globalThis.GoldEntry;
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bar = (o, h, l, c, i) => ({ t: i * 36e5, o, h, l, c });
const run = (x, dir = 1, any) => { const C = [[110, 111, 109, 110], ...x].map((v, i) => bar(...v, i)); return E.sim(C, C.map(() => ({ dir })), 1, 100, 80, any); };
const o1 = { dir: 1, level: 3650, stop: 3600, target: 3750 };
A.deepEqual(E.order(1, 3600, 100, 3639), o1); A.deepEqual(E.order(-1, 3600, 100, 3639), { dir: -1, level: 3625, stop: 3675, target: 3525 });
A.deepEqual(E.broke(1, 3600, 100, 3639, 3655), o1); A.equal(E.broke(1, 3600, 100, 3655, 3660), null); A.equal(E.broke(-1, 3600, 100, 3639, 3655), null); A.equal(E.broke(1, 3600, 100, 3655, 3639), null); A.equal(E.broke(0, 3600, 100, 3639, 3655), null);
A.equal(E.broke(1, 3600, 100, 3610, 3655).level, 3650); A.equal(E.broke(-1, 3600, 100, 3655, 3605).level, 3625);           // ข้ามหลายแนว ใช้แนวไกลสุด
A.deepEqual(E.minors(3600, 100, 3500, 3700), [3525, 3550, 3575, 3625, 3650, 3675]); A(E.isMain(3600, 100, 3900) && !E.isMain(3600, 100, 3625)); console.log('ok   แนวและการปิดทะลุ');
// แนวรองห่าง 20 หยุด 40 เป้า 80 (แนวหลักห่าง 80)
let t = run([[110, 123, 109, 122], [123, 126, 118, 125], [125, 201, 124, 200]])[0]; A(t.i === 2 && t.entry === 123 && t.level === 120 && t.why === 'target' && Math.abs(t.r - (77 - 123 * .00012) / 43) < 1e-9);
A.equal(run([[110, 125, 109, 118], [118, 119, 112, 115]]).hold, null);                                      // ไส้ทะลุแต่ปิดไม่ทะลุ ไม่เข้า
A.equal(run([[110, 123, 109, 122], [123, 126, 118, 125]], -1).hold, null);                                  // ทะลุสวนทิศ ไม่เข้า
A.equal(run([[110, 123, 109, 122], [123, 205, 79, 100]])[0].why, 'stop');                                  // แท่งเดียวชนหมด นับว่าแพ้
t = run([[110, 111, 97, 98], [98, 99, 90, 92], [92, 93, 19, 25]], -1)[0]; A(t.dir === -1 && t.entry === 98 && t.level === 100 && t.why === 'target'); console.log('ok   กติกาเข้าออก');
const walk = n => { let p = 3600; return Array.from({ length: n }, (_, i) => { const o = p; let h = p, l = p; for (let j = 0; j < 40; j++) { p += (r() - .5) * 2; h = Math.max(h, p); l = Math.min(l, p); } return bar(o, h, l, p, i); }); };
const all = [], grade = {}; for (let k = 0; k < 12; k++) {
  const C = walk(900), S = C.map((_, i) => i < 59 ? null : E.state(C, i)), x = E.analyze(C, S, 60, 3600, 25); all.push(...x.T); grade[x.grade] = (grade[x.grade] || 0) + 1;
  if (!k) { const D = C.slice(0, 600); A.deepEqual(E.sim(D, D.map((_, i) => i < 59 ? null : E.state(D, i)), 60, 3600, 25), x.T.filter(t => t.j < 600)); console.log('ok   ไม่เห็นอนาคต'); }
}
const q = E.stat(all); console.log('     ราคาสุ่ม', q.n, 'ไม้', q.r.toFixed(3) + 'R', JSON.stringify(grade)); A(q.r < .1 && q.r > -.3 && (grade.pass || 0) <= 1); console.log('ผ่านทั้งหมด');
