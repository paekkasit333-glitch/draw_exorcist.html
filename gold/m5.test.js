// รัน: node gold/m5.test.js
require('./engine.js'); require('./m5.js'); const A = require('assert'), { init, step, slot, side, line, M5, COST, RUN, LOCK } = globalThis.GoldM5, E = globalThis.GoldEngine;
A.deepEqual([side({ o: 11, c: 12 }, 10), side({ o: 9, c: 12 }, 10), side({ o: 12, c: 11 }, 10), side({ o: 12, c: 9 }, 10), side({ o: 9, c: 8 }, 10), side({ o: 8, c: 9 }, 10), side({ o: 1, c: 2 }, null)], [1, 0, 0, 0, -1, 0, 0], 'เปิดปิดฝั่งเดียวกันและสีตรงทิศ');
A.equal(slot(Date.UTC(2026, 11, 28, 13, 25), 1), Date.UTC(2026, 11, 28, 13, 15));
const LN = { base: 4000, step: 40 }; A.deepEqual([line(LN, 1, 4005), line(LN, -1, 4005), line(LN, 1, 4010), line(LN, -1, 4010), line(LN, 1, 3995)], [3990, 4020, 3990, 4030, 3980], 'แนวเส้นที่ 2 จาก Center');
let s = 7, p = 4000; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, B = []; for (let i = 0; i < 9000; i++) { const o = p; let h = o, l = o; for (let q = 0; q < 6; q++) { p += (rnd() - .5) * 5; h = Math.max(h, p); l = Math.min(l, p); } B.push({ t: Date.UTC(2026, 10, 2) + i * M5, o, h, l, c: p }); }
const run = (C, st = init(), from = 2500) => C.reduce((x, b) => step(x, b, LN, b.t >= B[from].t), st), z = run(B), V = E.centerLine(B);
A(Math.abs(z.tf[0].v - V.at(-2)) < 1e-6, 'Center เท่ากับที่วาดบนกราฟ');
const half = JSON.parse(JSON.stringify(run(B.slice(0, 5000)))); A.deepEqual(JSON.stringify(run(B.slice(5000), half)), JSON.stringify(z), 'เก็บแล้วเดินต่อได้ผลเท่าเดิม');
A(z.log.length > 100 && z.log.every(t => t.t >= B[2500].t && t.risk > 10 && t.end >= t.t && (t.why === 'center' ? t.r > 0 : t.why === 'lock' ? t.safe && t.stop === t.entry + t.dir * LOCK : t.x === t.stop || t.dir * (t.x - t.stop) < 0)));
for (let i = 1; i < z.log.length; i++) { const a = z.log[i - 1], b = z.log[i]; A(b.t >= a.end, 'ถือทีละไม้'); A.equal(b.k, a.why === 'center' ? 0 : 1, 'โดน SL หรือกันทุนไป M15 ชนะกลับ M5'); }
{ const t = z.log.find(q => q.k === 0 && q.why === 'center' && !q.safe), i = B.findIndex(b => b.t === t.t), j = B.findIndex(b => b.t === t.end); A.equal(t.entry, B[i].o); A.equal(side(B[i - 1], V[i - 1]), t.dir); A.equal(t.stop, line(LN, t.dir, V[i - 1])); A(t.dir * (V[i - 1] - t.stop) >= 10 && t.dir * (V[i - 1] - t.stop) <= 20); A(t.dir * (B[j - 1].c - V[j - 1]) < 0); A.equal(t.x, B[j].o); A(Math.abs(t.r - (t.dir * (t.x - t.entry) - COST) / t.risk) < 1e-9); }
A.equal(B.reduce((x, b) => step(x, b, null), init()).log.length, 0, 'ไม่มีแนวไม่เปิดไม้');
for (const t of z.log) { const i = B.findIndex(b => b.t === t.t), j = B.findIndex(b => b.t === t.end), far = B.slice(i, j + 1).findIndex(b => t.dir * ((t.dir > 0 ? b.h : b.l) - t.entry) >= RUN); if (t.safe) A(far >= 0, 'ย้าย SL เฉพาะไม้ที่เคยถึง 850'); else A(far < 0 || i + far === j, 'ถึง 850 ต้องย้าย SL'); }
A(z.log.some(t => t.why === 'lock') && z.log.some(t => t.why === 'stop') && z.log.some(t => t.safe && t.why === 'center'));
console.log('m5 ok', z.log.length);
