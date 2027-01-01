/* จำลองสูตร 7 ให้เครื่องมือทุกตัวช่วยกันเลือกไม้ ทิศ: SuperTrend D และ Center 4H สีเดียวกัน
   ยืนยัน: เครื่องมือ 11 ตัว (votes) ตัวที่ตรงทิศต้องมากกว่าตัวที่สวนอย่างน้อย 2
   เข้า: แท่ง M15 ปิดข้าม Center M15 ไปทางเดียวกัน ที่ราคาเปิดแท่ง M15 ถัดไป ถือได้ไม่เกิน 2 ไม้ SL 2 เท่าของ ATR 1H จากราคาปิดแท่งสัญญาณ
   ปิด: วิ่งถึง 2R แล้ว SL ตามเก็บ 70% ของกำไรสูงสุด หรือ Center 4H เปลี่ยนสี
   เดินทีละแท่ง M15 ใช้เฉพาะแท่งที่ปิดแล้ว สถานะเป็นข้อมูลล้วน ตัดแท่ง M15 และคิด Center M15 ด้วยโค้ดเดียวกับ way6m.js */
(function (root) {
  'use strict';
  const E = root.GoldEngine, M = root.GoldWay6m, HOUR = 36e5, VER = 1, COST = 0.5, MIN = .0015, TIGHT = 4, CAP = .05, NEED = 2, MAX = 2, ATR = 2, RUN = 2, KEEP = .7, WIN = 300, ALIVE = 24, LEN = 14;
  const FRAMES = [['h', HOUR], ['f', 4 * HOUR], ['d', 24 * HOUR], ['w', 168 * HOUR]];
  const init = () => ({ ver: VER, last: 0, cur: null, q: [], ind: M.init().ind, sig: null, open: [], log: [] });
  // สภาพของกรอบหนึ่งหลังปิดแต่ละแท่ง: at เวลาปิด st สี SuperTrend c สี Center tr โครงสร้าง atr ระยะแกว่งเฉลี่ย
  function frame(C, ms) {
    const S = E.superTrend(C), L = E.centerLine(C), ev = E.structure(C).events; let j = 0, tr = 0, atr = null;
    return C.map((b, i) => {
      while (j < ev.length && ev[j].i <= i) tr = ev[j++].dir;
      const p = C[i - 1]?.c, r = p == null ? b.h - b.l : Math.max(b.h, p) - Math.min(b.l, p); atr = atr == null ? r : (atr * (LEN - 1) + r) / LEN;
      return { at: b.t + ms, st: S[i]?.dir || 0, line: S[i]?.v ?? null, c: L[i] == null ? 0 : (b.h + b.l) / 2 >= L[i] ? 1 : -1, mid: L[i], tr, atr };
    });
  }
  // แพทเทิร์นที่เพิ่งเบรกใน 2 แท่งล่าสุดของ C ฝั่งไหนมากกว่า เห็นแค่ WIN แท่งหลังสุด
  const broke = C => { const w = C.slice(-WIN); return w.length < WIN ? 0 : Math.sign(E.detect(w).reduce((a, o) => a + (o.status === 'confirmed' && o.breakIdx >= WIN - 2 ? o.dir : 0), 0)); };
  // P = { last, L: [[เวลาเปิดแท่ง, ฝั่ง]] } เดินต่อจากแท่งที่เคยหาแล้ว ครั้งละไม่เกิน max แท่ง เพราะหาแพทเทิร์นช้า
  function scan(P, C, from, max = Infinity) {
    let { last, L } = P || { last: 0, L: [] }, n = 0; L = [...L];
    for (let i = 0; i < C.length && n < max; i++) { if (C[i].t <= last || C[i].t < from) continue; const s = broke(C.slice(Math.max(0, i + 1 - WIN), i + 1)); if (s) L.push([C[i].t, s]); last = C[i].t; n++; }
    return { last, L, done: !C.length || last >= C.at(-1).t };
  }
  const context = (H, F, D, W, ph, pf) => ({ h: frame(H, HOUR), f: frame(F, 4 * HOUR), d: frame(D, 24 * HOUR), w: frame(W, 168 * HOUR), ph, pf });
  // สภาพทุกกรอบ ณ เวลา t จากแท่งที่ปิดไม่เกิน t
  const seek = (L, ok) => { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (ok(L[m])) a = m + 1; else b = m; } return L[a - 1]; };
  function look(X, t) {
    const o = {}; for (const [k] of FRAMES) { o[k] = seek(X[k], x => x.at <= t); if (!o[k]) return null; }
    for (const [k, P, ms] of [['ph', X.ph, HOUR], ['pf', X.pf, 4 * HOUR]]) { const x = seek(P.L, x => x[0] + ms <= t); o[k] = x && t - x[0] < ALIVE * ms ? x[1] : 0; }
    return o;
  }
  const votes = o => [['SuperTrend W', o.w.st], ['SuperTrend D', o.d.st], ['SuperTrend 4H', o.f.st], ['SuperTrend 1H', o.h.st], ['Center D', o.d.c], ['Center 4H', o.f.c], ['โครงสร้าง D', o.d.tr], ['โครงสร้าง 4H', o.f.tr], ['โครงสร้าง 1H', o.h.tr], ['แพทเทิร์น 4H', o.pf], ['แพทเทิร์น 1H', o.ph]];
  const score = (o, d) => votes(o).reduce((a, [, s]) => a + s * d, 0), way = o => o.d.st && o.d.st === o.f.c ? o.d.st : 0;
  // เดินหนึ่งแท่ง M15 live = แท่งยังไม่จบ ใช้ดูผลเท่านั้น อย่าบันทึก
  function step(st, X, b, start, live = false) {
    let { open, sig } = st; const log = [...st.log], o = look(X, b.t), held = open.length;
    const end = (p, x, why) => { const { cut, ...t } = p; log.push({ ...t, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk }); return false; };
    // ตัดสินใจไว้ตอนแท่งก่อนปิด ทำที่ราคาเปิดแท่งนี้
    open = open.filter(p => p.cut ? end(p, b.o, 'keep') : o && o.f.c === -p.dir ? end(p, b.o, 'mid') : true);
    if (sig && o && b.t >= start && held < MAX && way(o) === sig.d) {
      const n = score(o, sig.d), stop = sig.c - sig.d * ATR * o.h.atr, risk = sig.d * (b.o - stop);
      if (n >= NEED && risk > Math.max(TIGHT, b.o * MIN) && risk <= b.o * CAP) open = [...open, { id: 'w7', tf: 'm15', dir: sig.d, t: b.t, entry: b.o, stop, risk, target: null, n, pk: 0 }];
    }
    open = open.filter(p => p.dir * ((p.dir > 0 ? b.l : b.h) - p.stop) > 0 || end(p, p.t < b.t && p.dir * (b.o - p.stop) < 0 ? b.o : p.stop, p.safe ? 'keep' : 'stop'));
    if (live) return { ...st, open, log };
    open = open.map(p => {                                         // SL ใหม่มีผลแท่งถัดไป แท่งปิดเลยจุดล็อกไปแล้วให้ปิดที่ราคาเปิดแท่งหน้า
      const pk = Math.max(p.pk, p.dir * ((p.dir > 0 ? b.h : b.l) - p.entry)), v = p.entry + p.dir * pk * KEEP; if (pk < RUN * p.risk || p.dir * (v - p.stop) <= 0) return { ...p, pk };
      return p.dir * (b.c - v) > 0 ? { ...p, pk, stop: v, safe: true } : { ...p, pk, cut: true };
    });
    const a = st.ind, ind = M.shut(a, b), c0 = a.b.at(-1)?.c, d = ind.v == null || a.v == null ? 0 : b.c > ind.v && c0 <= a.v ? 1 : b.c < ind.v && c0 >= a.v ? -1 : 0;
    sig = d ? { d, c: b.c } : null; return { ...st, open, log, ind, sig };
  }
  // เดินแท่งที่รออยู่ ready(t) = แท่งทุกกรอบที่ปิดก่อนเวลา t มาครบแล้ว
  function drain(st, X, start, ready = () => true) { let n = 0, s = st; const q = st.q; while (n < q.length && ready(q[n].t)) s = step(s, X, q[n++], start); return n ? { ...s, q: q.slice(n) } : st; }
  root.GoldWay7 = { VER, COST, NEED, MAX, ATR, RUN, KEEP, WIN, ALIVE, WARM: 60 * 864e5, init, frame, broke, scan, context, look, votes, score, way, step, drain };
})(typeof window === 'undefined' ? globalThis : window);
