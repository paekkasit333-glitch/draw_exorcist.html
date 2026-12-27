/* สัญญาณรวม 3 วิธี: โครงสร้างตลาดบอกทิศ + แพทเทิร์นไปทางเดียวกัน + ปิดทะลุแนวของผู้ใช้แล้วรีเทส (แตะเส้นแล้วปิดยืนฝั่งที่ทะลุ)
   ครบแล้วเข้าตอนเปิดแท่งถัดไป หยุดหลังแนวครึ่งช่อง เป้า RR 1:3 ทดสอบย้อนหลังด้วยกติกาเดียวกัน ถือทีละไม้ คิดสเปรดแล้ว
   ถ้าในแท่งเดียวไม่รู้ว่าอะไรเกิดก่อน ให้นับทางที่แย่กว่าเสมอ */
(function (root) {
  'use strict';
  const COST = 0.00012, HOLD = 60, WIN = 400, MIN = 60, WAIT = 10, SL = 0.5, RR = 3;   // สเปรดต่อราคา, ถือไม่เกินกี่แท่ง, แท่งที่ใช้มองรูป, รอรีเทสกี่แท่ง, จุดหยุดเป็นเท่าของระยะห่าง
  const G = () => root.GoldEngine;
  const match = (found, dir) => dir ? found.filter(o => o.status !== 'done' && (o.dir === dir || (o.both && o.status === 'forming'))) : [];
  // สภาพหลังแท่งที่ i ปิด เห็นเฉพาะแท่งถึง i: ทิศ และแพทเทิร์นตามทิศ
  function state(C, i) {
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1), dir = G().structure(W).trend;
    return { dir, pat: match(G().detect(W), dir)[0]?.id || null };
  }
  /* ไล่ดูการปิดทะลุและรีเทสของทุกแนว (หลัก+รอง) คืนรายแท่ง hit[i] = { 1: แนวที่รีเทสผ่านขาขึ้น, -1: ขาลง }
     และ open = แนวที่ทะลุแล้วยังรอรีเทสหลังแท่งสุดท้าย */
  function retests(C, base, step) {
    const q = step / G().SUB, F = p => Math.floor((p - base) / q + 1e-9), at = l => Math.round((base + l * q) * 1e4) / 1e4, act = { 1: new Map(), '-1': new Map() }, hit = [{}];
    for (let i = 1; i < C.length; i++) {
      const b = C[i], a = F(C[i - 1].c), n = F(b.c); hit[i] = {};
      for (const d of [1, -1]) {
        let best = null;
        for (const [l, j] of act[d]) {
          const L = at(l); if (d * (b.c - L) <= 0 || i - j > WAIT) { act[d].delete(l); continue; }      // ปิดกลับข้ามเส้น หรือรอนานเกินไป
          if (d * ((d > 0 ? b.l : b.h) - L) <= 0) best = best == null ? L : d > 0 ? Math.min(best, L) : Math.max(best, L);
        }
        if (best != null) hit[i][d] = best;
        if (d > 0) for (let l = a + 1; l <= n; l++) act[1].set(l, i); else for (let l = n + 1; l <= a; l++) act[-1].set(l, i);
      }
    }
    const open = d => [...act[d]].filter(([, j]) => j + WAIT >= C.length).map(([l, j]) => ({ level: at(l), left: WAIT - (C.length - 1 - j) })).sort((x, y) => d * (y.level - x.level));
    return { hit, open: { 1: open(1), '-1': open(-1) } };
  }
  function order(dir, level, step, entry) {
    const stop = level - dir * SL * step, risk = dir * (entry - stop);
    return risk > 0.05 * step ? { dir, level, stop, entry, risk, target: entry + dir * RR * risk } : null;
  }
  // S[i] = สภาพหลังแท่ง i ปิด, first = แท่งแรกที่เข้าได้, any = รีเทสอย่างเดียว ไว้เทียบ
  function sim(C, S, hit, first, step, any) {
    const T = []; let pos = null;
    for (let i = Math.max(1, first); i < C.length; i++) {
      const b = C[i];
      if (!pos) {
        const h = hit[i - 1], s = S[i - 1], d = any ? (h[1] != null ? 1 : -1) : s.pat ? s.dir : 0, o = d && h[d] != null ? order(d, h[d], step, b.o) : null;
        if (!o) continue; pos = { ...o, i, pat: s?.pat };
      }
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
  root.GoldCombo = { MIN, WAIT, match, state, retests, order, sim, stat, grade };
})(typeof window === 'undefined' ? globalThis : window);
