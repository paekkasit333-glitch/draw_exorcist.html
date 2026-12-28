/* จำลองเทรด: ล็อกแพทเทิร์น 1H ที่โอกาสเบรกถึง 90% แล้วรอจนเบรก
   1H เบรกแพทเทิร์นตามทิศโครงสร้าง 4H เข้าที่ราคาเปิดแท่งถัดไป SL ตามจุดเสียรูป ถือทีละไม้
   คิดจากแท่งที่ปิดแล้วเท่านั้น เปิดเว็บเมื่อไรก็ไล่ต่อจากแท่งที่ค้างไว้ได้ ผลจึงไม่ขึ้นกับว่าเปิดหน้าเว็บอยู่หรือไม่ */
(function (root) {
  'use strict';
  const HOUR = 36e5, H4 = 4 * HOUR, WIN = 400, WARM = 72, MINRISK = 0.0005, COST = 0.00012;
  const START = Date.UTC(2026, 11, 28, 12);                      // เริ่มนับไม้ที่เปิดตั้งแต่แท่งนี้
  const VER = 4;                                                 // เพิ่มเลขเมื่อกติกาหาแพทเทิร์นหรือจำลองเปลี่ยน เว็บจะคิดผลใหม่ทั้งหมดตั้งแต่ START
  // tp = กี่เท่าของ SL, flip = แพทเทิร์น 1H เบรกฝั่งตรงข้ามแล้วทำอย่างไร: win ออกเฉพาะตอนมีกำไร, all ออกทุกกรณี
  const WAYS = { cut: { tp: 3, flip: 'win' }, run: { flip: 'all' }, fix: { tp: 3 } };
  const PICK = 0.9, HOLD = 72;                                   // ล็อกรูปเมื่อโอกาสเบรกถึงเท่านี้ เลิกล็อกถ้าไม่เห็นรูปอีกเกินกี่แท่ง
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่ล็อกไว้และเพิ่งเบรกบนแท่ง i (เห็นเฉพาะแท่งถึง i) แต่ละครั้งที่เบรกนับครั้งเดียว L = แนวที่ผู้ใช้ตั้งไว้ตอนนั้น
  // pick = รูปที่ล็อกอยู่ (แก้ในตัว) ต้องล็อกก่อนแท่งที่เบรกเปิด รูปที่พุ่งเบรกโดยไม่เคยถึง 90% ไม่นับ
  function news(H, i, used, L, pick, tr4) {
    const W = H.slice(Math.max(0, i + 1 - WIN), i + 1), out = [], b = H[i], T = b.t + HOUR, found = G().detect(W);
    for (const o of found) {
      if (o.status !== 'confirmed') continue; const key = o.id + o.dir + W[o.breakIdx].t;
      if (used.includes(key)) continue; used.push(key);
      const j = pick.findIndex(q => q.id === o.id && q.dir === o.dir && q.t <= W[o.breakIdx].t && Math.abs(q.level - o.level) <= o.atr);
      if (j >= 0) { pick.splice(j, 1); out.push({ id: o.id, dir: o.dir, stop: o.stop, target: o.target, level: o.level, line: L ? G().nextLine(L, o.dir, o.level) : null, n: 0 }); }
    }
    used.splice(0, used.length - 300);
    for (let j = pick.length - 1; j >= 0; j--) if (pick[j].dir * (b.c - pick[j].stop) < 0 || T - pick[j].seen > HOLD * HOUR) pick.splice(j, 1);      // เสียรูปหรือรูปหายไปนาน
    const tr = [G().structure(W).trend, tr4];
    for (const o of [...found.filter(o => o.status === 'forming'), ...G().partial(W, found.map(o => o.id))]) {
      const c = G().chance(o, b.c, tr); if (!c) continue;
      const x = { p: c.p, level: c.level, stop: c.dir === o.dir ? (o.both ? o.alt : o.stop) : o.level, line: L ? G().nextLine(L, c.dir, c.level) : null, seen: T }, q = pick.find(q => q.id === o.id && q.dir === c.dir);
      if (c.p >= PICK) { if (!q || Math.abs(q.level - c.level) > o.atr) { if (q) pick.splice(pick.indexOf(q), 1); pick.push({ id: o.id, dir: c.dir, t: T, top: c.p, ...x }); } else Object.assign(q, x, { top: Math.max(q.top, c.p) }); }
      else if (q && Math.abs(q.level - c.level) <= o.atr) Object.assign(q, x);
    }
    return out;
  }
  // กันเบรกหลอก: เบรกแล้วต้องมีแท่งปิดผ่านแนวที่ใกล้จุดเบรกที่สุดด้วย ระหว่างรอถ้าเสียรูป ถึงเป้าไปก่อน หรือเกิน HOLDON แท่ง ตัดทิ้ง
  function sift(wait, b) {
    const sig = [], left = [];
    for (const o of wait) {
      const d = o.dir; if (d * (b.c - o.stop) < 0 || o.n > G().HOLDON) continue;
      if (o.line == null || d * (b.c - o.line) > 0) sig.push(o); else if (d * ((d > 0 ? b.h : b.l) - o.target) < 0) left.push({ ...o, n: o.n + 1 });
    }
    return { sig, wait: left };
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
  // lines(t) = แนวที่ใช้อยู่ ณ เวลา t
  function init(H, F, lines = () => null, from = START) {
    let i = H.length - 1; while (i >= 0 && H[i].t >= from) i--;
    if (i < WIN + WARM || F.filter(c => c.t + H4 <= from).length < WIN) return null;
    const used = [], pick = []; let q = { sig: [], wait: [] }; for (let j = i - WARM; j <= i; j++) q = sift([...q.wait, ...news(H, j, used, lines(H[j].t + HOUR), pick, trend(F, H[j].t + HOUR))], H[j]);
    return { last: H[i].t, used, pick, ...q, tr: trend(F, H[i].t + HOUR), v: Object.fromEntries(Object.keys(WAYS).map(k => [k, { open: null, log: [] }])) };
  }
  // เดินต่อหนึ่งแท่งที่ปิดแล้ว H[i]
  function next(st, H, F, i, lines = () => null) {
    const used = [...st.used], pick = st.pick.map(q => ({ ...q })), v = all(st, H[i]), tr = trend(F, H[i].t + HOUR);
    const q = sift([...st.wait, ...news(H, i, used, lines(H[i].t + HOUR), pick, tr)], H[i]);
    return { last: H[i].t, v, ...q, used, pick, tr };
  }
  function stats(L) {
    let win = 0, r = 0, pt = 0, run = 0, streak = 0;
    for (const t of L) { r += t.r; pt += t.r * t.risk * 100; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); }
    return { n: L.length, win, lose: L.length - win, r, pt, streak };
  }
  root.GoldSim = { START, VER, WIN, WARM, WAYS, COST, PICK, init, next, live: all, step, stats };
})(typeof window === 'undefined' ? globalThis : window);
