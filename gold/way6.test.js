// รัน: node gold/way6.test.js
require('./engine.js'); require('./way6.js'); const A = require('assert'), { run, levels, count, zig, zigStep, wave2, wave5, leg, H4, CAP, COST } = globalThis.GoldWay6, E = globalThis.GoldEngine, T0 = Date.UTC(2026, 0, 5);
// ซิกแซก: ขา 100 > 110 > 105 > 120 กลับตัวเกิน 3%
const path = P => P.slice(1).flatMap((p, i) => Array.from({ length: 10 }, (_, j) => { const a = P[i], o = a + (p - a) * j / 10, c = a + (p - a) * (j + 1) / 10; return { o, h: Math.max(o, c), l: Math.min(o, c), c }; })).map((b, i) => ({ t: T0 + i * H4, ...b }));
const zz = (P, th = .03) => path(P).reduce(zigStep, zig(th)), z = zz([100, 110, 105, 120]);
A.deepEqual(z.pv.map(p => p.v), [100, 110, 105]); A.deepEqual(leg(z, 1), [105, 120]); A.deepEqual(leg(zz([100, 110, 105, 120, 114]), 1), [105, 120]);
A.equal(wave2(z, 1), 105); A.equal(wave2(zz([100, 110, 101, 120]), 1), null, 'คลื่น 2 ย่อลึกเกิน'); A.equal(wave2(z, -1), null);
A.deepEqual(wave5(zz([100, 110, 105, 120, 115, 130]), 1), { top: 120, low: 115 }); A.equal(wave5(z, 1), null);
A.deepEqual([wave5(zz([130, 131, 120, 125, 110, 115, 100]), -1)?.top, count({ z: zz([100, 110, 105, 120, 115, 130]) }, 1).now, count({ z: zz([100, 110, 105, 120, 115]) }, 1).now, count({ z }, 1).now, count({ z: zz([100, 110, 105]) }, 1).now, count({ z: zz([100, 110, 95]) }, 1).now], [110, 5, 4, 3, 2, 0], 'นับคลื่น');
// ราคาสุ่ม: เดินต่อทีละแท่งต้องไม่เปลี่ยนไม้ที่จบไปแล้ว และกติกาต้องครบ
let s = 11, p = 4000; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, F = []; for (let i = 0; i < 12000; i++) { const o = p, tr = Math.sin(i / 400) * 6; let h = o, l = o; for (let q = 0; q < 6; q++) { p += (rnd() - .5) * 40 + tr / 2; h = Math.max(h, p); l = Math.min(l, p); } F.push({ t: T0 + i * H4, o, h, l, c: p }); }
const roll = n => { const o = []; F.forEach((c, i) => { if (i % n === 0) o.push({ ...c }); else { const b = o.at(-1); b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; } }); return o; }, D = roll(6), W = roll(42), shut = (C, ms, t) => C.filter(c => c.t + ms <= t), from = F[900].t;
const at = (n, form) => { const t = F[n - 1].t + H4; return run(F.slice(0, n), shut(D, 864e5, t), shut(W, 6048e5, t), from, form); }, all = at(F.length); A(all.log.length > 20, 'มีไม้พอให้ตรวจ ' + all.log.length); A(all.log.some(t => t.wave), 'มีไม้เพิ่ม');
for (let n = 1000; n <= F.length; n += 733) { const a = at(n), m = F[n - 1].t; A.deepEqual(a.log, all.log.filter(t => t.end <= m), 'ไม้เก่าไม่เปลี่ยน ' + n); }
const SUP = E.superTrend(F), idx = new Map(F.map((b, i) => [b.t, i]));
for (const t of all.log) { const i = idx.get(t.t); A(t.t >= from && Math.abs(t.entry - F[i].o) < 1e-9 && t.risk > 0 && t.risk <= t.entry * CAP + 1e-6, 'SL ไม่เกิน 3%'); A.equal(SUP[i - 1].dir, t.dir, '4H สีตรง'); A(Math.abs(t.r - (t.dir * (t.x - t.entry) - COST) / t.risk) < 1e-9); if (t.why === 'turn') A.equal(SUP[idx.get(t.end) - 1].dir, -t.dir); }
for (const t of all.log) { const same = all.log.filter(x => x !== t && x.t <= t.t && x.end > t.t); A(same.length <= 1 && same.every(x => x.dir === t.dir), 'ถือฝั่งเดียว ไม่เกิน 2 ไม้'); if (t.wave) A(all.log.some(x => x !== t && x.t < t.t && x.end >= t.t), 'ไม้เพิ่มมีไม้แรกอยู่'); }
// แท่งที่กำลังวิ่ง: เปิดไม้ได้ แต่ไม่ตัดสินใจปิดจนกว่าแท่งจะจบ
const t1 = all.log.filter(t => !t.wave)[2], i1 = idx.get(t1.t), b1 = F[i1], f = at(i1, { ...b1, h: b1.o, l: b1.o, c: b1.o }); A.equal(f.open.at(-1)?.t, t1.t, 'เข้าตั้งแต่แท่งเปิด'); const v = levels(f); A(v && v.turn && levels({ ...f, open: [] }) === null);
console.log('ok', all.log.length, 'ไม้');
