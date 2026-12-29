// รัน: node gold/sim.test.js
require('./engine.js'); require('./sim.js'); const A = require('assert'), { step, WAYS, stats, init, next, live, COST } = globalThis.GoldSim, H = 36e5;
const z = { open: null, log: [] }, bar = (t, o, h, l, c) => ({ t, o, h, l, c }), S = [{ id: 'dt', dir: -1, stop: 110 }], near = (a, b) => A(Math.abs(a - b) < 1e-9, `${a} ${b}`);
A.equal(step(WAYS.cut, z, S, 1, bar(0, 100, 101, 99, 100)), z, 'สวนทิศ 4H ไม่เข้า'); A.equal(step(WAYS.cut, z, S, 0, bar(0, 100, 101, 99, 100)), z);
const p = step(WAYS.cut, z, S, -1, bar(0, 100, 101, 99, 100)); A.deepEqual([p.open.entry, p.open.stop, p.open.target, p.open.risk], [100, 110, 70, 10]); A.equal(z.open, null);
A.equal(step(WAYS.run, z, S, -1, bar(0, 100, 101, 99, 100)).open.target, null);
let x = step(WAYS.cut, p, [], -1, bar(H, 100, 111, 60, 80)); A.equal(x.log[0].why, 'stop', 'แตะทั้งคู่นับเป็น SL'); near(x.log[0].r, -1 - COST * 10);
A.equal(step(WAYS.cut, p, [], -1, bar(H, 115, 116, 112, 113)).log[0].x, 115, 'เปิดเลย SL ได้ราคาเปิด');
x = step(WAYS.cut, p, [], -1, bar(H, 80, 81, 69, 75)); A.equal(x.log[0].why, 'target'); near(x.log[0].r, 3 - COST * 10);
const up = [{ id: 'db', dir: 1, stop: 70 }];
x = step(WAYS.cut, p, up, 1, bar(H, 95, 96, 94, 95)); A.deepEqual([x.log[0].why, x.log[0].x, x.open], ['flip', 95, null], 'มีกำไรและรูปกลับฝั่ง ออก ไม่เปิดไม้ใหม่ในแท่งเดียวกัน');
A(step(WAYS.cut, p, up, 1, bar(H, 105, 106, 104, 105)).open, 'ขาดทุนอยู่ ถือต่อถึง SL'); A.equal(step(WAYS.run, p, up, 1, bar(H, 105, 106, 104, 105)).log[0].why, 'flip'); A(step(WAYS.fix, p, up, 1, bar(H, 95, 96, 94, 95)).open);
{ const c = [{ id: 'db', dir: 1, stop: 90, level: 99, atr: 4 }], e = o => step(WAYS.cut, z, c, 1, bar(0, o, o + 1, o - 1, o)).open;
  A(e(103), 'เลยเส้นพอดี 1 ATR ยังเข้า'); A.equal(e(103.1), null, 'ไล่ราคา ไม่เข้า'); c[0].mac = -1; A.equal(e(100), null, 'MACD สวน ไม่เข้า'); c[0].mac = 1; A(e(100)); A.equal(step(WAYS.run, p, c, 1, bar(H, 105, 106, 104, 105)).log[0].why, 'flip', 'ออกเมื่อกลับฝั่งไม่ดูระยะ'); }
{ const o = { id: 'sym', dir: -1, stop: 3665.77, level: 3594.5, line: 3583.23, atr: 10.18, mac: -1 }, f = (w, x) => step(w, { open: w.max ? [] : null, log: [] }, [o], -1, bar(0, x, x + 1, x - 1, x)).open;
  A.equal(f(WAYS.cut, 3582), null); A.equal(f(WAYS.multi, 3582).length, 1, 'ใกล้แนวที่เพิ่งผ่าน เข้าได้'); A.equal(f(WAYS.multi, 3577.9).length, 0, 'ไกลทั้งคู่ ไม่เข้า'); near(globalThis.GoldSim.limit(WAYS.multi, o), 3578.14); }
{ const w = WAYS.multi, m = { open: [], log: [] }, s = (id, x = {}) => ({ id, dir: 1, stop: 90, ...x }), n = [s('db'), s('db'), s('tb'), s('fw', { early: true }), s('rb')];
  A.equal(step(WAYS.cut, z, [s('fw', { early: true })], 1, bar(0, 100, 101, 99, 100)).open, null, 'วิธีเดิมไม่ใช้รูปก่อนครบ');
  const a = step(w, m, n, 1, bar(0, 100, 101, 99, 100)); A.deepEqual(a.open.map(p => p.id), ['db', 'tb', 'fw'], 'ไม่เกิน 3 ไม้ รูปซ้ำไม่เปิด'); A.equal(m.open.length, 0);
  A.equal(step(w, a, [s('rb')], 1, bar(H, 100, 101, 99, 100)).open.length, 3); A.equal(step(w, { ...a, open: a.open.slice(0, 2) }, [{ id: 'dt', dir: -1, stop: 110 }], -1, bar(H, 99, 99.5, 98, 99)).open.length, 2, 'ถืออยู่ฝั่งหนึ่ง ไม่เปิดสวน และขาดทุนอยู่ยังไม่ออก');
  const x = step(w, a, [{ id: 'dt', dir: -1, stop: 115 }], -1, bar(H, 105, 106, 104, 105)); A.deepEqual([x.log.length, x.log[0].why, x.open.map(p => p.dir).join()], [3, 'flip', '-1'], 'กลับฝั่งปิดทุกไม้ที่กำไร แล้วเปิดฝั่งใหม่ได้');
  A.equal(step(w, a, [], 1, bar(H, 100, 101, 89, 95)).log.filter(t => t.why === 'stop').length, 3, 'ผิดทางเสียพร้อมกัน 3 ไม้'); }
{ const w = WAYS.add, P = { id: 'db', dir: 1, t: 0, entry: 100, stop: 90, risk: 10, target: 130 }, m = { open: [P], log: [] }, lim = [{ dir: 1, line: 98, atr: 4, n: 1 }], go = (s, b, sig = []) => step(w, s, sig, 1, b, lim);
  const a = go(m, bar(H, 101, 102, 97, 100)), e = a.open[1]; A.deepEqual([a.open.length, e.entry, e.stop, e.target, e.risk, e.re], [2, 98, 90, 130, 8, true], 'รีเทสแล้วเพิ่มไม้ SL TP เดียวกัน'); A.equal(m.open.length, 1);
  A.equal(go(m, bar(H, 101, 102, 98.5, 100)).open.length, 1, 'ยังไม่แตะ'); A.equal(go(m, bar(H, 97, 99, 96, 98)).open[1].entry, 97, 'เปิดเลย limit ได้ราคาเปิด'); A.equal(go(a, bar(2 * H, 99, 100, 97, 99)).open.length, 2, 'เพิ่มได้ครั้งละไม้'); A.equal(go({ open: [], log: [] }, bar(H, 101, 102, 97, 100)).open.length, 0, 'ไม่มีไม้หลัก ไม่เพิ่ม');
  let x = go(a, bar(2 * H, 120, 131, 119, 125)); A.deepEqual(x.log.map(t => [t.why, t.x]), [['target', 130], ['target', 130]]); near(x.log[1].r, 4 - COST * 98 / 8); A.equal(x.open.length, 0);
  x = go(a, bar(2 * H, 95, 96, 89, 91)); A.deepEqual(x.log.map(t => [t.why, t.x]), [['stop', 90], ['stop', 90]]); x = go(a, bar(2 * H, 106, 107, 105, 106), [{ id: 'dt', dir: -1, stop: 115 }]); A.deepEqual(x.log.map(t => [t.why, t.x]), [['flip', 106], ['flip', 106]], 'ปิดพร้อมไม้ที่ตาม');
  x = go(m, bar(H, 101, 102, 89, 91)); A.deepEqual(x.log.map(t => [t.why, !!t.re]), [['stop', false], ['stop', true]], 'limit ติดแล้วโดน SL แท่งเดียวกันนับแพ้'); A.equal(go(m, bar(H, 101, 131, 97, 125)).log.length, 1, 'TP แท่งเดียวกันไม่นับไม้เพิ่ม');
  A.equal(step(w, { ...m, open: [{ ...P, stop: 97 }] }, [], 1, bar(H, 101, 102, 97.5, 100), lim).open.length, 1, 'ชิด SL เกินไป ไม่เพิ่ม');
  x = step(w, m, [], 1, bar(H, 101, 102, 94, 100), [{ dir: 1, line: 96, atr: 4, n: 2 }, ...lim]); A.deepEqual(x.open.map(p => p.entry), [100, 98], 'แตะหลายเส้น ได้ไม้เดียวที่เส้นใกล้กว่า'); }
A.deepEqual(stats([{ r: 3, risk: 10 }, { r: -1, risk: 5 }, { r: -1, risk: 5 }]), { n: 3, win: 1, lose: 2, r: 1, pt: 2000, streak: 2 });
// ไล่รวดเดียวกับหยุดพักแล้วเก็บเฉพาะ 400 แท่งท้าย ต้องได้ผลเดียวกัน
let s = 11, q = 3000; const r = () => (s = s * 16807 % 2147483647) / 2147483647, mk = Array.from({ length: 2200 }, (_, i) => { const o = q, c = q += (r() - .5) * 16; return bar(i * H, o, Math.max(o, c) + r() * 5, Math.min(o, c) - r() * 5, c); });
const F = []; for (let i = 0; i + 4 <= mk.length; i += 4) { const a = mk.slice(i, i + 4); F.push(bar(a[0].t, a[0].o, Math.max(...a.map(b => b.h)), Math.min(...a.map(b => b.l)), a[3].c)); }
A.equal(init(mk.slice(0, 300), F, undefined, 299 * H), null, 'ข้อมูลไม่พอ'); const at = 1700; const L = t => t < 1900 * H ? { base: 0, step: 60 } : { base: 5, step: 40 }; let a = init(mk, F, L, at * H), b = JSON.parse(JSON.stringify(a)); A.equal(a.last, (at - 1) * H);
for (let i = at; i < mk.length; i++) { a = next(a, mk, F, i, L); const W = mk.slice(i - 399, i + 1), f = F.filter(c => c.t + 4 * H <= (i + 1) * H).slice(-400); b = JSON.parse(JSON.stringify(next(b, W, f, W.length - 1, L))); }
A.deepEqual(JSON.parse(JSON.stringify(a)), b); A(a.v.cut.log.length > 0, 'มีไม้ให้ทดสอบ'); const keep = JSON.stringify(a); live(a, mk.at(-1)); A.equal(JSON.stringify(a), keep, 'live ไม่แก้สถานะ');
console.log('sim ok', Object.entries(a.v).map(([k, v]) => k + ' ' + v.log.length).join(' '));
