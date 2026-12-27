/* จุดเข้า: โครงสร้างตลาดบอกทิศ แล้วเข้าเมื่อแท่งแรกปิดทะลุเส้นของแพทเทิร์นไปทางเดียวกัน เข้าตอนเปิดแท่งถัดไป
   จุดหยุดและเป้าเป็นของแพทเทิร์นนั้น พร้อมทดสอบย้อนหลังด้วยกติกาเดียวกัน ถือทีละไม้ คิดสเปรดแล้ว
   ถ้าในแท่งเดียวไม่รู้ว่าอะไรเกิดก่อน ให้นับทางที่แย่กว่าเสมอ */
(function (root) {
  'use strict';
  const COST = 0.00012, HOLD = 60, WIN = 400, MIN = 60, SUB = 4;     // สเปรดต่อราคา, ถือไม่เกินกี่แท่ง, แท่งที่ใช้มองรูป, แบ่งช่องแนวหลักเป็นกี่ส่วน (4 = แนวรอง 3 เส้น)
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่แท่งล่าสุด (แท่งที่ n-1) เป็นแท่งแรกที่ปิดทะลุเส้น
  const firstBreak = (found, n) => found.filter(o => o.status === 'confirmed' && o.breakIdx === n - 1);
  // สภาพหลังแท่งที่ i ปิด เห็นเฉพาะแท่งถึง i
  function state(C, i) {
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1), f = firstBreak(G().detect(W), W.length);
    return f.length ? { dir: G().structure(W).trend, f: f.map(({ id, dir, level, stop, target, atr }) => ({ id, dir, level, stop, target, atr })) } : { f };
  }
  const pick = (s, any) => s ? (any ? s.f[0] : s.f.find(o => o.dir === s.dir)) : null;
  // เข้าที่ราคา entry ได้ไหม ถ้าเลยจุดหยุดหรือถึงเป้าไปแล้ว ไม่เข้า
  const valid = (o, entry) => o.dir * (entry - o.stop) > .1 * o.atr && o.dir * (o.target - entry) > .1 * o.atr;

  // S[i] = สภาพหลังแท่ง i ปิด, first = แท่งแรกที่เข้าได้, any = ไม่ดูทิศ ไว้เทียบ
  function sim(C, S, first, any) {
    const T = []; let pos = null;
    for (let i = Math.max(1, first); i < C.length; i++) {
      const b = C[i];
      if (!pos) { const o = pick(S[i - 1], any); if (!o || !valid(o, b.o)) continue; pos = { ...o, i, entry: b.o, risk: o.dir * (b.o - o.stop) }; }
      const d = pos.dir; let x = null, why;
      if (d * ((d > 0 ? b.l : b.h) - pos.stop) <= 0) { x = d * (b.o - pos.stop) < 0 ? b.o : pos.stop; why = 'stop'; }
      else if (d * ((d > 0 ? b.h : b.l) - pos.target) >= 0) { x = d * (b.o - pos.target) > 0 ? b.o : pos.target; why = 'target'; }
      else if (i - pos.i >= HOLD) { x = b.c; why = 'time'; }
      if (x != null) { T.push({ ...pos, j: i, why, r: (d * (x - pos.entry) - COST * pos.entry) / pos.risk }); pos = null; }
    }
    Object.defineProperty(T, 'hold', { value: pos }); return T;
  }
  function stat(T) {
    const n = T.length; if (!n) return { n: 0, win: 0, r: 0, se: 0 };
    const r = T.reduce((s, t) => s + t.r, 0) / n, se = n > 1 ? Math.sqrt(T.reduce((s, t) => s + (t.r - r) ** 2, 0) / (n - 1) / n) : 0;
    return { n, win: T.filter(t => t.r > 0).length / n, r, se };
  }
  const grade = a => a.n < 20 ? 'few' : a.r <= 0 ? 'fail' : a.r - 1.64 * a.se > 0 ? 'pass' : 'weak';
  // แนวรองทุกเส้นที่อยู่ระหว่างแนว lo กับ hi ไม่รวมแนวหลัก
  function minors(base, step, lo, hi) {
    const out = []; for (let k = Math.ceil((lo - base) / step * SUB - 1e-6); k <= (hi - base) / step * SUB + 1e-6; k++) if (k % SUB) out.push(Math.round((base + k * step / SUB) * 1e4) / 1e4);
    return out;
  }
  root.GoldEntry = { SUB, WIN, MIN, minors, firstBreak, state, valid, sim, stat, grade };
})(typeof window === 'undefined' ? globalThis : window);
