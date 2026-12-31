/* จำลองวิธี M5 ไล่กรอบ Center: แท่งที่ปิดแล้วเปิดและปิดอยู่ฝั่งเดียวกันของ Center Line และสีตรงทิศ เข้าที่ราคาเปิดแท่ง M5 ถัดไป
   SL ที่แนวรองหรือแนวหลักเส้นที่ 2 นับจาก Center ของกรอบที่เข้า (Buy ใต้เส้น Sell เหนือเส้น) กำไรถึง 850 จุดเลื่อน SL มาที่ทุน +200 จุด
   โดน SL (รวม SL กันทุน) แล้วขยับไป M15 จนกว่าจะปิดกำไรด้วย Center ค่อยกลับ M5 ปิดกำไรเมื่อแท่ง M5 ปิดกลับข้าม Center ของ M5
   คิดทีละแท่ง M5 สถานะเป็นข้อมูลล้วน เก็บลงเครื่องแล้วเดินต่อได้ผลเท่ากับคิดรวดเดียว */
(function (root) {
  'use strict';
  const M5 = 3e5, VER = 4, COST = 0.5, LOOK = 20, MIN = 10, RUN = 8.5, LOCK = 2;        // MIN = SL แคบกว่า 1,000 จุดไม่เข้า
  const TFS = [['m5', M5], ['m15', 3 * M5]], WARM = 17 * 864e5;
  const slot = (t, i) => Math.floor(t / TFS[i][1]) * TFS[i][1];
  const init = () => ({ ver: VER, last: 0, tf: TFS.map(() => ({ cur: null, bars: [], v: null })), stage: 0, open: [], log: [] });
  // ปิดแท่งของกรอบหนึ่ง แล้วขยับ Center ถ้าสวิงซ้ายขวาข้างละ 2 แท่งยืนยัน (สูตรเดียวกับ GoldEngine.centerLine)
  function shut(T) {
    const bars = [...T.bars, T.cur].slice(-LOOK), n = bars.length; let v = T.v;
    if (n >= 5) {
      const [a, b, c, d, e] = bars.slice(-5), hi = c.h >= a.h && c.h >= b.h && c.h > d.h && c.h > e.h, lo = c.l <= a.l && c.l <= b.l && c.l < d.l && c.l < e.l;
      if (hi || lo) { const p = hi ? c.h : c.l; v = v == null ? p : (v * 2 + p) / 3; }
    }
    return { cur: null, bars, v };
  }
  // เปิดและปิดฝั่งเดียวกันของเส้น และสีตรงทิศ
  const side = (c, v) => v == null ? 0 : c.o > v && c.c > c.o ? 1 : c.o < v && c.c < c.o ? -1 : 0;
  // แนวเส้นที่ n นับจากราคา v ไปทางสวนไม้ lines = { base, step } แนวหลัก แบ่งเป็นแนวรองช่องละ step / SUB
  const line = ({ base, step }, d, v, n = 2) => { const g = step / root.GoldEngine.SUB, q = (v - base) / g; return base + (d > 0 ? Math.ceil(q) - n : Math.floor(q) + n) * g; };
  // เดินหนึ่งแท่ง M5 (b) ตัดสินใจจากแท่งที่ปิดก่อนหน้าเท่านั้น trade = false ใช้ช่วงอุ่นเครื่อง ไม่เปิดไม้ ไม่มี lines ก็ไม่เปิดไม้
  function step(st, b, lines, trade = true) {
    const fresh = [], log = [...st.log]; let { stage } = st, p = st.open[0] || null;
    const tf = st.tf.map((T, i) => {
      const t = slot(b.t, i); if (T.cur && T.cur.t !== t) { T = shut(T); fresh[i] = true; }
      return T;
    });
    const done = (x, why) => { const r = (p.dir * (x - p.entry) - COST) / p.risk; log.push({ ...p, end: b.t, x, why, r }); stage = why === 'center' ? 0 : TFS.length - 1; p = null; };
    if (p && fresh[0]) { const T = tf[0], c = T.bars.at(-1); if (p.dir * (c.c - T.v) < 0 && p.dir * (b.o - p.entry) > COST) done(b.o, 'center'); }
    if (!p && trade && lines?.step > 0 && fresh[stage] && tf[stage].bars.length >= LOOK) {
      const T = tf[stage], d = side(T.bars.at(-1), T.v);
      if (d) { const stop = line(lines, d, T.v), risk = d * (b.o - stop); if (risk > MIN) p = { id: 'm5', tf: TFS[stage][0], k: stage, dir: d, t: b.t, entry: b.o, stop, risk, target: null }; }
    }
    if (p && p.dir * ((p.dir > 0 ? b.l : b.h) - p.stop) <= 0) done(p.t < b.t && p.dir * (b.o - p.stop) < 0 ? b.o : p.stop, p.safe ? 'lock' : 'stop');
    // กันทุน: ไม่รู้ลำดับในแท่ง จึงมีผลตั้งแต่แท่งถัดไป ยกเว้นแท่งนั้นปิดเลยจุดกันไปแล้ว ซึ่งแปลว่าโดนแน่
    if (p && !p.safe && p.dir * ((p.dir > 0 ? b.h : b.l) - p.entry) >= RUN) { p = { ...p, safe: true, stop: p.entry + p.dir * LOCK }; if (p.dir * (b.c - p.stop) <= 0) done(p.stop, 'lock'); }
    const next = tf.map((T, i) => ({ ...T, cur: T.cur ? { ...T.cur, h: Math.max(T.cur.h, b.h), l: Math.min(T.cur.l, b.l), c: b.c } : { t: slot(b.t, i), o: b.o, h: b.h, l: b.l, c: b.c } }));
    return { ver: VER, last: b.t, tf: next, stage, open: p ? [p] : [], log };
  }
  root.GoldM5 = { VER, WARM, M5, COST, MIN, LOOK, RUN, LOCK, TFS, init, step, slot, side, line };
})(typeof window === 'undefined' ? globalThis : window);
