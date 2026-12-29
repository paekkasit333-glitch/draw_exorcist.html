/* จำลองเทรด: 1H เบรกแพทเทิร์นตามทิศโครงสร้าง 4H เข้าที่ราคาเปิดแท่งถัดไป SL ตามจุดเสียรูป ถือทีละไม้ (วิธี multi ถือได้หลายไม้ฝั่งเดียวกัน)
   คิดจากแท่งที่ปิดแล้วเท่านั้น เปิดเว็บเมื่อไรก็ไล่ต่อจากแท่งที่ค้างไว้ได้ ผลจึงไม่ขึ้นกับว่าเปิดหน้าเว็บอยู่หรือไม่ */
(function (root) {
  'use strict';
  const HOUR = 36e5, H4 = 4 * HOUR, WIN = 400, WARM = 72, MINRISK = 0.0005, COST = 0.00012;
  const START = Date.UTC(2026, 11, 28, 12);                      // เริ่มนับไม้ที่เปิดตั้งแต่แท่งนี้
  const VER = 10;                                                // เพิ่มเลขเมื่อกติกาหาแพทเทิร์นหรือจำลองเปลี่ยน เว็บจะคิดผลใหม่ทั้งหมดตั้งแต่ START
  // tp = กี่เท่าของ SL, flip = แพทเทิร์น 1H เบรกฝั่งตรงข้ามแล้วทำอย่างไร: win ออกเฉพาะตอนมีกำไร, all ออกทุกกรณี
  const WAYS = { cut: { tp: 3, flip: 'win' }, run: { flip: 'all' }, fix: { tp: 3 }, multi: { tp: 3, flip: 'win', max: 3, early: true, near: 0.5 } };
  WAYS.add = { ...WAYS.multi, re: true };                        // re = เหมือน multi แล้วเพิ่มอีก 1 ไม้ตอนรีเทสแนว ปิดพร้อมไม้ที่ตาม      // max = ถือพร้อมกันได้กี่ไม้ (open เป็นรายการ), early = ใช้รูปที่เบรกก่อนครบด้วย, near = ยอมให้เข้าถ้าเลยแนวที่ปิดผ่านไม่เกินกี่ ATR แม้ไกลจากเส้นรูป
  const FAR = 1;                                                 // ไม่ไล่ราคา: ราคาเข้าเลยเส้นรูปเกินกี่ ATR ให้ข้ามไม้นั้น (ใช้กับการเข้าเท่านั้น ไม่เกี่ยวกับการออก)
  const GAP = 0.5;                                               // ไม้เพิ่มต้องห่าง SL อย่างน้อยกี่ ATR
  const G = () => root.GoldEngine;

  // แพทเทิร์นที่เพิ่งเบรกบนแท่ง i (เห็นเฉพาะแท่งถึง i) แต่ละครั้งที่เบรกนับครั้งเดียว L = แนวที่ผู้ใช้ตั้งไว้ตอนนั้น
  function news(H, i, used, L) {
    const W = H.slice(Math.max(0, i + 1 - WIN), i + 1), out = [];
    const found = G().detect(W);
    for (const o of [...found, ...G().early(W, found.map(o => o.id))]) {
      if (o.status !== 'confirmed') continue; const key = o.id + o.dir + W[o.breakIdx].t + (o.early ? 'e' : '');
      if (!used.includes(key)) { used.push(key); out.push({ id: o.id, dir: o.dir, early: !!o.early, stop: o.stop, target: o.target, level: o.level, atr: o.atr, line: L ? G().nextLine(L, o.dir, o.level) : null, n: 0 }); }
    }
    used.splice(0, used.length - 300); return out;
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
  // เส้น MACD 12/26 ของ 1H ตอนแท่ง i ปิด: 1 เหนือศูนย์ -1 ต่ำกว่าศูนย์ เข้าไม้เฉพาะที่อยู่ฝั่งเดียวกัน
  function macd(H, i) {
    let j = Math.max(0, i + 1 - WIN), a = H[j].c, b = a; for (; j <= i; j++) { a += (H[j].c - a) * 2 / 13; b += (H[j].c - b) * 2 / 27; }
    return Math.sign(a - b);
  }
  const trend = (F, T) => { let n = F.length; while (n && F[n - 1].t + H4 > T) n--; return n < 40 ? 0 : G().structure(F.slice(Math.max(0, n - WIN), n)).trend; };

  // ราคาไกลสุดที่ยังเข้าได้ (ไม่ไล่ราคา)
  const limit = (w, o) => { const a = o.level + o.dir * FAR * o.atr; return w.near && o.line != null ? o.dir * Math.max(o.dir * a, o.dir * (o.line + o.dir * w.near * o.atr)) : a; };
  const held = s => Array.isArray(s.open) ? s.open : s.open ? [s.open] : [], fits = (o, tr, b, w) => o.dir === tr && o.dir * (b.o - o.stop) >= b.o * MINRISK && !(o.dir * (b.o - limit(w, o)) > 0) && !(o.dir * o.mac <= 0);
  // เดินหนึ่งแท่งของวิธีเดียว ไม่แก้ s เดิม: กลับฝั่งออกที่ราคาเปิด แล้วเช็ก SL ก่อน TP
  function step(w, s, sig, tr, b, lim = []) {
    if (w.re) return follow(w, s, sig, tr, b, lim);
    const full = sig.filter(o => !o.early); if (!w.max) return one(w, s, full, tr, b);
    // หลายไม้: ออกเพราะรูปกลับฝั่งก่อน แล้วเติมไม้ใหม่ฝั่งเดียวกับที่ถือ รูปซ้ำกันไม่เปิดเพิ่ม
    let log = s.log; const open = [], put = r => { log = [...log, ...r.log]; if (r.open) open.push(r.open); }, mine = [...s.open];
    const back = p => w.flip && full.some(o => o.dir === -p.dir) && (w.flip === 'all' || p.dir * (b.o - p.entry) > COST * p.entry);
    const stay = mine.filter(p => !back(p)); for (const p of mine) if (back(p)) put(one(w, { open: p, log: [] }, full, tr, b));
    const add = []; for (const o of w.early ? sig : full) { const all = [...stay, ...add]; if (all.length < w.max && fits(o, tr, b, w) && !all.some(p => p.dir !== o.dir || (p.id === o.id && !!p.early === !!o.early))) add.push(o); }
    for (const p of stay) put(one(w, { open: p, log: [] }, [], tr, b)); for (const o of add) put(one(w, { open: null, log: [] }, [o], tr, b));
    return { open, log };
  }
  // เพิ่มไม้รีเทส: ไม้หลักเดินตาม multi ทุกอย่าง ไม้เพิ่ม (re) ใช้ SL TP เดียวกับไม้ที่ตาม และปิดแท่งเดียวกันที่ราคาเดียวกัน
  const tag = p => p.t + p.id + (p.early ? 'e' : ''), hit = (o, b) => o.dir * ((o.dir > 0 ? b.l : b.h) - o.line) <= 0;
  function follow(w, s, sig, tr, b, lim) {
    const old = s.open.filter(p => p.re), m = step({ ...w, re: false }, { open: s.open.filter(p => !p.re), log: [] }, sig, tr, b), log = [...m.log], open = [];
    const shut = (p, q) => log.push({ ...p, end: b.t, x: q.x, why: q.why, r: (p.dir * (q.x - p.entry) - COST * p.entry) / p.risk });
    for (const p of old) { const q = m.log.find(q => tag(q) === p.to); if (q) shut(p, q); else open.push(p); }
    for (const o of [...lim].sort((x, y) => x.dir * (y.line - x.line))) {      // ราคาถึงเส้นที่ใกล้กว่าก่อน
      if (old.length || open.length || !hit(o, b)) continue;     // มีไม้เพิ่มอยู่ตอนเปิดแท่ง limit อื่นที่แตะในแท่งนี้ไม่เปิดซ้ำ
      const d = o.dir, e = d * (b.o - o.line) < 0 ? b.o : o.line;
      // ไม้หลักที่ปิดด้วย TP หรือกลับฝั่งในแท่งนี้ ไม่รู้ว่า limit ติดทันไหม จึงไม่นับ แต่ถ้าโดน SL ราคาต้องผ่าน limit ก่อนเสมอ
      const to = [...m.open, ...m.log.filter(q => q.why === 'stop')].filter(q => q.dir === d && d * (e - q.stop) >= GAP * o.atr && d * (q.target - e) > 0).sort((x, y) => y.t - x.t)[0]; if (!to) continue;
      const p = { id: to.id, dir: d, t: b.t, entry: e, stop: to.stop, risk: d * (e - to.stop), target: to.target, ...(to.early && { early: true }), re: true, line: o.line, to: tag(to) };
      if (to.why) { shut(p, to); break; } open.push(p);
    }
    return { open: [...m.open, ...open], log: [...s.log, ...log] };
  }
  // limit รอรีเทส: แท่ง i ปิดผ่านแนวหลักหรือแนวรองตามทิศ 4H และ MACD ตั้งไว้ที่แนวนั้น HOLDON แท่ง ราคาแตะแล้วถือว่าใช้ไป
  function limits(old, H, i, tr, mac, L, open) {
    let s = 0, m = 0; for (let j = i; j > 0 && m < 50; j--, m++) s += Math.max(H[j].h, H[j - 1].c) - Math.min(H[j].l, H[j - 1].c);
    const b = H[i], atr = s / m, out = old.filter(o => !hit(o, b) && o.n < G().HOLDON && o.dir === tr && o.dir === mac).map(o => ({ ...o, atr, n: o.n + 1 })), d = tr;
    if (!L || !d || d !== mac || !i) return out;
    const u = L.step / G().SUB, k = d > 0 ? Math.floor((b.c - L.base) / u - 1e-9) : Math.ceil((b.c - L.base) / u + 1e-9), line = L.base + k * u, eq = o => Math.abs(o.line - line) < 1e-6;
    if (d * (H[i - 1].c - line) > 0 || d * (b.c - line) <= 0 || out.some(eq) || open.some(p => p.re && eq(p))) return out;
    return [...out, { dir: d, line, atr, n: 1 }];
  }
  function one(w, s, sig, tr, b) {
    let p = s.open, isNew = false;
    if (!p) {
      const c = sig.find(o => fits(o, tr, b, w)); if (!c) return s;
      const risk = c.dir * (b.o - c.stop); isNew = true;
      p = { id: c.id, dir: c.dir, t: b.t, entry: b.o, stop: c.stop, risk, target: w.tp ? b.o + c.dir * w.tp * risk : null, ...(c.early && { early: true }) };
    }
    const d = p.dir, shut = (x, why) => ({ open: null, log: [...s.log, { ...p, end: b.t, x, why, r: (d * (x - p.entry) - COST * p.entry) / p.risk }] });
    if (!isNew && w.flip && sig.some(o => o.dir === -d) && (w.flip === 'all' || d * (b.o - p.entry) > COST * p.entry)) return shut(b.o, 'flip');
    if (d * ((d > 0 ? b.l : b.h) - p.stop) <= 0) return shut(!isNew && d * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop');
    if (p.target != null && d * ((d > 0 ? b.h : b.l) - p.target) >= 0) return shut(p.target, 'target');
    return { open: p, log: s.log };
  }
  const all = (st, b) => Object.fromEntries(Object.keys(WAYS).map(k => [k, step(WAYS[k], st.v[k], st.sig, st.tr, b, st.lim)]));

  // สถานะว่างก่อนแท่งแรกที่เปิดตั้งแต่ from คืน null ถ้าข้อมูลย้อนหลังไม่พอ
  // lines(t) = แนวที่ใช้อยู่ ณ เวลา t
  function init(H, F, lines = () => null, from = START) {
    let i = H.length - 1; while (i >= 0 && H[i].t >= from) i--;
    if (i < WIN + WARM || F.filter(c => c.t + H4 <= from).length < WIN) return null;
    const used = []; let q = { sig: [], wait: [] }; for (let j = i - WARM; j <= i; j++) q = sift([...q.wait, ...news(H, j, used, lines(H[j].t + HOUR))], H[j]);
    const mac = macd(H, i); q.sig = q.sig.map(o => ({ ...o, mac }));
    return { last: H[i].t, used, ...q, mac, lim: [], tr: trend(F, H[i].t + HOUR), v: Object.fromEntries(Object.keys(WAYS).map(k => [k, { open: WAYS[k].max ? [] : null, log: [] }])) };
  }
  // เดินต่อหนึ่งแท่งที่ปิดแล้ว H[i]
  function next(st, H, F, i, lines = () => null) {
    const used = [...st.used], v = all(st, H[i]);
    const q = sift([...st.wait, ...news(H, i, used, lines(H[i].t + HOUR))], H[i]), mac = macd(H, i); q.sig = q.sig.map(o => ({ ...o, mac }));
    const tr = trend(F, H[i].t + HOUR); return { last: H[i].t, v, ...q, mac, used, tr, lim: limits(st.lim, H, i, tr, mac, lines(H[i].t + HOUR), v.add.open) };
  }
  function stats(L) {
    let win = 0, r = 0, pt = 0, run = 0, streak = 0;
    for (const t of L) { r += t.r; pt += t.r * t.risk * 100; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); }
    return { n: L.length, win, lose: L.length - win, r, pt, streak };
  }
  root.GoldSim = { START, VER, WIN, WARM, WAYS, COST, FAR, limit, init, next, live: all, held, step, stats };
})(typeof window === 'undefined' ? globalThis : window);
