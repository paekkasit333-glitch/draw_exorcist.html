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
A.deepEqual(stats([{ r: 3, risk: 10 }, { r: -1, risk: 5 }, { r: -1, risk: 5 }]), { n: 3, win: 1, lose: 2, r: 1, pt: 2000, streak: 2 });
// ไล่รวดเดียวกับหยุดพักแล้วเก็บเฉพาะ 400 แท่งท้าย ต้องได้ผลเดียวกัน
let s = 11, q = 3000; const r = () => (s = s * 16807 % 2147483647) / 2147483647, mk = Array.from({ length: 2200 }, (_, i) => { const o = q, c = q += (r() - .5) * 16; return bar(i * H, o, Math.max(o, c) + r() * 5, Math.min(o, c) - r() * 5, c); });
const F = []; for (let i = 0; i + 4 <= mk.length; i += 4) { const a = mk.slice(i, i + 4); F.push(bar(a[0].t, a[0].o, Math.max(...a.map(b => b.h)), Math.min(...a.map(b => b.l)), a[3].c)); }
A.equal(init(mk.slice(0, 300), F, undefined, 299 * H), null, 'ข้อมูลไม่พอ'); const at = 1700; const L = t => t < 1900 * H ? { base: 0, step: 60 } : { base: 5, step: 40 }; let a = init(mk, F, L, at * H), b = JSON.parse(JSON.stringify(a)); A.equal(a.last, (at - 1) * H);
let locks = 0, sigs = 0; const PK = globalThis.GoldSim.PICK;
for (let i = at; i < mk.length; i++) { const was = a.pick, wait = a.wait; a = next(a, mk, F, i, L); locks += a.pick.filter(q => q.t === (i + 1) * H).length;
  A(a.pick.every(q => q.top >= PK && q.dir * (mk[i].c - q.stop) >= 0), 'ล็อกเฉพาะรูปที่เคยถึง 90% และยังไม่เสียรูป');
  for (const o of [...a.sig, ...a.wait]) if (o.n === 0 || !wait.length) { sigs++; A(was.some(q => q.id === o.id && q.dir === o.dir && q.t <= mk[i].t + H), 'สัญญาณต้องมาจากรูปที่ล็อกไว้ก่อน'); }
 const W = mk.slice(i - 399, i + 1), f = F.filter(c => c.t + 4 * H <= (i + 1) * H).slice(-400); b = JSON.parse(JSON.stringify(next(b, W, f, W.length - 1, L))); }
A.deepEqual(JSON.parse(JSON.stringify(a)), b); A(a.v.cut.log.length > 0 && locks > 5 && sigs > 0, 'มีไม้ให้ทดสอบ'); const keep = JSON.stringify(a); live(a, mk.at(-1)); A.equal(JSON.stringify(a), keep, 'live ไม่แก้สถานะ');
console.log('sim ok', Object.entries(a.v).map(([k, v]) => k + ' ' + v.log.length).join(' '));
