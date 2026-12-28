// node gold/signal.test.js
require('./engine.js'); require('./signal.js');
const A = require('assert'), S = globalThis.GoldSignal, H = 36e5;
const base = (cand, x) => ({ open: [], used: [], sig: null, log: [], last: 0, cand, ...x }), buy = { id: 'flag', dir: 1, stop: 90, target: 130, key: 'k' }, buy2 = { ...buy, id: 'tb', key: 'k2' }, sell = { id: 'dt', dir: -1, stop: 110, target: 70, key: 's' };
const bar = (o, h, l, c, t = H) => ({ t, o, h, l, c });
const s = S.step(base([buy, buy2]), bar(100, 105, 98, 104));
A.deepEqual([s.sig.entry, s.sig.stop, s.sig.target, s.sig.at, s.used, s.open.length], [100, 90, 130, 0, ['k', 'k2'], 1]);      // แท่งละหนึ่งสัญญาณ
A.equal(S.step(s, bar(104, 131, 100, 130, 2 * H)).log[0].why, 'target');
A.equal(S.step(s, bar(104, 131, 89, 130, 2 * H)).sig.why, 'stop');                   // แตะทั้งคู่ นับว่าโดนหยุด
A.equal(S.step(s, bar(85, 88, 84, 86, 2 * H)).log[0].x, 85);                         // เปิดกระโดดเลยจุดหยุด ออกที่ราคาเปิด
A.equal(s.log.length, 0); A.equal(s.sig.why, undefined);                             // ไม่แก้สถานะเดิม
const two = S.step({ ...s, last: H, cand: [sell] }, bar(100, 101, 99, 100, 2 * H)); A.deepEqual([two.open.length, two.sig.dir], [2, -1]);      // สัญญาณเก่ายังไม่จบ ก็ออกใหม่ได้
const end = S.step(S.step(two, bar(100, 131, 100, 130, 3 * H)), bar(130, 131, 129, 130, 4 * H)), z = S.stats(end.log); A.deepEqual([z.n, z.win, z.lose, z.streak, end.open.length], [2, 1, 1, 1, 0]);
A.equal(S.step(base([buy]), bar(89, 95, 88, 94)).sig, null);                         // เปิดเลยจุดหยุดไปแล้ว
A.equal(S.step(base([buy]), bar(125, 126, 124, 125)).sig, null);                     // ใกล้ TP เกินไป ไม่คุ้มเสี่ยง
// ราคาสุ่ม: เดินทีละแท่งต้องได้ผลเท่ากับเดินรวดเดียว และสถานะเดิมผ่าน JSON ได้
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, C = []; let p = 3600; const J = x => JSON.parse(JSON.stringify(x));
for (let i = 0; i < 900; i++) { const o = p; let h = o, l = o; for (let k = 0; k < 8; k++) { p += (rnd() + rnd() + rnd() - 1.5) * 6; h = Math.max(h, p); l = Math.min(l, p); } C.push({ t: i * H, o, h, l, c: p }); }
let one = S.run(C.slice(0, 500)); const all = S.run(C, J(one)), half = S.run(C, S.run(C, J(one), 700));
for (let i = 501; i <= 900; i++) one = S.run(C.slice(Math.max(0, i - 400), i), J(one));
A.deepEqual(J(one), J(all)); A.deepEqual(J(half), J(all)); A(all.log.length > 3);
console.log('ผ่านทั้งหมด');
