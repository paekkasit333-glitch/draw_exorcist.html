/* จำลองวิธี M5 ไล่กรอบ Center: แท่งที่ปิดแล้วเปิดและปิดอยู่ฝั่งเดียวกันของ Center Line และสีตรงทิศ เข้าที่ราคาเปิดแท่ง M5 ถัดไป
   SL ที่แนวรองหรือแนวหลักเส้นที่ 2 นับจาก Center ของกรอบที่เข้า (Buy ใต้เส้น Sell เหนือเส้น) กำไรถึง 850 จุดเลื่อน SL มาที่ทุน +200 จุด
   โดน SL (รวม SL กันทุน) แล้วขยับไป M15 จนกว่าจะปิดกำไรด้วย Center ค่อยกลับ M5 ปิดกำไรเมื่อแท่ง M5 ปิดกลับข้าม Center ของ M5
   Center M5 เปลี่ยนสี 2 ครั้งขึ้นไปใน 5 แท่ง (ไซด์เวย์) ไม้ใหม่ใช้สัญญาณ M15 ไม้ค้างครบ 3 ชม. ยังไม่ถึงจุดกันทุน ถือต่อแล้วหาไม้ที่ 2 จาก M15 ได้ (รวมไม่เกิน 2)
   ไม้ที่ค้างจนถูกย้ายไปช่องสอง (side) ปิดด้วยกฎเดิม แต่ผลของมันไม่เปลี่ยนกรอบที่ใช้หาไม้
   คิดทีละแท่ง M5 สถานะเป็นข้อมูลล้วน เก็บลงเครื่องแล้วเดินต่อได้ผลเท่ากับคิดรวดเดียว */
(function (root) {
  'use strict';
  const M5 = 3e5, VER = 6, COST = 0.5, LOOK = 20, MIN = 10, RUN = 8.5, LOCK = 2, HELD = 36, CHOP = 5, FLIPS = 2;        // MIN = SL แคบกว่า 1,000 จุดไม่เข้า
  const TFS = [['m5', M5], ['m15', 3 * M5]], WARM = 17 * 864e5;
  const slot = (t, i) => Math.floor(t / TFS[i][1]) * TFS[i][1];
  const init = () => ({ ver: VER, last: 0, tf: TFS.map(() => ({ cur: null, bars: [], v: null, col: 0, fl: [] })), stage: 0, open: [], log: [] });
  // ปิดแท่งของกรอบหนึ่ง แล้วขยับ Center ถ้าสวิงซ้ายขวาข้างละ 2 แท่งยืนยัน (สูตรเดียวกับ GoldEngine.centerLine)
  function shut(T) {
    const bars = [...T.bars, T.cur].slice(-LOOK), n = bars.length; let v = T.v;
    if (n >= 5) {
      const [a, b, c, d, e] = bars.slice(-5), hi = c.h >= a.h && c.h >= b.h && c.h > d.h && c.h > e.h, lo = c.l <= a.l && c.l <= b.l && c.l < d.l && c.l < e.l;
      if (hi || lo) { const p = hi ? c.h : c.l; v = v == null ? p : (v * 2 + p) / 3; }
    }
    // col = สีของ Center ที่แท่งนี้ fl = แท่งล่าสุดแท่งไหนทำให้เปลี่ยนสี
    const col = v == null ? 0 : (T.cur.h + T.cur.l) / 2 >= v ? 1 : -1;
    return { cur: null, bars, v, col: col || T.col, fl: [...T.fl, col && T.col && col !== T.col ? 1 : 0].slice(-CHOP) };
  }
  // เปิดและปิดฝั่งเดียวกันของเส้น และสีตรงทิศ
  const side = (c, v) => v == null ? 0 : c.o > v && c.c > c.o ? 1 : c.o < v && c.c < c.o ? -1 : 0;
  // แนวเส้นที่ n นับจากราคา v ไปทางสวนไม้ lines = { base, step } แนวหลัก แบ่งเป็นแนวรองช่องละ step / SUB
  const line = ({ base, step }, d, v, n = 2) => { const g = step / root.GoldEngine.SUB, q = (v - base) / g; return base + (d > 0 ? Math.ceil(q) - n : Math.floor(q) + n) * g; };
  const choppy = st => st.tf[0].fl.reduce((a, x) => a + x, 0) >= FLIPS;
  // เดินหนึ่งแท่ง M5 (b) ตัดสินใจจากแท่งที่ปิดก่อนหน้าเท่านั้น trade = false ใช้ช่วงอุ่นเครื่อง ไม่เปิดไม้ ไม่มี lines ก็ไม่เปิดไม้
  function step(st, b, lines, trade = true) {
    const fresh = [], log = [...st.log]; let { stage } = st, p = st.open.find(q => !q.side) || null, held = st.open.find(q => q.side) || null;
    const tf = st.tf.map((T, i) => {
      const t = slot(b.t, i); if (T.cur && T.cur.t !== t) { T = shut(T); fresh[i] = true; }
      return T;
    });
    const end = (q, x, why) => { log.push({ ...q, end: b.t, x, why, r: (q.dir * (x - q.entry) - COST) / q.risk }); if (!q.side) stage = why === 'center' ? 0 : TFS.length - 1; return null; };
    const byCenter = q => { const T = tf[0], c = T.bars.at(-1); return q && fresh[0] && q.dir * (c.c - T.v) < 0 && q.dir * (b.o - q.entry) > COST ? end(q, b.o, 'center') : q; };
    const byStop = q => {
      if (q && q.dir * ((q.dir > 0 ? b.l : b.h) - q.stop) <= 0) return end(q, q.t < b.t && q.dir * (b.o - q.stop) < 0 ? b.o : q.stop, q.safe ? 'lock' : 'stop');
      // กันทุน: ไม่รู้ลำดับในแท่ง จึงมีผลตั้งแต่แท่งถัดไป ยกเว้นแท่งนั้นปิดเลยจุดกันไปแล้ว ซึ่งแปลว่าโดนแน่
      if (q && !q.safe && q.dir * ((q.dir > 0 ? b.h : b.l) - q.entry) >= RUN) { q = { ...q, safe: true, stop: q.entry + q.dir * LOCK }; if (q.dir * (b.c - q.stop) <= 0) return end(q, q.stop, 'lock'); }
      return q;
    };
    if (p) p = { ...p, age: p.age + 1 };
    if (p && !held && !p.safe && p.age >= HELD) { held = { ...p, side: true }; p = null; stage = TFS.length - 1; }
    held = byStop(byCenter(held)); p = byCenter(p);
    const k = held || choppy({ tf }) ? TFS.length - 1 : stage;
    if (!p && trade && lines?.step > 0 && fresh[k] && tf[k].bars.length >= LOOK) {
      const T = tf[k], d = side(T.bars.at(-1), T.v);
      if (d) { const stop = line(lines, d, T.v), risk = d * (b.o - stop); if (risk > MIN) p = { id: 'm5', tf: TFS[k][0], k, dir: d, t: b.t, entry: b.o, stop, risk, target: null, age: 0 }; }
    }
    p = byStop(p);
    const next = tf.map((T, i) => ({ ...T, cur: T.cur ? { ...T.cur, h: Math.max(T.cur.h, b.h), l: Math.min(T.cur.l, b.l), c: b.c } : { t: slot(b.t, i), o: b.o, h: b.h, l: b.l, c: b.c } }));
    return { ver: VER, last: b.t, tf: next, stage, open: [held, p].filter(Boolean), log };
  }
  root.GoldM5 = { VER, WARM, M5, COST, MIN, LOOK, RUN, LOCK, HELD, TFS, init, choppy, step, slot, side, line };
})(typeof window === 'undefined' ? globalThis : window);
