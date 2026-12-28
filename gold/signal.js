/* สัญญาณ 1H: แพทเทิร์นเบรกแล้ว + วอลุ่มทางเดียวกันบนแท่งที่เพิ่งปิด
   เข้าตอนเปิดแท่งถัดไป หยุดตามจุดหยุดของแพทเทิร์น เป้า RR 1:3 ถือทีละไม้ ไม่เกิน 60 แท่ง แพทเทิร์นหนึ่งครั้งเข้าได้ไม้เดียว
   ถ้าแท่งเดียวแตะทั้งจุดหยุดและเป้า นับว่าโดนหยุด */
(function (root) {
  'use strict';
  const RR = 3, HOLD = 60, WIN = 400, LOOK = 300, MINRISK = 0.0005, COST = 0.00012;      // เริ่มใหม่โดยไม่มีสถานะเดิม ไล่ย้อน LOOK แท่ง
  const G = () => root.GoldEngine;
  // แพทเทิร์นที่เข้าได้หลังแท่ง i ปิด เห็นเฉพาะแท่งถึง i
  function ready(C, i, used) {
    const d = G().volume(C.slice(Math.max(0, i - 1), i + 1)).at(-1); if (!d) return [];
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1);
    return G().detect(W).filter(o => o.status === 'confirmed' && o.dir === d).map(o => ({ id: o.id, dir: o.dir, stop: o.stop, key: keyOf(o, W) })).filter(o => !used.includes(o.key));
  }
  const keyOf = (o, C) => o.id + o.dir + C[o.breakIdx ?? o.end].t;
  // เดินหนึ่งแท่ง: เปิดไม้ถ้าครบเงื่อนไขจากแท่งก่อน แล้วเช็กหยุด/เป้า ไม่แก้ st เดิม
  function step(st, b) {
    let { pos, used, trade, log = [] } = st;
    if (pos) pos = { ...pos, n: pos.n + 1 };
    else for (const o of st.cand) {
      const risk = o.dir * (b.o - o.stop); if (risk < b.o * MINRISK) continue;
      pos = { id: o.id, dir: o.dir, entry: b.o, stop: o.stop, target: b.o + o.dir * RR * risk, risk, t: b.t, at: st.last, n: 0 }; used = [...used, o.key].slice(-60); break;
    }
    if (pos) {
      const d = pos.dir; let x = null, why;
      if (d * ((d > 0 ? b.l : b.h) - pos.stop) <= 0) { x = d * (b.o - pos.stop) < 0 ? b.o : pos.stop; why = 'stop'; }
      else if (d * ((d > 0 ? b.h : b.l) - pos.target) >= 0) { x = d * (b.o - pos.target) > 0 ? b.o : pos.target; why = 'target'; }
      else if (pos.n >= HOLD) { x = b.c; why = 'time'; }
      if (x != null) { trade = { ...pos, x, why, end: b.t }; pos = null;
        log = [...log, { id: trade.id, dir: d, t: trade.t, end: b.t, entry: trade.entry, x, why, r: (d * (x - trade.entry) - COST * trade.entry) / trade.risk }]; }
    }
    return { pos, used, trade, log, from: st.from, last: st.last, cand: [] };
  }
  // สถานะว่าง ณ แท่ง i เริ่มนับสถิติจากแท่งถัดไป
  const start = (C, i) => ({ pos: null, used: [], trade: null, log: [], from: C[i].t + 36e5, last: C[i].t, cand: ready(C, i, []) });
  // สรุปแพ้ชนะ: r = กำไรเป็นจำนวนเท่าของเงินที่เสี่ยง หักสเปรดแล้ว
  function stats(L) { let win = 0, sum = 0, run = 0, streak = 0; for (const t of L) { sum += t.r; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); } return { n: L.length, win, lose: L.length - win, sum, streak }; }
  // C = แท่งที่ปิดแล้ว, st = สถานะเดิม (st.last = เวลาแท่งล่าสุดที่คิดแล้ว) คืนสถานะหลังแท่งสุดท้าย
  function run(C, st, each) {
    let i = st ? C.findIndex(c => c.t === st.last) : -1;
    if (i < 0) { i = Math.max(1, C.length - 1 - LOOK); st = start(C, i); }
    for (i++; i < C.length; i++) {
      const q = step(st, C[i]); q.last = C[i].t; if (!q.pos) q.cand = ready(C, i, q.used);
      if (each && q.trade !== st.trade) each(q.trade); st = q;
    }
    return st;
  }
  root.GoldSignal = { RR, HOLD, start, stats, run, step, keyOf };
})(typeof window === 'undefined' ? globalThis : window);
