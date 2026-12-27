/* หาสูตรเข้าออเดอร์จากแนวรับแนวต้านระยะเท่ากันที่ผู้ใช้กำหนด โดยทดสอบกับแท่งย้อนหลัง
   ถือทีละไม้ คิดสเปรดแล้ว และถ้าในแท่งเดียวไม่รู้ว่าอะไรเกิดก่อน ให้นับทางที่แย่กว่าเสมอ */
(function (root) {
  'use strict';
  const COST = 0.00012, HOLD = 60, WAIT = 10, WARM = 60;            // สเปรดต่อราคา, ถือไม่เกินกี่แท่ง, รอย่อกี่แท่ง, แท่งอุ่นเครื่อง
  const TYPES = ['bounce', 'break', 'retest'], FORMULAS = [];
  for (const type of TYPES) for (const sl of [0.5, 1]) for (const tp of [1, 2]) for (const follow of [false, true]) FORMULAS.push({ type, sl, tp, follow });

  function trends(C) {                                               // แนวโน้มตามโครงสร้างตลาด ณ แท่งที่ปิดแล้ว
    const out = new Int8Array(C.length); let t = 0, k = 0; const E = root.GoldEngine.structure(C).events;
    for (let i = 0; i < C.length; i++) { while (k < E.length && E[k].i <= i) t = E[k++].dir; out[i] = t; } return out;
  }
  function sim(C, tr, base, step, f) {
    const T = [], idx = p => Math.floor((p - base) / step + 1e-9), lev = k => base + k * step;
    let pos = null, wait = null;
    const open = (i, dir, L, entry, part) => {
      const stop = L - dir * f.sl * step, target = L + dir * f.tp * step;
      if (dir * (entry - stop) <= 0.05 * step || dir * (target - entry) <= 0.05 * step) return;
      pos = { i, dir, level: L, entry, stop, target, risk: dir * (entry - stop) }; check(i, part);
    };
    const close = (j, x, why) => { T.push({ ...pos, j, why, r: (pos.dir * (x - pos.entry) - COST * pos.entry) / pos.risk }); pos = null; };
    function check(j, part) {                                        // part = เพิ่งเข้ากลางแท่งนี้ จึงยังไม่นับเป้าที่อาจเกิดก่อนเข้า
      const b = C[j], d = pos.dir, bad = d > 0 ? b.l : b.h, good = d > 0 ? b.h : b.l;
      if (d * (bad - pos.stop) <= 0) close(j, !part && d * (b.o - pos.stop) < 0 ? b.o : pos.stop, 'stop');
      else if (!part && d * (good - pos.target) >= 0) close(j, d * (b.o - pos.target) > 0 ? b.o : pos.target, 'target');
      else if (j - pos.i >= HOLD) close(j, b.c, 'time');
    }
    const ok = (i, dir) => !f.follow || tr[i - 1] === dir;
    for (let i = WARM; i < C.length; i++) {
      if (pos) { check(i, false); continue; }
      const b = C[i], p = C[i - 1].c, k = idx(p);
      if (f.type === 'bounce') {
        const s = lev(k), r = lev(k + 1), hs = b.l <= s && ok(i, 1), hr = b.h >= r && ok(i, -1);
        if (hs && (!hr || Math.abs(b.o - s) <= Math.abs(b.o - r))) open(i, 1, s, Math.min(b.o, s), true);
        else if (hr) open(i, -1, r, Math.max(b.o, r), true);
        continue;
      }
      const k0 = idx(C[i - 2].c), dir = Math.sign(k - k0), L = dir > 0 ? lev(k) : lev(k + 1);      // แท่งก่อนหน้าปิดข้ามแนวไหม
      if (f.type === 'break') { if (dir && ok(i, dir)) open(i, dir, L, b.o, false); continue; }
      if (dir) wait = { dir, L, till: i + WAIT - 1 };
      if (wait && i > wait.till) wait = null;
      if (wait && wait.dir * (wait.dir > 0 ? b.l - wait.L : b.h - wait.L) <= 0) {
        const w = wait; wait = null; if (ok(i, w.dir)) open(i, w.dir, w.L, w.dir > 0 ? Math.min(b.o, w.L) : Math.max(b.o, w.L), true);
      }
    }
    // สิ่งที่ค้างอยู่หลังแท่งล่าสุดปิด: ไม้ที่ยังถือ หรือสัญญาณที่รอเข้า
    const n = C.length, go = d => !f.follow || tr[n - 1] === d; let now = pos ? { hold: true, ...pos } : null;
    if (!now && f.type !== 'bounce' && n > WARM) {
      const k = idx(C[n - 1].c), dir = Math.sign(k - idx(C[n - 2].c)), w = dir ? { dir, L: dir > 0 ? lev(k) : lev(k + 1), till: n - 1 + WAIT } : f.type === 'retest' && wait && n <= wait.till ? wait : null;
      if (w && go(w.dir)) now = { dir: w.dir, level: w.L, stop: w.L - w.dir * f.sl * step, target: w.L + w.dir * f.tp * step };
    }
    Object.defineProperty(T, 'now', { value: now }); return T;
  }
  function stat(T) {
    const n = T.length; if (!n) return { n: 0, win: 0, r: 0, se: 0 };
    const r = T.reduce((s, t) => s + t.r, 0) / n, se = n > 1 ? Math.sqrt(T.reduce((s, t) => s + (t.r - r) ** 2, 0) / (n - 1) / n) : 0;
    return { n, win: T.filter(t => t.r > 0).length / n, r, se };
  }
  /* เลือกสูตรจาก 70% แรกเท่านั้น แล้วพิสูจน์กับ 30% หลังที่ไม่ได้ใช้เลือก
     และเทียบสูตรเดียวกันบนแนวที่เลื่อนไปตำแหน่งอื่น เพื่อดูว่าราคาแนวของผู้ใช้พิเศษกว่าแนวทั่วไปไหม */
  function analyze(C, base, step) {
    if (C.length < WARM + 40) return { few: true, bars: C.length };
    const tr = trends(C), cut = WARM + Math.round((C.length - WARM) * 0.7), all = FORMULAS.map(f => {
      const T = sim(C, tr, base, step, f); return { f, T, all: stat(T), train: stat(T.filter(t => t.j < cut)), test: stat(T.filter(t => t.i >= cut)) };
    });
    // สูตรที่ช่วงเลือกได้กำไรมาก่อนเสมอ ถ้าไม่มีเลยจึงเหลือสูตรที่ขาดทุนน้อยสุด
    const score = x => x.train.r > 0 ? 1e6 + x.train.r - x.train.se : x.train.r, can = all.filter(x => x.train.n >= 12).sort((a, b) => score(b) - score(a));
    if (!can.length) return { few: true, bars: C.length, trades: Math.max(...all.map(x => x.all.n)) };
    const best = can[0], shift = []; for (let k = 1; k < 40; k++) shift.push(stat(sim(C, tr, base + step * k / 40, step, best.f)).r);
    const m = shift.reduce((a, b) => a + b, 0) / shift.length, a = best.all, t = best.test;
    const grade = best.train.r <= 0 ? 'none' : t.n < 10 ? 'few' : t.r <= 0 ? 'fail' : t.n >= 20 && t.r - 1.64 * t.se > 0 ? 'pass' : 'weak';
    let rng = 0; for (let i = C.length - 50; i < C.length; i++) rng += C[i].h - C[i].l;
    return { best, grade, rank: can, shift: m, beat: shift.filter(v => v < a.r).length / shift.length, trend: tr[C.length - 1], from: C[WARM].t, cutT: C[cut].t, to: C.at(-1).t, bars: C.length, range: rng / 50 };
  }
  // ออเดอร์ถัดไปที่แนวใกล้สุดฝั่งละ 2 ตามสูตร f
  function plan(f, base, step, price, trend) {
    const g = root.GoldEngine.grid(base, step, price), out = [];
    for (const [L, up] of [[g.res[1], 1], [g.res[0], 1], [g.sup[0], -1], [g.sup[1], -1]]) {
      if (L == null) continue; const dir = f.type === 'bounce' ? -up : up;
      if (f.follow && trend !== dir) continue; out.push({ dir, level: L, stop: L - dir * f.sl * step, target: L + dir * f.tp * step });
    }
    return out;
  }
  root.GoldEntry = { analyze, plan, sim, stat, trends, FORMULAS };
})(typeof window === 'undefined' ? globalThis : window);
