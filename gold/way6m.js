/* จำลองสูตร 6 แบบเข้าด้วย M15: ทิศ การเพิ่มไม้ และการปิดเหมือน way6.js ทุกข้อ ต่างแค่จังหวะเข้าและ SL ไม้แรก
   เข้าเมื่อ SuperTrend W D 4H สีเดียวกัน และแท่ง M15 ที่ปิดแล้วเปิดและปิดพ้น Center M15 สีตรงทิศ ที่ราคาเปิดแท่ง M15 ถัดไป
   SL ที่เส้น SuperTrend M15 ถ้าสีตรงทิศ ไม่ตรงใช้เส้น 4H ไม่เกิน 3% ของราคาเข้า SL แคบกว่า 0.2% ไม่เข้า รอแท่งต่อไป
   เดินทีละแท่ง M15 สถานะเป็นข้อมูลล้วน q = แท่งที่ปิดแล้วแต่รอแท่ง 4H D W ที่ปิดก่อนหน้ามาครบ */
(function (root) {
  'use strict';
  const E = root.GoldEngine, W6 = root.GoldWay6, { H4, COST, CAP, FIB, TOP, SWING, BIG } = W6, M5 = 3e5, M15 = 9e5, VER = 1, MIN = .002, FACTOR = 3, LEN = 10, DAY = 864e5;
  const init = () => ({ ver: VER, last: 0, cur: null, q: [], ind: { b: [], v: null, atr: null, up: null, dn: null, dir: 1, line: null }, sig: 0, f: 0, block: 0, pend: null, open: [], log: [] });
  const merge = (a, c) => a ? { t: a.t, o: a.o, h: Math.max(a.h, c.h), l: Math.min(a.l, c.l), c: c.c } : { t: Math.floor(c.t / M15) * M15, o: c.o, h: c.h, l: c.l, c: c.c };
  // ต่อแท่ง M5 ที่ปิดแล้วเข้าแท่ง M15 (แก้ st ตรง ๆ)
  function feed(st, c) {
    if (c.t <= st.last) return st; const t = Math.floor(c.t / M15) * M15;
    if (st.cur && st.cur.t !== t) { st.q.push(st.cur); st.cur = null; }
    st.cur = merge(st.cur, c); st.last = c.t; if (c.t + M5 === t + M15) { st.q.push(st.cur); st.cur = null; } return st;
  }
  // Center และ SuperTrend ทีละแท่ง สูตรเดียวกับ GoldEngine.superTrend
  function shut(I, c) {
    const b = [...I.b, c].slice(-5), p = b.at(-2); let { v, up, dn, dir } = I;
    if (b.length === 5) { const [x, y, m, d, e] = b, hi = m.h >= x.h && m.h >= y.h && m.h > d.h && m.h > e.h, lo = m.l <= x.l && m.l <= y.l && m.l < d.l && m.l < e.l; if (hi || lo) { const q = hi ? m.h : m.l; v = v == null ? q : (v * 2 + q) / 3; } }
    const tr = p ? Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c)) : c.h - c.l, atr = I.atr == null ? tr : (I.atr * (LEN - 1) + tr) / LEN; if (v == null) return { ...I, b, atr };
    const lo = v - FACTOR * atr, hi = v + FACTOR * atr, u = up, d = dn; up = u != null && p.c > u ? Math.max(lo, u) : lo; dn = d != null && p.c < d ? Math.min(hi, d) : hi;
    dir = d != null && c.c > d ? 1 : u != null && c.c < u ? -1 : dir; return { b, v, atr, up, dn, dir, line: dir > 0 ? up : dn };
  }
  // สภาพหลังปิดแท่ง 4H แต่ละแท่ง: สี ซิกแซกสองขนาด และทิศจาก W กับ D
  function context(F, D, W) {
    const S = E.superTrend(F), L = [[D, DAY], [W, 7 * DAY]].map(([C, ms]) => E.superTrend(C).map((s, i) => s && { at: C[i].t + ms, dir: s.dir }).filter(Boolean)), at = [-1, -1]; let z = W6.zig(SWING), Z = W6.zig(BIG);
    return F.map((b, i) => { z = W6.zigStep(z, b); Z = W6.zigStep(Z, b); const d = L.map((A, q) => { while (at[q] + 1 < A.length && A[at[q] + 1].at <= b.t + H4) at[q]++; return A[at[q]]?.dir; }); return { t: b.t, c: b.c, s: S[i], z, Z, d: d[0] && d[0] === d[1] ? d[0] : 0 }; });
  }
  // เดินหนึ่งแท่ง M15 live = แท่งยังไม่จบ ใช้ดูผลเท่านั้น อย่าบันทึก
  function step(st, ctx, b, start, live = false) {
    let { f, block, pend, open, log } = st, X = null; log = [...log]; let i = ctx.length - 1; while (i >= 0 && ctx[i].t + H4 > b.t) i--; X = ctx[i]; let j = i; while (j > 0 && ctx[j - 1].t > f) j--;
    const end = (p, x, why) => log.push({ ...p, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk });
    const add = (k, v, more) => { const cap = b.o * (1 - k * CAP), stop = k > 0 ? Math.max(v, cap) : Math.min(v, cap), risk = k * (b.o - stop); if (risk > b.o * MIN) open = [...open, { id: 'w6', tf: more ? '4h' : 'm15', m: 1, dir: k, t: b.t, entry: b.o, stop, risk, target: null, wave: more }]; };
    for (; X && j <= i && ctx[j].t > f; j++) {
      const { s, z, Z, c } = ctx[j]; f = ctx[j].t; if (!s) continue; if (block && s.dir !== block) block = 0; pend = null; if (!open.length) continue;
      const k = open[0].dir, e = open[0].entry, l = W6.leg(z, k), w = W6.wave5(z, k), q = Z.turned ? W6.wave2(Z, k) : null;
      if (s.dir !== k) pend = { close: 'turn' };
      else if (w && k * (z.ext - w.top) > 0 && k * (z.ext - c) > TOP * k * (z.ext - w.low) && k * (c - e) > 0) { pend = { close: 'wave' }; block = k; }
      else if (l && k * (l[1] - c) > FIB * k * (l[1] - l[0]) && k * (l[1] - e) > 0) { pend = { close: 'fib' }; block = k; }
      else if (open.length < 2 && q != null) pend = { k, q };
    }
    const held = open.length; if (pend?.close) { for (const p of open) end(p, b.o, pend.close); open = []; } else if (pend && held) add(pend.k, pend.q, true); pend = null;
    const k = st.sig; if (b.t >= start && !held && k && X?.s && X.d === k && X.s.dir === k && block !== k) add(k, st.ind.dir === k && st.ind.line != null ? st.ind.line : X.s.v, false);
    open = open.filter(p => { if (p.dir * ((p.dir > 0 ? b.l : b.h) - p.stop) > 0) return true; end(p, p.t < b.t && p.dir * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop'); return false; });
    const ind = live ? st.ind : shut(st.ind, b), sig = live ? st.sig : ind.v == null ? 0 : b.o > ind.v && b.c > b.o ? 1 : b.o < ind.v && b.c < b.o ? -1 : 0;
    return { ...st, f, block, pend, open, log, ind, sig };
  }
  // เดินแท่งที่รออยู่ ready(t) = แท่ง 4H D W ที่ปิดก่อนเวลา t มาครบแล้ว
  function drain(st, ctx, start, ready = () => true) { let n = 0, s = st; const q = st.q; while (n < q.length && ready(q[n].t)) s = step(s, ctx, q[n++], start); return n ? { ...s, q: q.slice(n) } : st; }
  root.GoldWay6m = { VER, M15, MIN, WARM: 17 * DAY, init, merge, feed, shut, context, step, drain };
})(typeof window === 'undefined' ? globalThis : window);
