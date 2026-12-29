/* จำลองเทรด: แพทเทิร์นเบรกตามทิศโครงสร้าง 4H และ MACD เข้าที่ราคาเปิดแท่ง 1H ถัดไป ถือได้หลายไม้ฝั่งเดียวกัน
   ออกเมื่อโดน SL ถึง TP รูปกลับฝั่ง หรือ 4H ทำ HH/LL ใหม่ที่ยืนยันแล้ว (สองอย่างหลังเฉพาะไม้ที่มีกำไร)
   คิดจากแท่งที่ปิดแล้วเท่านั้น เปิดเว็บเมื่อไรก็ไล่ต่อจากแท่งที่ค้างไว้ได้ ผลจึงไม่ขึ้นกับว่าเปิดหน้าเว็บอยู่หรือไม่ */
(function (root) {
  'use strict';
  const HOUR = 36e5, H4 = 4 * HOUR, WIN = 400, WARM = 72, MINRISK = 0.0005, COST = 0.00012;
  const START = Date.UTC(2026, 11, 28, 12);                      // เริ่มนับไม้ที่เปิดตั้งแต่แท่งนี้
  const VER = 11;                                                // เพิ่มเลขเมื่อกติกาหาแพทเทิร์นหรือจำลองเปลี่ยน เว็บจะคิดผลใหม่ทั้งหมดตั้งแต่ START
  // tf = กรอบที่ใช้หาแพทเทิร์นและ MACD, tp = กี่เท่าของ SL, max = ถือพร้อมกันได้กี่ไม้
  const WAYS = { h4: { tf: '4h', tp: 3, max: 3 }, h1: { tf: '1h', tp: 5, max: 3 } };
  const FAR = 1;                                                 // ไม่ไล่ราคา: ราคาเข้าเลยเส้นรูปเกินกี่ ATR ของกรอบนั้นให้ข้าม
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่เพิ่งเบรกบนแท่ง i (เห็นเฉพาะแท่งถึง i) แต่ละครั้งที่เบรกนับครั้งเดียว
  function news(C, i, used) {
    const W = C.slice(Math.max(0, i + 1 - WIN), i + 1), out = [], found = G().detect(W), mac = macd(C, i);
    for (const o of [...found, ...G().early(W, found.map(o => o.id))]) {
      if (o.status !== 'confirmed') continue; const key = o.id + o.dir + W[o.breakIdx].t + (o.early ? 'e' : '');
      if (!used.includes(key)) { used.push(key); out.push({ id: o.id, dir: o.dir, early: !!o.early, stop: o.stop, level: o.level, atr: o.atr, mac }); }
    }
    used.splice(0, used.length - 300); return out;
  }
  // เส้น MACD 12/26 ตอนแท่ง i ปิด: 1 เหนือศูนย์ -1 ต่ำกว่าศูนย์ เข้าไม้เฉพาะที่อยู่ฝั่งเดียวกัน
  function macd(C, i) {
    let j = Math.max(0, i + 1 - WIN), a = C[j].c, b = a; for (; j <= i; j++) { a += (C[j].c - a) * 2 / 13; b += (C[j].c - b) * 2 / 27; }
    return Math.sign(a - b);
  }
  const closed = (F, T) => { let n = F.length; while (n && F[n - 1].t + H4 > T) n--; return n; };      // จำนวนแท่ง 4H ที่ปิดแล้ว ณ เวลา T
  const shape = (F, n) => { const s = G().structure(F.slice(Math.max(0, n - WIN), n)), z = s.swings.at(-1); return { tr: s.trend, sw: z ? z.tm + '|' + z.t : '', piv: z?.label === 'HH' ? 1 : z?.label === 'LL' ? -1 : 0 }; };

  const limit = o => o.level + o.dir * FAR * o.atr;              // ราคาไกลสุดที่ยังเข้าได้
  const fits = (o, tr, b) => o.dir === tr && o.dir === o.mac && o.dir * (b.o - o.stop) >= b.o * MINRISK && o.dir * (b.o - limit(o)) <= 0;
  // เดินหนึ่งแท่ง 1H ของวิธีเดียว ไม่แก้ s เดิม: ออกที่ราคาเปิดก่อน แล้วเปิดไม้ใหม่ แล้วเช็ก SL ก่อน TP
  // sig = รูปที่เบรกในกรอบของวิธีนี้ piv = 1 เมื่อ 4H เพิ่งยืนยัน HH ใหม่ -1 เมื่อเพิ่งยืนยัน LL ใหม่
  function step(w, s, sig, tr, b, piv = 0) {
    const log = [...s.log], open = [], shut = (p, x, why) => log.push({ ...p, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST * p.entry) / p.risk });
    const gain = p => p.dir * (b.o - p.entry) > COST * p.entry;
    for (const p of s.open) {
      if (gain(p) && sig.some(o => !o.early && o.dir === -p.dir)) shut(p, b.o, 'flip'); else if (gain(p) && piv === p.dir) shut(p, b.o, 'swing'); else open.push(p);
    }
    for (const o of sig) {
      if (open.length >= w.max || !fits(o, tr, b) || open.some(p => p.dir !== o.dir || (p.id === o.id && !!p.early === o.early))) continue;
      const risk = o.dir * (b.o - o.stop); open.push({ id: o.id, tf: w.tf, dir: o.dir, t: b.t, entry: b.o, stop: o.stop, risk, target: b.o + o.dir * w.tp * risk, ...(o.early && { early: true }) });
    }
    const left = open.filter(p => {
      const d = p.dir; if (d * ((d > 0 ? b.l : b.h) - p.stop) <= 0) return shut(p, d * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop'), false;
      if (d * ((d > 0 ? b.h : b.l) - p.target) >= 0) return shut(p, p.target, 'target'), false; return true;
    });
    return { open: left, log };
  }
  const all = (st, b) => Object.fromEntries(Object.keys(WAYS).map(k => [k, step(WAYS[k], st.v[k], st.sig[WAYS[k].tf], st.tr, b, st.piv)]));

  // สถานะว่างก่อนแท่งแรกที่เปิดตั้งแต่ from คืน null ถ้าข้อมูลย้อนหลังไม่พอ
  function init(H, F, from = START) {
    let i = H.length - 1; while (i >= 0 && H[i].t >= from) i--; if (i < WIN + WARM) return null;
    const T = H[i].t + HOUR, n = closed(F, T); if (n < WIN + WARM) return null;
    const used = { '1h': [], '4h': [] }, sig = { '1h': [], '4h': [] }; for (let j = i - WARM; j <= i; j++) sig['1h'] = news(H, j, used['1h']);
    for (let j = n - WARM; j < n; j++) { const q = news(F, j, used['4h']); sig['4h'] = F[j].t + H4 === T ? q : []; }
    const { tr, sw } = shape(F, n);
    return { last: H[i].t, last4: F[n - 1].t, used, sig, mac: { '1h': macd(H, i), '4h': macd(F, n - 1) }, tr, sw, piv: 0, v: Object.fromEntries(Object.keys(WAYS).map(k => [k, { open: [], log: [] }])) };
  }
  // เดินต่อหนึ่งแท่งที่ปิดแล้ว H[i]
  function next(st, H, F, i) {
    const used = { '1h': [...st.used['1h']], '4h': [...st.used['4h']] }, v = all(st, H[i]), n = closed(F, H[i].t + HOUR);
    let { last4, tr, sw } = st, mac4 = st.mac['4h'], piv = 0; const sig4 = [];
    for (let j = F.findIndex(c => c.t > last4); j >= 0 && j < n; j++) {
      sig4.push(...news(F, j, used['4h'])); mac4 = macd(F, j); last4 = F[j].t; const s = shape(F, j + 1); tr = s.tr; if (s.sw !== sw) { sw = s.sw; piv = s.piv || piv; }
    }
    return { last: H[i].t, last4, used, sig: { '1h': news(H, i, used['1h']), '4h': sig4 }, mac: { '1h': macd(H, i), '4h': mac4 }, tr, sw, piv, v };
  }
  function stats(L) {
    let win = 0, r = 0, pt = 0, run = 0, streak = 0;
    for (const t of L) { r += t.r; pt += t.r * t.risk * 100; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); }
    return { n: L.length, win, lose: L.length - win, r, pt, streak };
  }
  root.GoldSim = { START, VER, WIN, WARM, WAYS, COST, FAR, limit, init, next, live: all, step, stats };
})(typeof window === 'undefined' ? globalThis : window);
