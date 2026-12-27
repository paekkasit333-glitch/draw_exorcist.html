/* จุดเข้า 3 ขั้น: โครงสร้างตลาดบอกทิศ แพทเทิร์นทางเดียวกันบอกว่าใกล้ถึงจังหวะ แนวรับแนวต้านที่ผู้ใช้กรอกคือราคาเข้า
   พร้อมทดสอบย้อนหลังด้วยกติกาเดียวกัน ถือทีละไม้ คิดสเปรดแล้ว
   ถ้าในแท่งเดียวไม่รู้ว่าอะไรเกิดก่อน ให้นับทางที่แย่กว่าเสมอ */
(function (root) {
  'use strict';
  const COST = 0.00012, HOLD = 60, WIN = 400, MIN = 60, SL = 0.5, TP = 1, SUB = 4;   // สเปรดต่อราคา, ถือไม่เกินกี่แท่ง, แท่งที่ใช้มองรูป, หยุดและเป้าเป็นเท่าของระยะห่าง, แบ่งช่องแนวหลักเป็นกี่ส่วน (4 = แนวรอง 3 เส้น)
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่ยังไม่จบและไปทาง dir (รูปที่ออกได้สองทาง เช่น สามเหลี่ยมสมมาตร นับทั้งสองทาง)
  const match = (found, dir) => dir ? found.filter(o => o.status !== 'done' && (o.dir === dir || (o.both && o.status === 'forming'))) : [];
  // สภาพหลังแท่งที่ i ปิด เห็นเฉพาะแท่งถึง i
  function state(C, i) {
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1), dir = G().structure(W).trend, m = match(G().detect(W), dir);
    return { dir, pat: m[0]?.id || null };
  }
  // ออเดอร์ที่ตั้งรอหลังแท่งปิดที่ราคา close: Buy ที่แนวรับใกล้สุด Sell ที่แนวต้านใกล้สุด นับทั้งแนวหลักและแนวรอง
  function order(dir, base, step, close) {
    const g = G().grid(base, step / SUB, close), L = dir > 0 ? g.sup[0] : g.res[0];
    return L == null ? null : { dir, level: L, stop: L - dir * SL * step, target: L + dir * TP * step };
  }
  // แนวรองทุกเส้นที่อยู่ระหว่างแนว lo กับ hi ไม่รวมแนวหลัก
  function minors(base, step, lo, hi) {
    const out = []; for (let k = Math.ceil((lo - base) / step * SUB - 1e-6); k <= (hi - base) / step * SUB + 1e-6; k++) if (k % SUB) out.push(Math.round((base + k * step / SUB) * 1e4) / 1e4);
    return out;
  }
  const isMain = (base, step, v) => Math.abs((v - base) / step - Math.round((v - base) / step)) < 1e-6;
  /* S[i] = สภาพหลังแท่ง i ปิด, first = แท่งแรกที่เข้าได้, any = เข้าทุกแนวโดยไม่ดูทิศและรูป ไว้เทียบ */
  function sim(C, S, first, base, step, any) {
    const T = []; let pos = null;
    const close = (j, x, why) => { T.push({ ...pos, j, why, r: (pos.dir * (x - pos.entry) - COST * pos.entry) / pos.risk }); pos = null; };
    function check(j, part) {                                        // part = เพิ่งเข้ากลางแท่งนี้ จึงยังไม่นับเป้าที่อาจเกิดก่อนเข้า
      const b = C[j], d = pos.dir;
      if (d * ((d > 0 ? b.l : b.h) - pos.stop) <= 0) close(j, !part && d * (b.o - pos.stop) < 0 ? b.o : pos.stop, 'stop');
      else if (!part && d * ((d > 0 ? b.h : b.l) - pos.target) >= 0) close(j, d * (b.o - pos.target) > 0 ? b.o : pos.target, 'target');
      else if (j - pos.i >= HOLD) close(j, b.c, 'time');
    }
    for (let i = Math.max(1, first); i < C.length; i++) {
      if (pos) { check(i, false); continue; }
      const b = C[i], s = S[i - 1], hit = d => { const o = order(d, base, step, C[i - 1].c); return o && d * ((d > 0 ? b.l : b.h) - o.level) <= 0 ? o : null; };
      let o = null;
      if (any) { const x = hit(1), y = hit(-1); o = x && y ? (Math.abs(b.o - x.level) <= Math.abs(b.o - y.level) ? x : y) : x || y; }
      else if (s.pat) o = hit(s.dir);
      if (!o) continue;
      const entry = o.dir > 0 ? Math.min(b.o, o.level) : Math.max(b.o, o.level);       // เปิดกระโดดข้ามแนว ได้ราคาเปิด
      if (o.dir * (entry - o.stop) <= 0.05 * step) continue;                            // กระโดดไปเกือบถึงจุดหยุดแล้ว ไม่เข้า
      pos = { ...o, i, entry, risk: o.dir * (entry - o.stop), pat: s?.pat }; check(i, true);
    }
    Object.defineProperty(T, 'hold', { value: pos }); return T;
  }
  function stat(T) {
    const n = T.length; if (!n) return { n: 0, win: 0, r: 0, se: 0 };
    const r = T.reduce((s, t) => s + t.r, 0) / n, se = n > 1 ? Math.sqrt(T.reduce((s, t) => s + (t.r - r) ** 2, 0) / (n - 1) / n) : 0;
    return { n, win: T.filter(t => t.r > 0).length / n, r, se };
  }
  function analyze(C, S, first, base, step) {
    const T = sim(C, S, first, base, step), all = stat(T), any = stat(sim(C, S, first, base, step, true)), shift = [];
    for (let k = 1; k < 20; k++) shift.push(stat(sim(C, S, first, base + step * k / 20, step)).r);
    const m = C.slice(-50), grade = all.n < 20 ? 'few' : all.r <= 0 ? 'fail' : all.r - 1.64 * all.se > 0 ? 'pass' : 'weak';
    return { T, all, any, shift: shift.reduce((a, b) => a + b, 0) / shift.length, grade, range: m.reduce((s, c) => s + c.h - c.l, 0) / m.length };
  }
  root.GoldEntry = { SUB, minors, isMain, state, match, order, sim, stat, analyze, WIN, MIN };
})(typeof window === 'undefined' ? globalThis : window);
