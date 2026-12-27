/* สัญญาณรวม 3 วิธี: โครงสร้างตลาดบอกทิศ + แพทเทิร์นไปทางเดียวกัน + จังหวะเข้าจากแนวของผู้ใช้ เลือกได้ 2 แบบ
   close  = รอแพทเทิร์นเบรกแล้วและโครงสร้างตลาดทางเดียวกันก่อน จึงหาแนวหลักถัดไปแล้วล็อกไว้ (Buy = แนวต้านข้างบน, Sell = แนวรับข้างล่าง) แล้วรอแท่งปิดเลยแนวนั้น
   retest = ปิดทะลุแนวหลักหรือแนวรอง แล้วกลับมาแตะเส้นและปิดยืนฝั่งที่ทะลุ
   ครบแล้วเข้าตอนเปิดแท่งถัดไป หยุดหลังแนวครึ่งช่อง เป้า RR 1:3 ทดสอบย้อนหลังด้วยกติกาเดียวกัน ถือทีละไม้ คิดสเปรดแล้ว
   ถ้าในแท่งเดียวไม่รู้ว่าอะไรเกิดก่อน ให้นับทางที่แย่กว่าเสมอ */
(function (root) {
  'use strict';
  const COST = 0.00012, HOLD = 60, WIN = 400, MIN = 60, WAIT = 10, SL = 0.5, RR = 3;   // สเปรดต่อราคา, ถือไม่เกินกี่แท่ง, แท่งที่ใช้มองรูป, รอรีเทสกี่แท่ง, จุดหยุดเป็นเท่าของระยะห่าง
  const G = () => root.GoldEngine;
  const match = (found, dir) => dir ? found.filter(o => o.status !== 'done' && (o.dir === dir || (o.both && o.status === 'forming'))) : [];
  const broke = found => found.find(o => o.status === 'confirmed') || null;      // แพทเทิร์นที่เกิดแล้ว ไม่นับที่กำลังก่อตัว
  // สภาพหลังแท่งที่ i ปิด เห็นเฉพาะแท่งถึง i: ทิศ และแพทเทิร์นตามทิศ
  function state(C, i) {
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1), dir = G().structure(W).trend;
    const M = match(G().detect(W), dir); return { dir, pat: M[0]?.id || null, hit: broke(M)?.id || null };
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
  // แนวหลักที่แต่ละแท่งปิดทะลุ ถ้าทะลุหลายเส้นใช้เส้นที่ใกล้ราคาปิดที่สุด
  function closes(C, base, step) {
    const F = p => Math.floor((p - base) / step + 1e-9), at = l => Math.round((base + l * step) * 1e4) / 1e4;
    return C.map((b, i) => { if (!i) return {}; const a = F(C[i - 1].c), n = F(b.c); return n > a ? { 1: at(n) } : n < a ? { '-1': at(n + 1) } : {}; });
  }
  const born = S => S.map(s => s && { dir: s.dir, pat: s.hit });      // ใช้กับแบบ close: นับเฉพาะแพทเทิร์นที่เกิดแล้ว
  /* แบบ close: S[i] = สภาพหลังแท่ง i ปิด จาก born (null = ยังไม่รู้) ล็อกจนกว่าจะปิดเลยแนว ทิศเปลี่ยน หรือแพทเทิร์นหมดอายุ
     ถ้าราคาถอยห่างออกไป แนวที่ล็อกเลื่อนตามให้ไม่เกินเส้นที่สองจากราคา (ต้าน 2 / รับ 2)
     คืน hit รายแท่ง และ lock = แนวที่ล็อกอยู่หลังแท่งสุดท้าย */
  function locks(C, S, base, step) {
    const F = p => Math.floor((p - base) / step + 1e-9), at = l => Math.round((base + l * step) * 1e4) / 1e4, hit = C.map(() => ({})); let L = null;
    for (let i = 0; i < C.length; i++) {
      const s = S[i], n = F(C[i].c); if (!s) { L = null; continue; }
      if (L && s.dir !== L.dir) L = null;
      if (L && L.dir * (C[i].c - L.level) > 0) { hit[i][L.dir] = at(L.dir > 0 ? n : n + 1); L = null; }      // เลยหลายเส้น ใช้เส้นที่ใกล้ราคาปิดที่สุด
      if (!s.pat) { L = null; continue; }
      const next = s.dir > 0 ? n + 1 : F(C[i].c - 1e-6 * step), far = at(next + s.dir);      // เส้นที่หนึ่งและสองจากราคา
      if (!L) L = { dir: s.dir, level: at(next) }; else if (L.dir * (L.level - far) > 0) L.level = far;
    }
    return { hit, lock: L };
  }
  // แบบ close นับเฉพาะเมื่อทิศและแพทเทิร์นมีตั้งแต่แท่งก่อนที่จะปิดทะลุ และทิศยังเหมือนเดิม
  const before = S => S.map((s, i) => { const q = S[i - 1], ok = s && q && s.dir === q.dir && q.pat; return { dir: s?.dir || 0, pat: ok ? q.pat : null }; });
  // volume ของแท่ง i เป็นกี่เท่าของค่าเฉลี่ย 20 แท่งก่อนหน้า (null = ข้อมูลไม่พอ) มากกว่า 1 จึงนับว่ามี volume
  function surge(v, i) { const w = v.slice(Math.max(0, i - 20), i).filter(x => x != null); return v[i] == null || w.length < 10 ? null : v[i] * w.length / w.reduce((a, b) => a + b, 0); }
  const withVol = (U, v) => U.map((s, i) => s.pat && !(surge(v, i) > 1) ? { dir: s.dir, pat: null } : s);
  function order(dir, level, step, entry) {
    const stop = level - dir * SL * step, risk = dir * (entry - stop);
    return risk > 0.05 * step ? { dir, level, stop, entry, risk, target: entry + dir * RR * risk } : null;
  }
  // S[i] = สภาพหลังแท่ง i ปิด, first = แท่งแรกที่เข้าได้, any = ไม่ดูทิศกับแพทเทิร์น ไว้เทียบ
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
  // แพ้ชนะทีละไม้: จำนวนชนะ แพ้ ผลรวมเป็น R และแพ้ติดกันมากสุด
  function tally(T) { let win = 0, sum = 0, run = 0, streak = 0; for (const t of T) { sum += t.r; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); } return { win, lose: T.length - win, sum, streak }; }
  const grade = a => a.n < 20 ? 'few' : a.r <= 0 ? 'fail' : a.r - 1.64 * a.se > 0 ? 'pass' : 'weak';
  root.GoldCombo = { MIN, WAIT, match, broke, born, state, retests, closes, locks, before, surge, withVol, order, sim, stat, tally, grade };
})(typeof window === 'undefined' ? globalThis : window);
