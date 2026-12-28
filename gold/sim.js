/* จำลองเทรด: 1H เบรกแพทเทิร์นตามทิศโครงสร้าง 4H เข้าที่ราคาเปิดแท่งถัดไป SL ตามจุดเสียรูป ถือทีละไม้
   คิดจากแท่งที่ปิดแล้วเท่านั้น เปิดเว็บเมื่อไรก็ไล่ต่อจากแท่งที่ค้างไว้ได้ ผลจึงไม่ขึ้นกับว่าเปิดหน้าเว็บอยู่หรือไม่ */
(function (root) {
  'use strict';
  const HOUR = 36e5, H4 = 4 * HOUR, WIN = 400, WARM = 72, MINRISK = 0.0005, COST = 0.00012;
  const START = Date.UTC(2026, 11, 28, 12);                      // เริ่มนับไม้ที่เปิดตั้งแต่แท่งนี้
  const VER = 2;                                                 // เพิ่มเลขเมื่อกติกาหาแพทเทิร์นหรือจำลองเปลี่ยน เว็บจะคิดผลใหม่ทั้งหมดตั้งแต่ START
  // tp = กี่เท่าของ SL, flip = แพทเทิร์น 1H เบรกฝั่งตรงข้ามแล้วทำอย่างไร: win ออกเฉพาะตอนมีกำไร, all ออกทุกกรณี
  const WAYS = { cut: { tp: 3, flip: 'win' }, run: { flip: 'all' }, fix: { tp: 3 } };
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่เพิ่งเบรกบนแท่ง i (เห็นเฉพาะแท่งถึง i) แต่ละครั้งที่เบรกนับครั้งเดียว
  function news(H, i, used) {
    const W = H.slice(Math.max(0, i + 1 - WIN), i + 1), out = [];
    for (const o of G().detect(W)) {
      if (o.status !== 'confirmed') continue; const key = o.id + o.dir + W[o.breakIdx].t;
      if (!used.includes(key)) { used.push(key); out.push({ id: o.id, dir: o.dir, stop: o.stop }); }
    }
    used.splice(0, used.length - 300); return out;
  }
  const trend = (F, T) => { let n = F.length; while (n && F[n - 1].t + H4 > T) n--; return n < 40 ? 0 : G().structure(F.slice(Math.max(0, n - WIN), n)).trend; };

  // เดินหนึ่งแท่งของวิธีเดียว ไม่แก้ s เดิม: กลับฝั่งออกที่ราคาเปิด แล้วเช็ก SL ก่อน TP
  function step(w, s, sig, tr, b) {
    let p = s.open, isNew = false;
    if (!p) {
      const c = sig.find(o => o.dir === tr && o.dir * (b.o - o.stop) >= b.o * MINRISK); if (!c) return s;
      const risk = c.dir * (b.o - c.stop); isNew = true;
      p = { id: c.id, dir: c.dir, t: b.t, entry: b.o, stop: c.stop, risk, target: w.tp ? b.o + c.dir * w.tp * risk : null };
    }
    const d = p.dir, shut = (x, why) => ({ open: null, log: [...s.log, { ...p, end: b.t, x, why, r: (d * (x - p.entry) - COST * p.entry) / p.risk }] });
    if (!isNew && w.flip && sig.some(o => o.dir === -d) && (w.flip === 'all' || d * (b.o - p.entry) > COST * p.entry)) return shut(b.o, 'flip');
    if (d * ((d > 0 ? b.l : b.h) - p.stop) <= 0) return shut(!isNew && d * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop');
    if (p.target != null && d * ((d > 0 ? b.h : b.l) - p.target) >= 0) return shut(p.target, 'target');
    return { open: p, log: s.log };
  }
  const all = (st, b) => Object.fromEntries(Object.keys(WAYS).map(k => [k, step(WAYS[k], st.v[k], st.sig, st.tr, b)]));

  // สถานะว่างก่อนแท่งแรกที่เปิดตั้งแต่ from คืน null ถ้าข้อมูลย้อนหลังไม่พอ
  function init(H, F, from = START) {
    let i = H.length - 1; while (i >= 0 && H[i].t >= from) i--;
    if (i < WIN + WARM || F.filter(c => c.t + H4 <= from).length < WIN) return null;
    const used = []; let sig = []; for (let j = i - WARM; j <= i; j++) sig = news(H, j, used);
    return { last: H[i].t, used, sig, tr: trend(F, H[i].t + HOUR), v: Object.fromEntries(Object.keys(WAYS).map(k => [k, { open: null, log: [] }])) };
  }
  // เดินต่อหนึ่งแท่งที่ปิดแล้ว H[i]
  function next(st, H, F, i) {
    const used = [...st.used], v = all(st, H[i]);
    return { last: H[i].t, v, sig: news(H, i, used), used, tr: trend(F, H[i].t + HOUR) };
  }
  function stats(L) {
    let win = 0, r = 0, pt = 0, run = 0, streak = 0;
    for (const t of L) { r += t.r; pt += t.r * t.risk * 100; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); }
    return { n: L.length, win, lose: L.length - win, r, pt, streak };
  }
  root.GoldSim = { START, VER, WIN, WARM, WAYS, COST, init, next, live: all, step, stats };
})(typeof window === 'undefined' ? globalThis : window);
