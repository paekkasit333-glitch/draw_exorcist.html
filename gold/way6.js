/* จำลองสูตร 6 ถือยาว: SuperTrend ของ W และ D สีเดียวกันบอกทิศ เข้าเมื่อ SuperTrend 4H สีตรงกัน ที่ราคาเปิดแท่ง 4H ถัดไป
   SL ที่เส้น SuperTrend 4H แต่ไม่เกิน 3% ของราคาเข้า เพิ่มได้ 1 ไม้เมื่อเริ่มคลื่น 3 (คลื่น 2 ย่อ 38-79% แล้วกลับตัว 5%) SL ที่ปลายคลื่น 2
   ปิดทุกไม้ที่ราคาเปิดแท่งถัดไปเมื่อแท่ง 4H ปิดแล้ว 4H เปลี่ยนสี หรือจบคลื่น 5 (เลยยอดคลื่น 3 แล้วย่อ 23.6%) หรือย่อเกิน Fibo 50% ของขา
   ปิดด้วยคลื่นหรือ Fibo แล้วรอ 4H เปลี่ยนสีก่อนจึงเข้าใหม่ โดน SL แล้วสียังตรงเข้าใหม่ได้เลย
   คิดใหม่จากแท่งที่เก็บไว้ทุกครั้ง แท่งเก่าไม่เปลี่ยน ผลเก่าจึงไม่เปลี่ยน */
(function (root) {
  'use strict';
  const H4 = 144e5, DAY = 864e5, VER = 1, COST = 0.5, CAP = .03, FIB = .5, TOP = .236, SWING = .03, BIG = .05, MIN = .002, PULL = [.382, .786], WARM = 300;
  // ขาของราคา: กลับตัวเกิน th จึงนับเป็นจุดกลับ pv = จุดกลับที่ยืนยันแล้ว k: 1 ยอด -1 ก้น ext = ปลายขาปัจจุบัน
  const zig = th => ({ th, dir: 1, ext: null, t: 0, pv: [], turned: false });
  function zigStep(z, b) {
    if (z.ext == null) return { ...z, ext: b.h, t: b.t, pv: [{ k: -1, v: b.l, t: b.t }] };
    const far = z.dir > 0 ? b.h : b.l, back = z.dir > 0 ? b.l : b.h, more = z.dir * (far - z.ext) > 0, ext = more ? far : z.ext, t = more ? b.t : z.t;
    if (z.dir * (ext * (1 - z.dir * z.th) - back) >= 0) return { ...z, dir: -z.dir, ext: back, t: b.t, pv: [...z.pv, { k: z.dir, v: ext, t }], turned: true };
    return { ...z, ext, t, turned: false };
  }
  // ขาล่าสุดในทิศ k: [จุดเริ่ม, ปลาย]
  const leg = (z, k) => z.dir === k ? [z.pv.at(-1).v, z.ext] : z.pv.length < 2 ? null : [z.pv.at(-2).v, z.pv.at(-1).v];
  // ปลายคลื่น 2 ถ้าคลื่น 2 ย่อในช่วงที่ใช้ได้
  const wave2 = (z, k) => { const p = z.pv.slice(-3).map(x => x.v); if (z.dir !== k || p.length < 3) return null; const r = (p[1] - p[2]) / (p[1] - p[0]); return k * (p[1] - p[0]) > 0 && r >= PULL[0] && r <= PULL[1] ? p[2] : null; };
  // อยู่ในคลื่น 5: ก้นคลื่น 2 และ 4 ยกขึ้น ยอดคลื่น 3 สูงกว่าคลื่น 1 (Sell กลับด้าน)
  const wave5 = (z, k) => { const p = z.pv.slice(-5).map(x => x.v); return z.dir === k && p.length === 5 && k * (p[2] - p[0]) > 0 && k * (p[3] - p[1]) > 0 && k * (p[4] - p[2]) > 0 ? { top: p[3], low: p[4] } : null; };
  // สีของกรอบใหญ่ตามเวลาที่แท่งนั้นปิด
  const colours = (C, ms) => root.GoldEngine.superTrend(C).map((s, i) => s && { at: C[i].at ?? C[i].t + ms, dir: s.dir, v: s.v }).filter(Boolean);
  // F = แท่ง 4H ที่ปิดแล้ว D W = แท่งวันและสัปดาห์ที่ปิดแล้ว form = แท่ง 4H ที่กำลังวิ่ง ไม้ที่ค้างก่อน start ไม่นับ
  function run(F, D, W, start = 0, form = null) {
    const S = root.GoldEngine.superTrend(F), big = [colours(D, DAY), colours(W, 7 * DAY)], at = [-1, -1], log = []; let z = zig(SWING), Z = zig(BIG), open = [], pend = null, block = 0, dirs = [null, null];
    const end = (p, t, x, why) => { if (p.t >= start) log.push({ ...p, end: t, x, why, r: (p.dir * (x - p.entry) - COST) / p.risk }); };
    const enter = (b, line) => {                                   // ทำตามที่ตัดสินใจไว้ตอนแท่งก่อนปิด แล้วเช็ก SL ในแท่งนี้
      if (pend?.close) { for (const p of open) end(p, b.t, b.o, pend.close); open = []; }
      if (b.t >= start && open.some(p => p.t < start)) open = [];
      if (pend?.dir) { const k = pend.dir, cap = b.o * (1 - k * CAP), v = pend.sl ?? line, stop = k > 0 ? Math.max(v, cap) : Math.min(v, cap), risk = k * (b.o - stop); if (risk > b.o * MIN) open = [...open, { id: 'w6', tf: '4h', dir: k, t: b.t, entry: b.o, stop, risk, target: null, wave: pend.sl != null }]; }
      pend = null;
      open = open.filter(p => { if (p.dir * ((p.dir > 0 ? b.l : b.h) - p.stop) > 0) return true; end(p, b.t, p.t < b.t && p.dir * (b.o - p.stop) < 0 ? b.o : p.stop, 'stop'); return false; });
    };
    F.forEach((b, i) => {
      enter(b, S[i - 1]?.v); z = zigStep(z, b); Z = zigStep(Z, b);
      big.forEach((L, q) => { while (at[q] + 1 < L.length && L[at[q] + 1].at <= b.t + H4) at[q]++; dirs[q] = L[at[q]] || null; });
      const s = S[i]; if (!s) return;
      if (block && s.dir !== block) block = 0;
      const d = dirs[0] && dirs[0].dir === dirs[1]?.dir ? dirs[0].dir : 0; pend = {};
      if (open.length) {
        const k = open[0].dir, e = open[0].entry, l = leg(z, k), w = wave5(z, k), q = Z.turned ? wave2(Z, k) : null;
        if (s.dir !== k) pend.close = 'turn';
        else if (w && k * (z.ext - w.top) > 0 && k * (z.ext - b.c) > TOP * k * (z.ext - w.low) && k * (b.c - e) > 0) { pend.close = 'wave'; block = k; }
        else if (l && k * (l[1] - b.c) > FIB * k * (l[1] - l[0]) && k * (l[1] - e) > 0) { pend.close = 'fib'; block = k; }
        else if (open.length < 2 && q != null) { pend.dir = k; pend.sl = q; }
      } else if (d && s.dir === d && block !== d) pend.dir = d;
    });
    const line = S.at(-1); if (form) enter(form, line?.v);
    if (F.length && F.at(-1).t + H4 < start && !form) open = [];
    return { ver: VER, last: F.at(-1)?.t ?? 0, open, log, block, d: dirs[0], w: dirs[1], h: line, z, Z };
  }
  // จุดที่ต้องดูตอนนี้ของไม้ทิศ k: ปิดเมื่อแท่ง 4H ปิดเลยราคานี้ และจุดเพิ่มไม้ (null = ยังไม่มี)
  function levels(r, k = r.open[0]?.dir) {
    if (!k) return null; const l = leg(r.z, k), w = wave5(r.z, k), five = !!w && k * (r.z.ext - w.top) > 0, e = r.open[0]?.entry, p = r.Z.pv.slice(-2).map(x => x.v);
    const out = { fib: l && (e == null || k * (l[1] - e) > 0) ? l[1] - FIB * (l[1] - l[0]) : null, wave: five ? r.z.ext - TOP * (r.z.ext - w.low) : null, turn: r.h?.v ?? null, add: null, leg: l };
    if (r.open.length === 1 && r.Z.dir === -k && p.length === 2) { const q = (p[1] - r.Z.ext) / (p[1] - p[0]); if (q >= PULL[0] && q <= PULL[1]) out.add = r.Z.ext * (1 + k * BIG); }
    return out;
  }
  // นับคลื่นไว้ดู: จุดที่ 0 ถึง 4 กับปลายขาปัจจุบัน now = กำลังอยู่คลื่นไหน 0 = ยังนับไม่ได้
  function count(r, k) {
    const { z } = r, P = z.pv, tip = { v: z.ext, t: z.t }, up = z.dir === k, rise = (a, b) => k * (b.v - a.v) > 0;
    const ok5 = L => L.length === 5 && rise(L[0], L[2]) && rise(L[1], L[3]) && rise(L[2], L[4]), ok4 = L => L.length === 4 && L[0].k === -k && rise(L[0], L[2]) && rise(L[1], L[3]), ok3 = L => L.length === 3 && rise(L[0], L[2]);
    if (up) { const a = P.slice(-5), b = P.slice(-3); return ok5(a) ? { now: 5, pts: a, tip } : ok3(b) ? { now: 3, pts: b, tip } : { now: 1, pts: P.slice(-1), tip }; }
    const a = P.slice(-4), b = P.slice(-2); return ok4(a) && rise(a[2], tip) ? { now: 4, pts: a, tip } : b.length === 2 && rise(b[0], tip) ? { now: 2, pts: b, tip } : { now: 0, pts: [], tip };
  }
  root.GoldWay6 = { VER, COST, CAP, FIB, TOP, SWING, BIG, PULL, WARM, H4, zig, zigStep, leg, wave2, wave5, run, levels, count };
})(typeof window === 'undefined' ? globalThis : window);
