// node gold/signal.test.js
require('./engine.js'); require('./signal.js');
const A = require('assert'), S = globalThis.GoldSignal, H = 36e5;
const base = (cand, x) => ({ pos: null, used: [], trade: null, last: 0, cand, ...x }), buy = { id: 'flag', dir: 1, stop: 90, target: 130, key: 'k' }, sell = { id: 'dt', dir: -1, stop: 110, target: 70, key: 's' };
const bar = (o, h, l, c, t = H) => ({ t, o, h, l, c });
let s = S.step(base([buy]), bar(100, 105, 98, 104));
A.deepEqual([s.pos.entry, s.pos.stop, s.pos.target, s.pos.at, s.used], [100, 90, 130, 0, ['k']]);
A.equal(S.step(s, bar(104, 131, 100, 130, 2 * H)).trade.why, 'target');
A.equal(S.step(s, bar(104, 131, 89, 130, 2 * H)).trade.why, 'stop');                 // แตะทั้งคู่ นับว่าโดนหยุด
A.equal(S.step(s, bar(85, 88, 84, 86, 2 * H)).trade.x, 85);                          // เปิดกระโดดเลยจุดหยุด ออกที่ราคาเปิด
A.equal(s.trade, null); A(s.pos);                                                                 // ไม่แก้สถานะเดิม
let z = S.step(base([sell]), bar(100, 101, 99, 100)); A.equal(z.pos.target, 70);
A.equal(S.step(base([buy]), bar(89, 95, 88, 94)).pos, null);                         // เปิดเลยจุดหยุดไปแล้ว ไม่เข้า
let q = S.step(base([buy]), bar(100, 101, 99, 100)); for (let i = 1; i < 300; i++) q = S.step(q, bar(100, 101, 99, 100)); A(q.pos);      // ไม่มีเวลาปิด
A.equal(S.step(base([buy]), bar(125, 126, 124, 125)).pos, null);                      // เปิดใกล้เป้าเกินไป ไม่คุ้มเสี่ยง
{ const t = S.step(s, bar(104, 131, 100, 130, 2 * H)), u = S.step({ ...S.step({ ...t, cand: [buy] }, bar(100, 101, 99, 100, 3 * H)), last: 3 * H }, bar(100, 101, 80, 85, 4 * H)); s = S.stats(u.log); }
A.deepEqual([s.n, s.win, s.lose, s.streak], [2, 1, 1, 1]); A(Math.abs(s.sum - (3 - 0.0012 - 1 - 0.0012)) < 1e-9);
// ราคาสุ่ม: เดินทีละแท่งต้องได้ผลเท่ากับเดินรวดเดียว และสถานะเดิมผ่าน JSON ได้
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, C = []; let p = 3600, n = 0;
for (let i = 0; i < 900; i++) { const o = p; let h = o, l = o; for (let k = 0; k < 8; k++) { p += (rnd() + rnd() + rnd() - 1.5) * 6; h = Math.max(h, p); l = Math.min(l, p); } C.push({ t: i * H, o, h, l, c: p }); }
let one = S.run(C.slice(0, 500)), all = S.run(C, JSON.parse(JSON.stringify(one)), () => n++);
for (let i = 501; i <= 900; i++) one = S.run(C.slice(Math.max(0, i - 400), i), JSON.parse(JSON.stringify(one)));
A.deepEqual(JSON.parse(JSON.stringify(one)), JSON.parse(JSON.stringify(all))); A(n > 3);
console.log('ผ่านทั้งหมด');
