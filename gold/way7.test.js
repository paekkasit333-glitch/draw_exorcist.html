// รัน: node gold/way7.test.js
for (const f of ['engine', 'way6', 'way6m', 'way7']) require(`./${f}.js`); const A = require('assert'), E = globalThis.GoldEngine, M = globalThis.GoldWay6m, W = globalThis.GoldWay7, HOUR = 36e5, DAY = 864e5, T0 = Date.UTC(2026, 0, 5);
let s = 11, p = 4000; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, C = []; for (let i = 0; i < 288 * 260; i++) { const o = p, tr = Math.sin(i / 9000) * .7; let h = o, l = o; for (let q = 0; q < 3; q++) { p += (rnd() - .5) * 8 + tr / 3; h = Math.max(h, p); l = Math.min(l, p); } C.push({ t: T0 + i * 3e5, o, h, l, c: p }); }
const roll = ms => { const o = []; for (const c of C) { const t = T0 + Math.floor((c.t - T0) / ms) * ms, b = o.at(-1); if (b?.t === t) { b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; } else o.push({ ...c, t }); } return o; };
const H = roll(HOUR), F = roll(4 * HOUR), D = roll(DAY), K = roll(7 * DAY), Q = roll(M.M15), start = T0 + 120 * DAY, ph = W.scan(null, H, start - DAY), pf = W.scan(null, F, start - 4 * DAY), X = W.context(H, F, D, K, ph, pf);
// หาแพทเทิร์นต่อเป็นช่วงได้เท่ารวดเดียว
let P = null; do P = W.scan(P, H, start - DAY, 400); while (!P.done); A.deepEqual(P.L, ph.L); A(ph.L.length > 20);
const all = W.drain(C.reduce(M.feed, W.init()), X, start); A(all.log.length > 25, 'มีไม้พอ ' + all.log.length); A.equal(all.q.length, 0);
// เก็บลงเครื่องแล้วเดินต่อโดยรู้แค่แท่งที่ปิดแล้ว ต้องได้เท่าคิดรวดเดียว
let st = W.init(), cut = 0; for (const n of [7, 30011, 40000, 47003, 52001, C.length]) {
  for (; cut < n; cut++) M.feed(st, C[cut]); const now = C[n - 1].t + 3e5, on = (L, ms) => L.filter(c => c.t + ms <= now), h = on(H, HOUR), f = on(F, 4 * HOUR);
  st = W.drain(JSON.parse(JSON.stringify(st)), W.context(h, f, on(D, DAY), on(K, 7 * DAY), { L: ph.L.filter(x => x[0] + HOUR <= now) }, { L: pf.L.filter(x => x[0] + 4 * HOUR <= now) }), start, t => t <= now);
}
A.deepEqual(st.log, all.log); A.deepEqual(st.open, all.open);
const half = W.drain({ ...W.init(), q: Q.slice(0, 50) }, X, start, t => t < Q[20].t); A.equal(half.q.length, 30, 'รอแท่งใหญ่ก่อน');
// ทุกไม้ทำตามกติกา
const at = new Map(Q.map((b, i) => [b.t, i])), mid = E.centerLine(Q), why = {};
for (const t of all.log) {
  const i = at.get(t.t), o = W.look(X, t.t), d = t.dir; why[t.why] = (why[t.why] || 0) + 1; A(t.t >= start && t.entry === Q[i].o); A(o.d.st === d && o.f.c === d && t.n === W.score(o, d) && t.n >= W.NEED);
  A(d * (Q[i - 1].c - mid[i - 1]) > 0 && d * (Q[i - 2].c - mid[i - 2]) <= 0, 'ข้าม Center'); A(Math.abs(t.risk - d * (t.entry - (Q[i - 1].c - d * W.ATR * o.h.atr))) < 1e-9); A(Math.abs(t.r - (d * (t.x - t.entry) - W.COST) / t.risk) < 1e-9);
  if (t.why === 'stop') A(t.r < 0); if (t.why === 'keep') A(t.pk >= W.RUN * t.risk); if (t.why === 'mid') A.equal(W.look(X, t.end).f.c, -d);
}
A(why.stop && why.keep && why.mid, JSON.stringify(why)); for (const a of all.log) A(all.log.filter(b => b.t <= a.t && b.end > a.t).length <= W.MAX);
A.equal(W.votes(W.look(X, start)).length, 11);
// แท่งที่กำลังวิ่งเปิดไม้ให้เห็นทันที และไม่แก้สถานะเดิม
const t1 = all.log[3], i1 = at.get(t1.t), b0 = W.drain({ ...W.init(), q: Q.slice(0, i1) }, X, start), o1 = Q[i1].o, f1 = W.step(b0, X, { t: t1.t, o: o1, h: o1, l: o1, c: o1 }, start, true); A.equal(f1.open.at(-1).t, t1.t); A(!b0.open.some(q => q.t === t1.t)); A.equal(f1.ind, b0.ind);
console.log('ok', all.log.length, 'ไม้', JSON.stringify(why));
