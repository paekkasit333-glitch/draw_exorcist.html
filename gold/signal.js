/* สัญญาณ 1H: แพทเทิร์นเบรกแล้ว + วอลุ่มทางเดียวกันบนแท่งที่เพิ่งปิด
   ราคาเข้า = เปิดแท่งถัดไป หยุดและ TP ตามจุดหยุดกับเป้าของแพทเทิร์น ทุกสัญญาณเป็นอิสระต่อกัน ไม่ต้องรอสัญญาณเก่าจบ
   แท่งละไม่เกินหนึ่งสัญญาณ แพทเทิร์นหนึ่งครั้งออกได้ครั้งเดียว ถ้าแท่งเดียวแตะทั้งจุดหยุดและ TP นับว่าโดนหยุด */
(function (root) {
  'use strict';
  const MINRR = 0.2, WIN = 400, LOOK = 300, MINRISK = 0.0005, COST = 0.00012;      // เริ่มใหม่โดยไม่มีสถานะเดิม ไล่ย้อน LOOK แท่ง
  const G = () => root.GoldEngine;
  // แพทเทิร์นที่ออกสัญญาณได้หลังแท่ง i ปิด เห็นเฉพาะแท่งถึง i
  function ready(C, i, used) {
    const d = G().volume(C.slice(Math.max(0, i - 1), i + 1)).at(-1); if (!d) return [];
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1);
    return G().detect(W).filter(o => o.status === 'confirmed' && o.dir === d).map(o => ({ id: o.id, dir: o.dir, stop: o.stop, target: o.target, key: keyOf(o, W) })).filter(o => !used.includes(o.key));
  }
  const keyOf = (o, C) => o.id + o.dir + C[o.breakIdx ?? o.end].t;
  // เดินหนึ่งแท่ง: ออกสัญญาณถ้าครบเงื่อนไขจากแท่งก่อน แล้วเช็กหยุด/TP ของทุกสัญญาณที่ยังไม่จบ ไม่แก้ st เดิม
  function step(st, b) {
    let { used, sig, log } = st, open = st.open;
    // เปิดเลยจุดหยุด หรือใกล้ TP เกินไป ไม่ออกสัญญาณ
    const ok = st.cand.filter(o => { const risk = o.dir * (b.o - o.stop); return risk >= b.o * MINRISK && o.dir * (o.target - b.o) > MINRR * risk; });
    if (ok.length) {
      const o = ok[0]; sig = { id: o.id, dir: o.dir, entry: b.o, stop: o.stop, target: o.target, risk: o.dir * (b.o - o.stop), t: b.t, at: st.last };
      open = [...open, sig]; used = [...used, ...ok.map(q => q.key)].slice(-200);
    }
    const left = [];
    for (const s of open) {
      const d = s.dir; let x = null, why;
      if (d * ((d > 0 ? b.l : b.h) - s.stop) <= 0) { x = d * (b.o - s.stop) < 0 ? b.o : s.stop; why = 'stop'; }
      else if (d * ((d > 0 ? b.h : b.l) - s.target) >= 0) { x = d * (b.o - s.target) > 0 ? b.o : s.target; why = 'target'; }
      if (x == null) { left.push(s); continue; }
      log = [...log, { id: s.id, dir: d, t: s.t, end: b.t, entry: s.entry, x, why, r: (d * (x - s.entry) - COST * s.entry) / s.risk }];
      if (sig && sig.at === s.at) sig = { ...s, why, x, end: b.t };
    }
    return { open: left, used, sig, log, from: st.from, last: st.last, cand: [] };
  }
  // สถานะว่าง ณ แท่ง i เริ่มนับสถิติจากแท่งถัดไป
  const start = (C, i) => ({ open: [], used: [], sig: null, log: [], from: C[i].t + 36e5, last: C[i].t, cand: ready(C, i, []) });
  // สรุปแพ้ชนะ: r = กำไรเป็นจำนวนเท่าของเงินที่เสี่ยง หักสเปรดแล้ว
  function stats(L) { let win = 0, sum = 0, run = 0, streak = 0; for (const t of L) { sum += t.r; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); } return { n: L.length, win, lose: L.length - win, sum, streak }; }
  // C = แท่งที่ปิดแล้ว, st = สถานะเดิม (st.last = เวลาแท่งล่าสุดที่คิดแล้ว), to = คิดถึงแท่งไหน คืนสถานะหลังแท่งสุดท้าย
  function run(C, st, to = C.length) {
    let i = st ? C.findIndex(c => c.t === st.last) : -1;
    if (i < 0) { i = Math.max(1, C.length - 1 - LOOK); st = start(C, i); }
    for (i++; i < to; i++) { st = step(st, C[i]); st.last = C[i].t; st.cand = ready(C, i, st.used); }
    return st;
  }
  root.GoldSignal = { start, stats, run, step, keyOf };
})(typeof window === 'undefined' ? globalThis : window);
