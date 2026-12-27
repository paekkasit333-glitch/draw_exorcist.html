// รัน: node gold/replay.test.js — แท่งที่ประกอบต้องตรงกับที่นับเอง และห้ามเห็นอนาคต
require('./replay.js'); const A = require('assert'), { make, bucket, MS } = globalThis.GoldReplay, H = 36e5;
let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, t0 = Date.UTC(2026, 0, 5); let p = 4000;   // จันทร์
const H1 = Array.from({ length: 24 * 60 }, (_, i) => { const o = p, c = p += (r() - .5) * 10; return { t: t0 + i * H, o, c, h: Math.max(o, c) + r() * 3, l: Math.min(o, c) - r() * 3 }; });
const full = k => { const m = new Map(); for (const c of H1) { const t = bucket(c.t, k), b = m.get(t); if (!b) m.set(t, { ...c, t }); else { b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; } } return [...m.values()]; };
const hist = Object.fromEntries(['4h', '1d', '1w'].map(k => [k, full(k)])), T0 = t0 + 24 * 20.5 * H, R = make(H1, hist, T0);
A.equal(H1[R.start].t + H, T0);
for (const i of [R.start, R.start + 1, R.start + 13, R.start + 100, R.end]) {
  const x = R.at(i); for (const k of ['1h', '4h', '1d', '1w']) {
    const want = (k === '1h' ? H1 : full(k)).filter(c => c.t + MS[k] <= x.T).slice(-400); A.deepEqual(x.tf[k].closed, want, k + i);
    A.equal(x.tf[k].C.at(-1).c, H1[i].c); A(x.tf[k].C.at(-1).t < x.T);
  }
}
const cut = make(H1.slice(0, R.start + 51), hist, T0); A.deepEqual(cut.at(R.start + 50), R.at(R.start + 50));   // ตัดอนาคตทิ้งแล้วผลต้องเหมือนเดิม
A.equal(new Date(bucket(Date.UTC(2026, 11, 27, 5), '1w')).toISOString().slice(0, 10), '2026-12-21'); console.log('ผ่านทั้งหมด');
