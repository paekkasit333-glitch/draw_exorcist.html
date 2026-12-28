/* แกนของโหมดเล่นย้อนหลัง: เดินทีละแท่ง 1H แล้วประกอบแท่ง 4H/D/W จากแท่ง 1H ที่ผ่านมาแล้วเท่านั้น จึงไม่เห็นอนาคต
   H1 = แท่ง 1H ครอบช่วงก่อนและหลังจุดเริ่ม, hist = แท่ง 4h/1d/1w ก่อนจุดเริ่ม T0 */
(function (root) {
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR, MS = { '1h': HOUR, '4h': 4 * HOUR, '1d': DAY, '1w': 7 * DAY };
  const bucket = (t, k) => k === '1w' ? Math.floor((t - 4 * DAY) / MS[k]) * MS[k] + 4 * DAY : Math.floor(t / MS[k]) * MS[k];   // สัปดาห์เริ่มวันจันทร์ UTC
  const merge = (b, c) => { b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; return b; };
  function make(H1, hist, T0, keep = () => true) {
    const start = H1.findLastIndex(c => c.t + HOUR <= T0), agg = {};
    for (const k of ['4h', '1d', '1w']) {
      const A = []; for (let i = 0; i < H1.length; i++) {
        const c = H1[i], t = bucket(c.t, k); if (t + MS[k] <= T0 || !keep(t, k)) continue;
        if (A.length && A.at(-1).t === t) A.at(-1).to = i, merge(A.at(-1), c); else A.push({ t, o: c.o, h: c.h, l: c.l, c: c.c, from: i, to: i });
      }
      agg[k] = { old: hist[k].filter(c => c.t + MS[k] <= T0).slice(-400), A };
    }
    // สภาพตลาดหลังแท่ง 1H ที่ i ปิด: closed ใช้หาแพทเทิร์น, C รวมแท่งที่กำลังวิ่ง
    function at(i) {
      const T = H1[i].t + HOUR, out = { T, price: H1[i].c, tf: {} }, h = H1.slice(Math.max(0, i - 399), i + 1);
      out.tf['1h'] = { closed: h, C: h };
      for (const k of ['4h', '1d', '1w']) {
        const { old, A } = agg[k], done = A.filter(b => b.t + MS[k] <= T).map(({ t, o, h, l, c }) => ({ t, o, h, l, c })), closed = [...old, ...done].slice(-400), run = A.find(b => b.t + MS[k] > T && b.from <= i);
        let C = closed; if (run) { const p = { ...H1[run.from], t: run.t }; for (let j = run.from + 1; j <= i; j++) merge(p, H1[j]); C = [...closed, p]; }
        out.tf[k] = { closed, C };
      }
      return out;
    }
    return { start, end: H1.length - 1, at, hours: i => H1.slice(Math.max(0, i - 899), i + 1), T0, last: H1.at(-1).t + HOUR };
  }
  root.GoldReplay = { make, bucket, MS };
})(typeof window === 'undefined' ? globalThis : window);
