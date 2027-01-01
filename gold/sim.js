/* จำลองเทรด: แพทเทิร์นเบรกตามทิศโครงสร้าง 4H และ MACD เข้าที่ราคาเปิดแท่ง 1H ถัดไป ถือได้หลายไม้ฝั่งเดียวกัน
   ออกเมื่อโดน SL ถึง TP รูปกลับฝั่ง หรือ 4H ทำ HH/LL ใหม่ที่ยืนยันแล้ว (สองอย่างหลังเฉพาะไม้ที่มีกำไร)
   วิธีที่มีไม้เติม: เมื่อราคาวิ่งถูกทางผ่านแนวรองถัดไปจะเติมไม้ ล็อตลดลงเรื่อย ๆ ใช้ SL TP และปิดพร้อมไม้หลัก
   วิธีรีเทสแนว: ไม่ใช้แพทเทิร์น แท่ง 4H ปิดข้ามแนวรองหรือแนวหลักตามโครงสร้าง 4H และสีแท่งตรงทิศ แล้วรอราคาย่อมาแตะแนวนั้น
   คิดจากแท่งที่ปิดแล้วเท่านั้น เปิดเว็บเมื่อไรก็ไล่ต่อจากแท่งที่ค้างไว้ได้ ผลจึงไม่ขึ้นกับว่าเปิดหน้าเว็บอยู่หรือไม่ */
(function (root) {
  'use strict';
  const HOUR = 36e5, H4 = 4 * HOUR, WIN = 400, WARM = 72, MINRISK = 0.0005;
  const COST = 0.5;                                              // สเปรดต่อไม้ 50 จุด (ดอลลาร์ต่อออนซ์) หักทุกไม้ตอนปิด
  const START = Date.UTC(2026, 11, 31, 17);                      // เริ่มนับไม้ที่เปิดตั้งแต่แท่งนี้
  const VER = 24;                                                // เพิ่มเลขเมื่อกติกาหาแพทเทิร์นหรือจำลองเปลี่ยน เว็บจะคิดผลใหม่ทั้งหมดตั้งแต่ START
  // tf = กรอบที่ใช้หาแพทเทิร์นและ MACD, tp = กี่เท่าของ SL (ไม่มี = ปิดที่ HH/LL อย่างเดียว), max = ถือไม้หลักพร้อมกันได้กี่ไม้
  // adds = ล็อตของไม้เติมแต่ละไม้เทียบไม้หลัก, back = รอรีเทสเส้นรูปเปิดไม้ที่สองได้กี่แท่ง 1H
  // day = เข้าเฉพาะเมื่อโครงสร้างกราฟวันไปทางเดียวกับไม้ วิธี day ใช้คู่กับ line เป็นชุดจับคู่ (PAIR)
  // ema = Buy เฉพาะเมื่อแท่ง 4H ล่าสุดปิดเหนือ EMA200 ของ 4H, Sell เฉพาะเมื่อปิดต่ำกว่า
  // jump = เบรกทันทีที่ราคาเลยเส้นรูปเกิน GoldEngine.JUMP ไม่รอปิดแท่ง เข้าไม้ที่ราคานั้น
  // bounce = ปิดไม้กำไรเมื่อทำ HH/LL ใหม่แล้วเด้งกลับกี่ ATR (วิธีอื่นรอสวิงของโครงสร้างซึ่งใช้ 2 ATR)
  // past = ปิดไม้กำไรทันทีที่ราคาเลย HH/LL ก่อนหน้าของ 4H ไปกี่ ATR ไม่รอเด้งกลับ
  // line = ไม่ใช้แพทเทิร์น ไม่จำกัดไม้ SL ที่ LL/HH ล่าสุดฝั่งตรงข้าม, wait = รอรีเทสกี่แท่ง 4H
  const WAYS = { h4: { tf: '4h', tp: 2.25, max: 3, jump: true, bounce: 1, day: true }, h1: { tf: '1h', tp: 3.75, max: 3, ema: true, past: 1 },
    line: { tf: '4h', line: true, wait: 6 }, day: { tf: '1h', tp: 5, max: 10, back: 24, day: true } }, PAIR = ['day', 'line'], DAYS = 250;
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
  // รูป 4H ที่รอเบรกหลังแท่ง j ปิด หนึ่งรายการต่อหนึ่งทิศ used = รูปที่เบรกไปแล้ว
  function ready(F, j, used) {
    const W = F.slice(Math.max(0, j + 1 - WIN), j + 1), J = G().JUMP['4h'], found = G().detect(W, J), mac = macd(F, j);
    return [...found, ...G().partial(W, found.map(o => o.id), J).slice(0, 2)].flatMap(o => G().breaks(o).map(b => ({ id: o.id, dir: b.dir, early: o.status === 'partial', stop: b.dir === o.dir ? o.stop : o.level, level: b.level, atr: o.atr, mac, key: o.id + b.dir + W[o.start].t }))).filter(o => !used.includes(o.key));
  }
  // แท่ง 1H b พาราคาไปเลยเส้นของรูปไหนบ้าง x = ราคาที่เบรก เปิดกระโดดข้ามไปแล้วใช้ราคาเปิด
  const hits = (cand, b) => cand.flatMap(o => { const v = o.level + o.dir * G().JUMP['4h']; return o.dir * ((o.dir > 0 ? b.h : b.l) - v) > 0 ? [{ ...o, x: o.dir * (b.o - v) > 0 ? b.o : v }] : []; });
  // เส้น MACD 12/26 ตอนแท่ง i ปิด: 1 เหนือศูนย์ -1 ต่ำกว่าศูนย์ เข้าไม้เฉพาะที่อยู่ฝั่งเดียวกัน
  function macd(C, i) {
    let j = Math.max(0, i + 1 - WIN), a = C[j].c, b = a; for (; j <= i; j++) { a += (C[j].c - a) * 2 / 13; b += (C[j].c - b) * 2 / 27; }
    return Math.sign(a - b);
  }
  const closed = (F, T) => { let n = F.length; while (n && F[n - 1].t + H4 > T) n--; return n; };      // จำนวนแท่ง 4H ที่ปิดแล้ว ณ เวลา T
  /* ขาที่กำลังวิ่งหลังสวิงล่าสุดของโครงสร้าง C = แท่ง 4H t = 1 ขาขึ้น -1 ขาลง e = ยอดหรือก้นของขานี้ prev = ยอดหรือก้นก่อนหน้าที่ต้องเลย
     beat = เลยแล้ว (เป็น HH/LL ใหม่) back = ราคาที่ต้องเด้งกลับไปถึง done = มีแท่งหลังจากนั้นเด้งถึงแล้ว tm = เวลาของยอดหรือก้น */
  function leg(C, s = G().structure(C)) {
    const q = s.swings.at(-1), t = q && -q.t, p = q && s.swings.findLast(x => x.t === t); if (!p) return null;
    const at = c => t > 0 ? c.h : c.l; let k = -1; for (let i = q.i + 1; i < C.length; i++) if (k < 0 || t * (at(C[i]) - at(C[k])) > 0) k = i; if (k < 0) return null;
    const e = at(C[k]), back = e - t * WAYS.h4.bounce * s.atr; return { t, e, tm: C[k].t, prev: p.p, beat: t * (e - p.p) > 0, back, done: C.slice(k + 1).some(c => t * (back - (t > 0 ? c.l : c.h)) >= 0) };
  }
  // HH/LL ใหม่ล่าสุดแบบเร็ว: เด้งครบ bounce แล้ว หรือเป็นสวิงที่โครงสร้างยืนยันแล้ว
  const quick = (C, s, z) => { const l = leg(C, s); return l?.beat && l.done ? { tm: l.tm, dir: l.t } : { tm: z?.tm ?? 0, dir: z?.label === 'HH' ? 1 : z?.label === 'LL' ? -1 : 0 }; };
  // แท่งล่าสุดของ C ปิดอยู่ฝั่งไหนของ EMA200
  const emaSide = C => { let e = C[0].c; for (const c of C) e += (c.c - e) * 2 / 201; return { v: e, dir: Math.sign(C.at(-1).c - e) }; };
  const shape = (F, n) => { const C = F.slice(Math.max(0, n - WIN), n), s = G().structure(C), z = s.swings.at(-1), at = l => s.swings.findLast(q => q.label === l)?.p ?? null, q = z && s.swings.findLast(x => x.t === -z.t); return { ema: emaSide(C), fast: quick(C, s, z), tr: s.trend, ref: { hh: at('HH'), ll: at('LL'), atr: atr(F, n - 1), leg: q ? { dir: -z.t, p: q.p, atr: s.atr } : null }, sw: z ? z.tm + '|' + z.t : '', piv: z?.label === 'HH' ? 1 : z?.label === 'LL' ? -1 : 0 }; };

  const limit = o => o.level + o.dir * FAR * o.atr;              // ราคาไกลสุดที่ยังเข้าได้
  const fits = (o, tr, b) => o.dir === tr && o.dir === o.mac && o.dir * (b.o - o.stop) >= b.o * MINRISK && o.dir * (b.o - limit(o)) <= 0;
  // แนวรองถัดไปในทิศของไม้ เว้นอย่างน้อย 15% ของช่องจากราคาเข้า ไม่เอาแนวที่เลย TP (lines = แนว 4H ที่ผู้ใช้ตั้ง)
  function rungs(w, lines, dir, entry, target) {
    if (!w.adds || !(lines?.step > 0)) return []; const g = lines.step / G().SUB, x = (entry - lines.base) / g, k = dir > 0 ? Math.ceil(x + .15) : Math.floor(x - .15);
    return w.adds.map((a, n) => ({ v: lines.base + (k + dir * n) * g, w: a, n: n + 1 })).filter(a => dir * (target - a.v) > 0);
  }
  const mine = (m, p) => p.add && p.mt === m.t && p.id === m.id && !!p.early === !!m.early;      // p เป็นไม้เติมของไม้หลัก m
  // เดินหนึ่งแท่ง 1H ของวิธีเดียว ไม่แก้ s เดิม: ออกที่ราคาเปิดก่อน แล้วเปิดไม้ใหม่ แล้วเช็ก SL ก่อน TP
  // sig = รูปที่เบรกในกรอบของวิธีนี้ piv = 1 เมื่อ 4H เพิ่งยืนยัน HH ใหม่ -1 เมื่อเพิ่งยืนยัน LL ใหม่
  // ไม้เติม: risk คือระยะ SL ของไม้หลัก r จึงเทียบกันได้และคูณสัดส่วนล็อต w แล้ว ถ้าแท่งเดียวแตะทั้งแนวเติมและ SL นับว่าเติมก่อนแล้วโดน SL
  function step(w, s, sig, tr, b, piv = 0, lines = null, ref = null) {
    const log = [...s.log], open = [], shut = (p, x, why) => log.push({ ...p, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk * (p.w ?? 1) });
    const gain = p => p.dir * (b.o - p.entry) > COST, mains = s.open.filter(p => !p.add).map(p => ({ m: p, kids: s.open.filter(q => mine(p, q)) }));
    for (const g of mains) {
      const p = g.m, why = !gain(p) ? '' : sig.some(o => !o.early && o.dir === -p.dir) ? 'flip' : piv === p.dir ? 'swing' : '';
      if (why) for (const q of [p, ...g.kids]) shut(q, b.o, why); else open.push(g);
    }
    for (const o of sig) {
      if (open.length >= w.max || !fits(o, tr, b) || open.some(({ m }) => m.dir !== o.dir || (!m.re && m.id === o.id && !!m.early === o.early))) continue;
      const risk = o.dir * (b.o - o.stop), target = b.o + o.dir * w.tp * risk, next = rungs(w, lines, o.dir, b.o, target);
      open.push({ m: { id: o.id, tf: w.tf, dir: o.dir, t: b.t, entry: b.o, stop: o.stop, risk, target, ...(o.early && { early: true }), ...(next.length && { next }), ...(w.back && { back: { v: o.level, n: w.back, min: .25 * o.atr } }) }, kids: [] });
    }
    // ไม้ที่สองของรูปเดิม: ราคากลับมาแตะเส้นรูปแล้วเข้า SL กับ TP ราคาเดียวกับไม้แรก เสี่ยง 1R ของตัวเอง ยกเลิกถ้าไม้แรกปิดก่อน
    const fresh = new Set();
    for (const g of w.back ? [...open] : []) {
      if (!g.m.back) continue; const { back, ...m } = g.m, d = m.dir; if (d * ((d > 0 ? b.l : b.h) - back.v) > 0) { g.m = back.n > 1 ? { ...m, back: { ...back, n: back.n - 1 } } : m; continue; }
      g.m = m; const entry = d * (b.o - back.v) < 0 ? b.o : back.v, risk = d * (entry - m.stop);
      if (risk < back.min || d * (m.target - entry) <= 0 || open.length >= w.max) continue; const q = { ...m, t: b.t, mt: m.t, re: true, entry, risk }; fresh.add(q); open.push({ m: q, kids: [] });
    }
    const left = [];
    for (const g of open) {
      let m = g.m, kids = g.kids; const d = m.dir, far = d > 0 ? b.h : b.l, near = d > 0 ? b.l : b.h, gap = d * (b.o - m.stop) < 0;
      const hit = gap ? [] : (m.next || []).filter(a => d * (far - a.v) >= 0);
      if (hit.length) {
        const { next, ...rest } = m, wait = next.filter(a => !hit.includes(a)); m = { ...rest, ...(wait.length && { next: wait }) };
        for (const a of hit) { const entry = d * (b.o - a.v) > 0 ? b.o : a.v; if (d * (m.target - entry) > 0) kids = [...kids, { ...rest, t: b.t, mt: m.t, entry, add: a.n, w: a.w }]; }
      }
      const L = [m, ...kids];
      if (d * (near - m.stop) <= 0) for (const p of L) shut(p, gap ? b.o : m.stop, 'stop'); else if (!fresh.has(m) && d * (far - m.target) >= 0) for (const p of L) shut(p, m.target, 'target'); else if (m.t !== b.t && d * (far - (outAt(w, m, ref) ?? NaN)) >= 0) { const v = outAt(w, m, ref); for (const p of L) shut(p, d * (b.o - v) > 0 ? b.o : v, 'past'); } else left.push(...L);
    }
    return { open: left, log };
  }
  // ราคาที่ปิดไม้กำไรทันทีของวิธีที่มี past ใช้ได้เมื่อ 4H กำลังเดินขาทางเดียวกับไม้ และราคานั้นมีกำไรหลังหักสเปรด
  const outAt = (w, p, ref) => { const q = w.past && ref?.leg; if (!q || q.dir !== p.dir) return null; const v = q.p + p.dir * w.past * q.atr; return p.dir * (v - p.entry) > COST ? v : null; };
  // วิธีเบรกทันที flip = รูปที่เบรกในแท่งก่อน ใช้ปิดไม้ฝั่งตรงข้าม แท่งที่เพิ่งเข้าถ้าแตะ SL นับว่าโดน แต่ถึง TP ยังไม่นับ
  function stepJump(w, s, cand, flip, tr, b, piv = 0) {
    const log = [...s.log], shut = (p, x, why) => log.push({ ...p, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk }), fresh = new Set();
    const open = s.open.filter(p => { const why = p.dir * (b.o - p.entry) <= COST ? '' : flip.some(o => !o.early && o.dir === -p.dir) ? 'flip' : piv === p.dir ? 'swing' : ''; if (why) shut(p, b.o, why); return !why; });
    for (const o of hits(cand, b)) {
      const risk = o.dir * (o.x - o.stop); if (open.length >= w.max || o.dir !== tr || o.dir !== o.mac || risk < o.x * MINRISK || o.dir * (o.x - limit(o)) > 0 || open.some(p => p.dir !== o.dir || p.id === o.id)) continue;
      const p = { id: o.id, tf: w.tf, dir: o.dir, t: b.t, entry: o.x, stop: o.stop, risk, target: o.x + o.dir * w.tp * risk, ...(o.early && { early: true }) }; fresh.add(p); open.push(p);
    }
    return { open: open.filter(p => {
      const d = p.dir, on = !fresh.has(p); if (d * ((d > 0 ? b.l : b.h) - p.stop) <= 0) return shut(p, on && d * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop'), false;
      if (on && d * ((d > 0 ? b.h : b.l) - p.target) >= 0) return shut(p, p.target, 'target'), false; return true;
    }), log };
  }
  // ref = ราคา HH และ LL ล่าสุดของ 4H กับ ATR
  // วิธีรีเทสแนว bar4 = แท่ง 4H ที่เพิ่งปิดก่อนแท่งนี้ (ไม่มี = null) wait = แนวที่รอรีเทส ออกเหมือนวิธีอื่น ยกเว้นไม่มีเรื่องรูปกลับฝั่ง
  function stepLine(w, s, bar4, tr, b, piv = 0, lines = null, ref = null) {
    const log = [...s.log], shut = (p, x, why) => log.push({ ...p, end: b.t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk });
    let open = s.open.filter(p => !(piv === p.dir && p.dir * (b.o - p.entry) > COST && (shut(p, b.o, 'swing'), true))), wait = s.wait || [];
    if (bar4) {
      wait = wait.map(q => ({ ...q, n: q.n + 1 })).filter(q => q.dir === tr && q.n <= w.wait && q.dir * (bar4.c - q.v) > 0);
      if (tr && tr * (bar4.c - bar4.o) > 0 && lines?.step > 0) {
        const g = lines.step / G().SUB, x = (bar4.c - lines.base) / g, k = tr > 0 ? Math.floor(x - 1e-9) : Math.ceil(x + 1e-9), v = lines.base + k * g;
        if (tr * (bar4.pc - v) <= 0 && tr * (bar4.c - v) > 0 && !wait.some(q => Math.abs(q.v - v) < 1e-6)) wait = [...wait, { v, dir: tr, n: 0, main: k % G().SUB === 0 }];
      }
    }
    const fresh = new Set();
    wait = wait.filter(q => {
      const d = q.dir; if (d * ((d > 0 ? b.l : b.h) - q.v) > 0) return true;
      const entry = d * (b.o - q.v) < 0 ? b.o : q.v, stop = (d > 0 ? ref?.ll : ref?.hh) ?? NaN, risk = d * (entry - stop);
      if (!(risk >= .3 * ref?.atr) || open.some(p => p.dir !== d)) return false;
      const p = { id: 'line', tf: w.tf, dir: d, t: b.t, v: q.v, main: q.main, entry, stop, risk, target: null }; fresh.add(p); open = [...open, p]; return false;
    });
    open = open.filter(p => {
      const d = p.dir; if (d * ((d > 0 ? b.l : b.h) - p.stop) <= 0) return shut(p, !fresh.has(p) && d * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop'), false; return true;
    });
    return { open, log, wait };
  }
  // ข้อมูลแท่ง 4H ที่ j สำหรับวิธีรีเทสแนว
  const info = (F, j) => ({ o: F[j].o, c: F[j].c, pc: F[j - 1].c });
  const atr = (F, j) => { let a = 0; for (let k = j - 13; k <= j; k++) a += Math.max(F[k].h, F[k - 1].c) - Math.min(F[k].l, F[k - 1].c); return a / 14; };
  // แท่งวันรวมจากแท่ง 4H (ตัดวันที่ 22:00 UTC) เก็บสะสมในสถานะ โครงสร้างวันคิดจากวันที่จบแล้ว ณ เวลา T
  const dayOf = t => Math.floor((t + 2 * HOUR) / 864e5);
  function grow(D, c) { const d = dayOf(c.t), l = D.at(-1); return l?.d === d ? [...D.slice(0, -1), { ...l, h: Math.max(l.h, c.h), l: Math.min(l.l, c.l), c: c.c }] : [...D, { d, t: c.t, o: c.o, h: c.h, l: c.l, c: c.c }].slice(-DAYS); }
  const dayTrend = (D, T) => { const C = D.at(-1)?.d >= dayOf(T) ? D.slice(0, -1) : D; return C.length < 20 ? 0 : G().structure(C).trend; };
  // รูปที่สวนตัวกรองของวิธีนั้น (โครงสร้างวันหรือ EMA200) ใช้เปิดไม้ไม่ได้ แต่ยังใช้ปิดไม้ฝั่งตรงข้ามได้
  const allow = (st, w, d) => (!w.day || d === st.day) && (!w.ema || d === st.ema.dir), sigs = (st, w) => st.sig[w.tf].map(o => allow(st, w, o.dir) ? o : { ...o, mac: 0 });
  const all = (st, b, lines) => Object.fromEntries(Object.keys(WAYS).map(k => [k, WAYS[k].line ? stepLine(WAYS[k], st.v[k], st.bar4, st.tr, b, st.piv, lines, st.ref) : WAYS[k].jump ? stepJump(WAYS[k], st.v[k], st.cand.filter(o => allow(st, WAYS[k], o.dir)), st.sig['4h'], st.tr, b, st.piv1) : step(WAYS[k], st.v[k], sigs(st, WAYS[k]), st.tr, b, st.piv, lines, st.ref)]));

  // สถานะว่างก่อนแท่งแรกที่เปิดตั้งแต่ from คืน null ถ้าข้อมูลย้อนหลังไม่พอ
  function init(H, F, from = START) {
    let i = H.length - 1; while (i >= 0 && H[i].t >= from) i--; if (i < WIN + WARM) return null;
    const T = H[i].t + HOUR, n = closed(F, T); if (n < WIN + WARM) return null;
    const used = { '1h': [], '4h': [] }, sig = { '1h': [], '4h': [] }; for (let j = i - WARM; j <= i; j++) sig['1h'] = news(H, j, used['1h']);
    let cand = [], q = H.findIndex(c => c.t >= F[n - WARM].t + H4);
    for (let j = n - WARM; j < n; j++) {
      cand = ready(F, j, used['4h']); const to = j + 1 < n ? F[j + 1].t + H4 : T;
      for (; q <= i && H[q].t < to; q++) { sig['4h'] = hits(cand, H[q]); used['4h'].push(...sig['4h'].map(o => o.key)); cand = cand.filter(o => !used['4h'].includes(o.key)); }
    }
    const { tr, sw, ref, fast, ema } = shape(F, n);
    let D = []; for (let j = 0; j < n; j++) D = grow(D, F[j]);
    return { cand, D, day: dayTrend(D, F[n - 1].t + H4), last: H[i].t, last4: F[n - 1].t, used, sig, mac: { '1h': macd(H, i), '4h': macd(F, n - 1) }, tr, sw, ref, ema, piv: 0, tm1: fast.tm, piv1: 0, bar4: F[n - 1].t + H4 === T ? info(F, n - 1) : null, v: Object.fromEntries(Object.keys(WAYS).map(k => [k, { open: [], log: [] }])) };
  }
  // เดินต่อหนึ่งแท่งที่ปิดแล้ว H[i] lines = แนว 4H ตอนนี้ ใช้กับไม้หลักที่เปิดใหม่
  function next(st, H, F, i, lines) {
    const used = { '1h': [...st.used['1h']], '4h': [...st.used['4h']] }, v = all(st, H[i], lines), n = closed(F, H[i].t + HOUR);
    let { last4, tr, sw, ref, D, day, tm1, ema } = st, piv1 = 0, mac4 = st.mac['4h'], piv = 0, bar4 = null; const sig4 = hits(st.cand, H[i]);
    used['4h'] = [...used['4h'], ...sig4.map(o => o.key)].slice(-300); let cand = st.cand.filter(o => !used['4h'].includes(o.key));
    for (let j = F.findIndex(c => c.t > last4); j >= 0 && j < n; j++) {
      cand = ready(F, j, used['4h']); mac4 = macd(F, j); last4 = F[j].t; bar4 = info(F, j); D = grow(D, F[j]); day = dayTrend(D, last4 + H4); const s = shape(F, j + 1); tr = s.tr; ref = s.ref; ema = s.ema; if (s.sw !== sw) { sw = s.sw; piv = s.piv || piv; } if (s.fast.tm > tm1) { tm1 = s.fast.tm; piv1 = s.fast.dir || piv1; }
    }
    return { cand, D, day, last: H[i].t, last4, used, sig: { '1h': news(H, i, used['1h']), '4h': sig4 }, mac: { '1h': macd(H, i), '4h': mac4 }, tr, sw, ref, ema, piv, tm1, piv1, bar4, v };
  }
  function stats(L) {
    let win = 0, r = 0, pt = 0, run = 0, streak = 0;
    for (const t of L) { r += t.r; pt += t.r * t.risk * 100; if (t.r > 0) { win++; run = 0; } else streak = Math.max(streak, ++run); }
    return { n: L.length, win, lose: L.length - win, r, pt, streak };
  }
  // ผลรวมของชุดจับคู่
  const pair = v => ({ open: PAIR.flatMap(k => v[k].open).sort((a, b) => a.t - b.t), log: PAIR.flatMap(k => v[k].log).sort((a, b) => a.end - b.end), wait: v.line.wait || [] });
  // แปลงเป็นเงิน: ทุก ๆ ไม้เสี่ยง pct ของเงินที่ปิดแล้ว ณ ตอนเข้า ปัดล็อตลง ต่ำกว่าล็อตเล็กสุดข้าม (1 ล็อต = size ออนซ์)
  function money({ open, log }, { cap, pct, size = 100, min = .01 }, px = null) {
    const lots = new Map(), T = [...log, ...open].sort((a, b) => a.t - b.t), E = [...log].sort((a, b) => a.end - b.end); let bal = cap, top = cap, dd = 0, skip = 0, j = 0;
    const pay = t => { bal += (lots.get(t) || 0) * size * t.r * t.risk; top = Math.max(top, bal); dd = Math.max(dd, (top - bal) / top); }, paid = new Set();
    const till = x => { while (j < E.length && E[j].end <= x) { const t = E[j]; if (!lots.has(t)) break; if (!paid.has(t)) { paid.add(t); pay(t); } j++; } };
    for (const t of T) {
      till(t.t); const n = Math.floor(Math.max(0, bal) * pct / (t.risk * size) / min + 1e-9), q = +(n * min).toFixed(2); lots.set(t, q); if (!n) skip++;
      if (t.end === t.t) { paid.add(t); pay(t); }
    }
    till(Infinity); let float = 0, risk = 0; for (const p of open) { const q = lots.get(p) * size; risk += q * p.risk; if (px !== null) float += q * (p.dir * (px - p.entry) - COST); }
    return { bal, float, risk, dd, skip, lots };
  }
  root.GoldSim = { leg, outAt, allow, PAIR, pair, money, START, VER, WIN, WARM, WAYS, COST, FAR, limit, rungs, init, next, live: all, step, stepJump, stepLine, stats };
})(typeof window === 'undefined' ? globalThis : window);
