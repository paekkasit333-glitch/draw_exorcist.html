// รัน: node gold/sim.test.js
require('./engine.js'); require('./sim.js'); const A = require('assert'), { step, WAYS, stats, init, next, live, limit, COST } = globalThis.GoldSim, H = 36e5;
const bar = (t, o, h, l, c) => ({ t, o, h, l, c }), z = { open: [], log: [] }, near = (a, b) => A(Math.abs(a - b) < 1e-9, `${a} ${b}`), w = WAYS.h4;
const g = (id, dir, stop, x = {}) => ({ id, dir, stop, level: 100, atr: 4, mac: dir, early: false, ...x }), S = [g('dt', -1, 110)], b0 = bar(0, 100, 101, 99, 100), flat = bar(H, 100, 101, 99, 100);
A.equal(step(w, z, S, 1, b0).open.length, 0, 'สวนทิศ 4H ไม่เข้า'); A.equal(step(w, z, S, 0, b0).open.length, 0); A.equal(step(w, z, [g('dt', -1, 110, { mac: 1 })], -1, b0).open.length, 0, 'MACD สวน ไม่เข้า');
const p = step(w, z, S, -1, b0), o = p.open[0]; A.deepEqual([o.entry, o.stop, o.target, o.risk, o.tf], [100, 110, 70, 10, '4h']); A.equal(z.open.length, 0); A.equal(step(WAYS.h1, z, S, -1, b0).open[0].target, 50, '1H TP 1:5');
let x = step(w, p, [], -1, bar(H, 100, 111, 60, 80)); A.equal(x.log[0].why, 'stop', 'แตะทั้งคู่นับเป็น SL'); near(x.log[0].r, -1 - COST * 10); A.equal(p.open.length, 1);
A.equal(step(w, p, [], -1, bar(H, 115, 116, 112, 113)).log[0].x, 115, 'เปิดเลย SL ได้ราคาเปิด'); x = step(w, p, [], -1, bar(H, 80, 81, 69, 75)); A.equal(x.log[0].why, 'target'); near(x.log[0].r, 3 - COST * 10);
const win = bar(H, 90, 91, 89, 90), bad = bar(H, 105, 106, 104, 105), up = [g('db', 1, 70, { level: 90 })];
x = step(w, p, [], -1, win, -1); A.deepEqual([x.log[0].why, x.log[0].x, x.open.length], ['swing', 90, 0], 'LL ใหม่ ปิด Sell ที่กำไร'); A.equal(step(w, p, [], -1, win, 1).open.length, 1, 'HH ไม่ปิด Sell'); A.equal(step(w, p, [], -1, bad, -1).open.length, 1, 'ขาดทุนอยู่ ไม่ปิดเพราะ LL');
x = step(w, p, up, 1, win); A.deepEqual([x.log[0].why, x.open.map(q => q.dir).join()], ['flip', '1'], 'รูปกลับฝั่ง ปิดแล้วเปิดฝั่งใหม่'); A.equal(step(w, p, [{ ...up[0], early: true }], -1, win).open.length, 1, 'รูปก่อนครบไม่ใช้ปิด'); x = step(w, p, up, 1, bad); A.deepEqual(x.open.map(q => q.dir), [-1], 'ขาดทุนอยู่ถือต่อ และไม่เปิดสวน');
{ const e = v => step(w, z, [g('db', 1, 90)], 1, bar(0, v, v + 1, v - 1, v)).open.length; A.equal(e(104), 1, 'เลยเส้นพอดี 1 ATR ยังเข้า'); A.equal(e(104.1), 0, 'ไล่ราคา ไม่เข้า'); near(limit(S[0]), 96); }
{ const n = [g('db', 1, 90), g('db', 1, 90), g('tb', 1, 90), g('fw', 1, 90, { early: true }), g('rb', 1, 90)], a = step(w, z, n, 1, b0); A.deepEqual(a.open.map(q => q.id), ['db', 'tb', 'fw'], 'ไม่เกิน 3 ไม้ รูปซ้ำไม่เปิด'); A.equal(step(w, a, [g('x', 1, 90)], 1, flat).open.length, 3); A.equal(step(w, a, [], 1, bar(H, 100, 101, 89, 95)).log.filter(q => q.why === 'stop').length, 3, 'ผิดทางเสียพร้อมกัน'); }
A.deepEqual(stats([{ r: 3, risk: 10 }, { r: -1, risk: 5 }, { r: -1, risk: 5 }]), { n: 3, win: 1, lose: 2, r: 1, pt: 2000, streak: 2 });
// ไล่รวดเดียวกับหยุดพักแล้วเก็บเฉพาะ 400 แท่งท้าย ต้องได้ผลเดียวกัน
let s = 11, q = 3000; const r = () => (s = s * 16807 % 2147483647) / 2147483647, mk = Array.from({ length: 3400 }, (_, i) => { const o = q, c = q += (r() - .5) * 16; return bar(i * H, o, Math.max(o, c) + r() * 5, Math.min(o, c) - r() * 5, c); });
const F = []; for (let i = 0; i + 4 <= mk.length; i += 4) { const a = mk.slice(i, i + 4); F.push(bar(a[0].t, a[0].o, Math.max(...a.map(b => b.h)), Math.min(...a.map(b => b.l)), a[3].c)); }
A.equal(init(mk.slice(0, 1500), F, 1499 * H), null, 'ข้อมูล 4H ไม่พอ'); const at = 2000; let a = init(mk, F, at * H), b = JSON.parse(JSON.stringify(a)); A.equal(a.last, (at - 1) * H);
for (let i = at; i < mk.length; i++) { a = next(a, mk, F, i); const W = mk.slice(i - 399, i + 1), f = F.filter(c => c.t + 4 * H <= (i + 1) * H).slice(-400); b = JSON.parse(JSON.stringify(next(b, W, f, W.length - 1))); }
A.deepEqual(JSON.parse(JSON.stringify(a)), b); A(a.v.h1.log.length > 0 && a.v.h4.log.length + a.v.h4.open.length > 0, 'มีไม้ให้ทดสอบ'); const keep = JSON.stringify(a); live(a, mk.at(-1)); A.equal(JSON.stringify(a), keep, 'live ไม่แก้สถานะ');
console.log('sim ok', Object.entries(a.v).map(([k, v]) => k + ' ' + v.log.length).join(' '));
