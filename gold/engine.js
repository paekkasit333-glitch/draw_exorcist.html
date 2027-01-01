/* ตัวตรวจจับแพทเทิร์นกราฟ — ใช้ได้ทั้งในเบราว์เซอร์และ Node (สำหรับทดสอบ)
   รับแท่งเทียนที่ปิดแล้ว [{t,o,h,l,c}] คืนรายการแพทเทิร์นที่ยังมีผลอยู่ ณ แท่งล่าสุด */
(function (root) {
  'use strict';
  const SCALES = [1.5, 2.5, 4, 6];           // ความใหญ่ของสวิง (เท่าของ ATR)
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const line = (a, b) => { const m = (b.p - a.p) / (b.i - a.i || 1); return i => a.p + m * (i - a.i); };

  function avgRange(C) {
    const s = Math.max(1, C.length - 120); let sum = 0;
    for (let i = s; i < C.length; i++)
      sum += Math.max(C[i].h - C[i].l, Math.abs(C[i].h - C[i - 1].c), Math.abs(C[i].l - C[i - 1].c));
    return sum / (C.length - s);
  }

  // จุดสวิงสลับสูง/ต่ำ นับเฉพาะจุดที่ราคากลับตัวเกิน th แล้ว
  // tail = เติมจุดปลายที่ราคายังไม่กลับตัวครบ ใช้หารูปที่ยังไม่สมบูรณ์
  function zigzag(C, th, tail) {
    const P = []; let dir = 0, hi = 0, lo = 0;
    for (let i = 1; i < C.length; i++) {
      if (dir >= 0 && C[i].h > C[hi].h) hi = i;
      if (dir <= 0 && C[i].l < C[lo].l) lo = i;
      if (dir >= 0 && hi < i && C[hi].h - C[i].l >= th) {
        P.push({ i: hi, p: C[hi].h, t: 1 }); dir = -1; lo = i;
      } else if (dir <= 0 && lo < i && C[i].h - C[lo].l >= th) {
        P.push({ i: lo, p: C[lo].l, t: -1 }); dir = 1; hi = i;
      }
    }
    if (tail && P.length) P.push(dir > 0 ? { i: hi, p: C[hi].h, t: 1, open: true } : { i: lo, p: C[lo].l, t: -1, open: true });
    return P;
  }

  // หลังจุดสุดท้ายของแพทเทิร์น: ยังก่อตัว / เบรกแล้ว / ถึงเป้าแล้ว / เสียรูป (null)
  function follow(x, o) {
    const { C, A } = x, n = C.length;
    for (let i = o.from + 1; i < n; i++) {
      if (x.jump ? o.dir * ((o.dir > 0 ? C[i].h : C[i].l) - o.level(i)) > x.jump : o.dir * (C[i].c - o.level(i)) > 0.15 * A) {
        const lv = o.level(i), stop = safeStop(o, lv, o.stop(i), A), target = lv + o.dir * o.height;
        let status = 'confirmed'; if (x.jump && o.dir * (C[i].c - stop) < 0) return null;
        for (let j = i + 1; j < n; j++) {
          if (o.dir * (C[j].c - stop) < 0) return null;
          if (o.dir * ((o.dir > 0 ? C[j].h : C[j].l) - target) >= 0) { status = 'done'; break; }
        }
        if (n - 1 - i > Math.max(8, o.width * 0.5)) return null;     // เบรกไปนานแล้ว
        return { status, breakIdx: i, level: lv, stop, target };
      }
      if (o.dir * (C[i].c - o.invalid(i)) < 0) return null;
    }
    if (n - 1 - o.from > Math.max(8, o.width * 0.6)) return null;    // ค้างนานเกินไป
    const lv = o.level(n - 1);
    return { status: 'forming', breakIdx: null, level: lv, stop: safeStop(o, lv, o.stop(n - 1), A), target: lv + o.dir * o.height };
  }
  // จุดหยุดขาดทุนต้องอยู่ฝั่งตรงข้ามกับทิศที่เบรกเสมอ
  const safeStop = (o, lv, stop, A) => o.dir * (lv - stop) < 0.5 * A ? lv - o.dir * 0.5 * A : stop;

  /* ---- ยอดคู่ / ยอดสาม / หัวไหล่ (ด้านก้นใช้โค้ดเดียวกันกับกราฟกลับหัว) ---- */
  function tops(x, out) {
    const { P, A } = x;
    for (let e = P.length - 1; e >= Math.max(3, P.length - 5); e--) {
      if (P[e].t !== 1) continue;
      { // สองยอด
        const [L0, H1, L1, H2] = P.slice(e - 3, e + 1);
        const top = (H1.p + H2.p) / 2, h = top - L1.p, w = H2.i - H1.i, d = Math.abs(H1.p - H2.p) / h;
        if (h >= 2.5 * A && w >= 6 && d <= 0.2 && L0.p < L1.p - 0.25 * h) {
          const peak = Math.max(H1.p, H2.p);
          add(x, out, 'dt', { pts: [L0, H1, L1, H2], h, level: () => L1.p, invalid: () => peak + 0.2 * A, stop: () => H2.p + 0.25 * A,
            sup: [L1, { i: H2.i, p: L1.p }], res: [{ i: H1.i, p: top }, { i: H2.i, p: top }], q: 1 - d / 0.2 });
        }
      }
      if (e < 5) continue;
      const [L0, H1, L1, H2, L2, H3] = P.slice(e - 5, e + 1), nk = line(L1, L2);
      const h = H2.p - nk(H2.i), w = H3.i - H1.i;
      const sym = (H3.i - H2.i) / (H2.i - H1.i);
      if (h < 2.5 * A || w < 10 || sym < 0.33 || sym > 3 || L0.p > Math.min(L1.p, L2.p) - 0.1 * h) continue;
      const tilt = Math.abs(L1.p - L2.p) / h, hs = [H1.p, H2.p, H3.p], spread = (Math.max(...hs) - Math.min(...hs)) / h;
      if (spread <= 0.2 && tilt <= 0.3) {
        const base = Math.min(L1.p, L2.p), top = (hs[0] + hs[1] + hs[2]) / 3;
        add(x, out, 'tt', { pts: [L0, H1, L1, H2, L2, H3], h: top - base, level: () => base, invalid: () => Math.max(...hs) + 0.2 * A,
          stop: () => H3.p + 0.25 * A, sup: [{ i: L1.i, p: base }, { i: H3.i, p: base }], res: [{ i: H1.i, p: top }, { i: H3.i, p: top }],
          q: 1 - (spread / 0.2 + tilt / 0.3) / 2 });
      }
      const s1 = H1.p - nk(H1.i), s2 = H3.p - nk(H3.i);
      if (s1 > 0.25 * h && s2 > 0.25 * h && s1 < 0.8 * h && s2 < 0.8 * h && Math.abs(s1 - s2) < 0.3 * h && tilt <= 0.35)
        add(x, out, 'hs', { pts: [L0, H1, L1, H2, L2, H3], h, level: nk, invalid: () => H2.p, stop: () => H3.p + 0.25 * A,
          sup: [L1, L2], names: ['', 'ไหล่ซ้าย', '', 'หัว', '', 'ไหล่ขวา'],
          q: 1 - (Math.abs(s1 - s2) / (0.3 * h) + tilt / 0.35 + Math.abs(Math.log(sym)) / 1.1) / 3 });
    }
  }

  function add(x, out, id, o) {
    const first = o.pts[1], last = o.pts[o.pts.length - 1], width = last.i - first.i;
    const f = follow(x, { from: last.i, dir: -1, level: o.level, invalid: o.invalid, stop: o.stop, height: o.h, width });
    if (f) out.push({ id, dir: -1, ...f, pts: o.pts, names: o.names, sup: o.sup, res: o.res, q: o.q, size: o.h / x.A });
  }

  /* ---- ABCD ---- */
  function abcd(x, out) {
    const { P, C, A } = x, n = C.length;
    const near = (v, list, tol) => Math.min(...list.map(k => Math.abs(v - k))) / tol;
    for (const e of [P.length - 1, P.length - 2]) {
      // ครบ D แล้ว
      if (e >= 3 && P[e].t === -1) {
        const [a, b, c, d] = P.slice(e - 3, e + 1), ab = a.p - b.p, bc = c.p - b.p, cd = c.p - d.p;
        const r1 = near(bc / ab, [0.618, 0.886], 0.06), r2 = near(cd / bc, [1.272, 1.618], 0.1);
        if (ab >= 4 * A && r1 <= 1 && r2 <= 1) {
          const stop = d.p - 0.5 * A, target = d.p + 0.618 * cd, w = d.i - a.i;
          let ok = n - 1 - d.i <= Math.max(8, w * 0.5), done = false;
          for (let j = d.i + 1; j < n; j++) { if (C[j].c < stop) ok = false; if (C[j].h >= target) done = true; }
          if (ok) out.push({ id: 'abcd', dir: 1, status: done ? 'done' : 'confirmed', breakIdx: d.i, level: d.p, stop, target,
            pts: [a, b, c, d], names: ['A', 'B', 'C', 'D'], q: 1 - (r1 + r2) / 2, size: ab / A });
        }
      }
    }
    // ได้ A B C แล้ว ราคากำลังลงไปหาโซน D
    const e = P.length - 1;
    if (e >= 2 && P[e].t === 1) {
      const [a, b, c] = P.slice(e - 2), ab = a.p - b.p, bc = c.p - b.p, r1 = near(bc / ab, [0.618, 0.886], 0.06);
      let low = Infinity; for (let i = c.i; i < n; i++) low = Math.min(low, C[i].l);
      const D = c.p - 1.272 * bc, D2 = c.p - 1.618 * bc, now = C[n - 1].c;
      if (ab >= 4 * A && r1 <= 1 && now < c.p - 0.6 * bc && low > D && n - 1 - c.i <= (c.i - a.i)) {
        const d = { i: Math.max(n - 1, c.i + Math.round(1.272 * (b.i - a.i) * bc / ab)), p: D };
        out.push({ id: 'abcd', dir: 1, status: 'forming', breakIdx: null, level: D, stop: D2 - 0.5 * A, target: D + 0.618 * (c.p - D),
          pts: [a, b, c, d], names: ['A', 'B', 'C', 'D?'], projected: true, q: 1 - r1, size: ab / A });
      }
    }
  }

  /* ---- แพทเทิร์นสองเส้น: ลิ่ม สามเหลี่ยม สี่เหลี่ยม ธง ---- */
  function fit(pts) {
    const n = pts.length, mx = pts.reduce((s, p) => s + p.i, 0) / n, my = pts.reduce((s, p) => s + p.p, 0) / n;
    let a = 0, b = 0; for (const p of pts) { a += (p.i - mx) * (p.p - my); b += (p.i - mx) ** 2; }
    const m = b ? a / b : 0, f = i => my + m * (i - mx);
    f.m = m; f.err = Math.max(...pts.map(p => Math.abs(p.p - f(p.i)))); return f;
  }
  /* ธงและธงสามเหลี่ยมเป็นรูปต่อเนื่อง ต้องมีเทรนนำมาก่อน (d = ทิศของธง, top = จุดที่เริ่มพักตัว, w = ความยาวธง)
     1) จุดเริ่มพักตัวเป็นจุดสุดทางของช่วงก่อนหน้า ไม่ใช่แค่เด้งกลางเทรนตรงข้าม 2) ตัวธงย่อไม่หมดเสาธง ถ้าย่อหมดถือว่าเทรนเสียแล้ว 3) โครงสร้างตลาดตอนนั้นไม่สวนทิศธง */
  function led(C, d, top, w, end) {
    let base = Infinity, far = -Infinity, back = Infinity;       // คิดแบบขาขึ้น ขาลงกลับเครื่องหมาย
    for (let i = Math.max(0, top.i - Math.round(1.5 * w)); i <= top.i; i++) { const hi = d > 0 ? C[i].h : -C[i].l, lo = d > 0 ? C[i].l : -C[i].h; far = Math.max(far, hi); if (i >= top.i - w) base = Math.min(base, lo); }
    for (let i = top.i; i <= end; i++) back = Math.min(back, d > 0 ? C[i].l : -C[i].h);
    const peak = d * top.p, pole = peak - base;
    return far <= peak + 0.1 * pole && peak - back <= pole && (top.i < 40 || structure(C.slice(0, top.i + 1)).trend !== -d);
  }
  function channels(x, out) {
    const { P, C, A } = x, n = C.length;
    for (let e = P.length - 1; e >= Math.max(x.kmin ? 3 : 4, P.length - 4); e--)
      for (let k = x.kmin || 5; k <= 8 && e - k + 1 >= 0; k++) {
        const W = P.slice(e - k + 1, e + 1), s = W[1].i, z = W[k - 1].i, w = z - s;   // วัดจากจุดที่เริ่มมีครบทั้งสองเส้น
        const Hs = W.filter(p => p.t === 1), Ls = W.filter(p => p.t === -1), U = fit(Hs), L = fit(Ls);
        const h0 = U(s) - L(s), h1 = U(z) - L(z), hm = Math.max(h0, h1);
        if (w < 10 || h0 < 2.5 * A || h1 <= 0.1 * h0) continue;
        const err = Math.max(U.err, L.err) / (0.1 * hm + 0.2 * A); if (err > 1) continue;
        let bad = 0; for (let i = s; i <= z; i++) if (C[i].c > U(i) + 0.3 * A || C[i].c < L(i) - 0.3 * A) bad++;
        if (bad > 0.05 * w) continue;
        const su = U.m * w / h0, sl = L.m * w / h0, conv = h1 / h0, flat = 0.16;
        let hi0 = -Infinity, lo0 = Infinity;
        for (let i = Math.max(0, W[0].i - w); i <= W[0].i; i++) { hi0 = Math.max(hi0, C[i].h); lo0 = Math.min(lo0, C[i].l); }
        const poleUp = (Hs[0].p - lo0) / h0, poleDn = (hi0 - Ls[0].p) / h0, trend = poleUp >= poleDn ? 1 : -1;
        let id = null, dir = 0, both = false;
        if (Math.abs(su) < flat && Math.abs(sl) < flat && conv > 0.75 && conv < 1.25) { id = 'rect'; dir = trend; both = true; }
        else if (conv < 0.72 && Math.abs(su) < flat && sl > 0.25) { id = 'asc'; dir = 1; }
        else if (conv < 0.72 && Math.abs(sl) < flat && su < -0.25) { id = 'desc'; dir = -1; }
        else if (conv < 0.72 && su <= -flat && sl >= flat) {
          if (poleUp >= 1.8 && poleUp > poleDn * 1.3) { id = 'pennant'; dir = 1; } else { id = 'sym'; dir = trend; both = true; }
        }
        else if (conv < 0.72 && su >= flat && sl >= flat) { id = 'rw'; dir = -1; }
        else if (conv < 0.72 && su <= -flat && sl <= -flat) { id = 'fw'; dir = 1; }
        else if (conv > 0.72 && conv < 1.35 && su < -0.25 && sl < -0.25 && su > -2.5 && poleUp >= 1.5) { id = 'flag'; dir = 1; }
        else if (conv > 0.72 && conv < 1.35 && su > 0.25 && sl > 0.25 && su < 2.5 && poleDn >= 1.5) { id = 'flag'; dir = -1; }
        if (id === 'pennant' && !led(C, 1, Hs[0], w, z)) { id = 'sym'; dir = trend; both = true; }      // ไม่มีเทรนนำ เป็นแค่สามเหลี่ยมสมมาตร
        if (id === 'flag' && !led(C, dir, dir > 0 ? Hs[0] : Ls[0], w, z)) continue;
        if (!id) continue;
        const apex = U.m < L.m ? s + h0 / (L.m - U.m) : Infinity;
        const height = id === 'flag' || id === 'pennant' ? Math.min(3 * h0, (dir > 0 ? poleUp : poleDn) * h0) : h0;
        const mk = d => {
          const lastOpp = d > 0 ? Ls[Ls.length - 1].p - 0.25 * A : Hs[Hs.length - 1].p + 0.25 * A;
          return follow(x, { from: z, dir: d, level: d > 0 ? U : L, invalid: i => (d > 0 ? L(i) - 0.15 * A : U(i) + 0.15 * A),
            stop: () => lastOpp, height, width: w });
        };
        let f = mk(dir); if (!f && both) { f = mk(-dir); if (f && f.status !== 'forming') dir = -dir; else f = null; }
        if (!f) continue;
        if (f.status === 'forming' ? n - 1 > apex : f.breakIdx > apex) continue;
        const end = clamp(f.breakIdx ?? n - 1, z, Number.isFinite(apex) ? Math.floor(apex) : Infinity);
        out.push({ id, dir, both: both && f.status === 'forming', alt: dir > 0 ? L(n - 1) : U(n - 1), ...f, pts: W, res: [{ i: Hs[0].i, p: U(Hs[0].i) }, { i: end, p: U(end) }], sup: [{ i: Ls[0].i, p: L(Ls[0].i) }, { i: end, p: L(end) }],
          q: clamp(0.8 * (1 - err) + 0.12 * (k - 4), 0, 1), size: h0 / A });
      }
  }

  /* ---- เพชร: กว้างออกแล้วบีบเข้า ---- */
  function diamond(x, out) {
    const { P, C, A } = x, n = C.length;
    for (let e = P.length - 1; e >= Math.max(5, P.length - 4); e--)
      for (let k = 6; k <= 8 && e - k + 1 >= 0; k++) {
        const W = P.slice(e - k + 1, e + 1), Hs = W.filter(p => p.t === 1), Ls = W.filter(p => p.t === -1);
        const T = Hs.reduce((a, b) => b.p > a.p ? b : a), B = Ls.reduce((a, b) => b.p < a.p ? b : a), h = T.p - B.p;
        const H0 = Hs[0], H9 = Hs[Hs.length - 1], L0 = Ls[0], L9 = Ls[Ls.length - 1], s = W[0].i, z = W[k - 1].i, w = z - s;
        if (T === H0 || T === H9 || B === L0 || B === L9 || h < 4 * A || w < 14) continue;
        const g = [T.p - H0.p, T.p - H9.p, L0.p - B.p, L9.p - B.p].map(v => v / h);
        if (Math.min(...g) < 0.15 || H9.p - L9.p < 0.08 * h) continue;
        const mid = ((T.i + B.i) / 2 - s) / w; if (mid < 0.25 || mid > 0.75) continue;
        const U = line(T, H9), L = line(B, L9), Ul = line(H0, T), Ll = line(L0, B);
        let bad = 0; for (let i = s; i <= z; i++) {
          if (C[i].c > (i < T.i ? Ul(i) : U(i)) + 0.4 * A || C[i].c < (i < B.i ? Ll(i) : L(i)) - 0.4 * A) bad++;
        }
        if (bad > 0.08 * w) continue;
        let before = 0, m = 0; for (let i = Math.max(0, s - w); i < s; i++) { before += C[i].c; m++; }
        const dir = m && before / m > (T.p + B.p) / 2 ? 1 : -1;       // กลับทิศจากแนวโน้มเดิม
        const f = follow(x, { from: z, dir, level: dir > 0 ? U : L, invalid: dir > 0 ? L : U,
          stop: () => dir > 0 ? L9.p - 0.25 * A : H9.p + 0.25 * A, height: h, width: w });
        if (!f) continue;
        const end = f.breakIdx ?? n - 1; if (U(end) < L(end)) continue;
        out.push({ id: 'diamond', dir, ...f, pts: W, res: [{ i: H0.i, p: H0.p }, T, { i: end, p: U(end) }], sup: [{ i: L0.i, p: L0.p }, B, { i: end, p: L(end) }],
          q: clamp(1 - Math.abs(mid - 0.5) * 2 - bad / w, 0, 1), size: h / A });
      }
  }

  /* ---- พุ่งขึ้นแล้วกลับตัว ---- */
  function bump(x, out) {
    const { P, A } = x;
    for (let e = P.length - 1; e >= Math.max(4, P.length - 3); e--) {
      if (P[e].t !== 1) continue;
      for (const back of [3, 5]) {
        if (e < back) continue;
        const a = P[e - back], b = P[e - 1], T = P[e], L = line(a, b), m = (b.p - a.p) / (b.i - a.i);
        if (m <= 0 || b.i - a.i < 8) continue;
        const mids = P.slice(e - back, e), lead = Math.max(...mids.filter(p => p.t === 1).map(p => p.p - L(p.i)));
        if (mids.some(p => p.t === -1 && Math.abs(p.p - L(p.i)) > 0.5 * A)) continue;
        const bumpH = T.p - L(T.i), speed = (T.p - b.p) / (T.i - b.i) / m;
        if (bumpH < 4 * A || bumpH < 2 * lead || speed < 2) continue;
        const w = T.i - a.i;
        const f = follow(x, { from: T.i, dir: -1, level: L, invalid: () => T.p, stop: i => L(i) + 1.5 * A, height: Math.max(lead, 0.5 * bumpH), width: w });
        if (!f || (f.status === 'forming' && x.C[x.C.length - 1].c > T.p - 0.35 * bumpH)) continue;
        const end = f.breakIdx ?? x.C.length - 1;
        out.push({ id: 'bump', dir: -1, ...f, pts: [...mids, T], sup: [a, { i: end, p: L(end) }], q: clamp((bumpH / Math.max(lead, A) - 2) / 3 + 0.4, 0, 1), size: bumpH / A });
      }
    }
  }

  /* ---- ก้นโค้งมน ---- */
  function rounding(x, out) {
    const { C, A } = x, n = C.length; let best = null;   // เลือกแอ่งที่ลึกที่สุด ไม่ใช่แค่ส่วนก้นของมัน
    for (const w of [30, 36, 42, 50, 60, 70, 84, 100, 120, 140])
      for (let e = n - 1; e >= n - 1 - Math.round(w * 0.35); e -= 2) {
        const s = e - w + 1; if (s < 5) continue;
        const y = []; for (let i = s; i <= e; i++) y.push(C[i].c);
        let S2 = 0, S4 = 0, Y = 0, XY = 0, X2Y = 0;
        y.forEach((v, j) => { const u = 2 * j / (w - 1) - 1; S2 += u * u; S4 += u ** 4; Y += v; XY += u * v; X2Y += u * u * v; });
        const a = (w * X2Y - S2 * Y) / (w * S4 - S2 * S2), c = (Y - a * S2) / w, b = XY / S2, v = -b / (2 * a);
        if (!(a > 0) || Math.abs(v) > 0.3) continue;
        let sse = 0, sst = 0, sv = 0, vA = 0, vB = 0, vX = 0, vX2 = 0;       // เทียบกับรูปตัว V ด้วย
        y.forEach((q, j) => { const u = Math.abs(2 * j / (w - 1) - 1 - v); vX += u; vX2 += u * u; vA += q * u; });
        const vm = (w * vA - vX * Y) / (w * vX2 - vX * vX); vB = (Y - vm * vX) / w;
        y.forEach((q, j) => { const u = 2 * j / (w - 1) - 1; sse += (q - (a * u * u + b * u + c)) ** 2; sst += (q - Y / w) ** 2; sv += (q - vB - vm * Math.abs(u - v)) ** 2; });
        const r2 = 1 - sse / sst; if (r2 < 0.85 || sse >= sv) continue;
        const hiOf = (p, q) => { let m = p; for (let i = p; i <= q; i++) if (C[i].h > C[m].h) m = i; return m; };
        let lo = s; for (let i = s; i <= e; i++) if (C[i].l < C[lo].l) lo = i;
        const rim = hiOf(s, s + Math.round(w * 0.12)), R = C[rim].h, h = R - C[lo].l;
        if (h < 4 * A || C[e].c < C[lo].l + 0.6 * h || lo <= rim) continue;
        const f = follow(x, { from: lo, dir: 1, level: () => R, invalid: () => C[lo].l, stop: () => R - 0.5 * h, height: h, width: w });
        if (!f) continue;
        const curve = []; for (let j = 0; j <= 20; j++) { const u = j / 10 - 1; curve.push({ i: s + (u + 1) / 2 * (w - 1), p: a * u * u + b * u + c }); }
        if (!best || h > best.h) best = { h, id: 'rb', dir: 1, ...f, pts: [], curve, res: [{ i: rim, p: R }, { i: f.breakIdx ?? n - 1, p: R }], q: (r2 - 0.85) / 0.15, size: h / A };
      }
    if (best) out.push(best);
  }

  const FLIP = { dt: 'db', tt: 'tb', hs: 'ihs', abcd: 'abcd' };
  function unflip(o) {
    const q = p => p && { ...p, p: -p.p }, l = a => a && a.map(q);
    return { ...o, id: FLIP[o.id], dir: -o.dir, level: -o.level, stop: -o.stop, target: -o.target, pts: l(o.pts), sup: l(o.res), res: l(o.sup) };
  }

  /* jump = กติกาเบรกของกรอบที่ไม่รอปิดแท่ง: ราคาไปเลยเส้นของรูปเกินกี่ดอลลาร์ถึงนับว่าเบรก (0 = รอแท่งปิดทะลุตามปกติ) ไม่ใช้กับ ABCD */
  const JUMP = { '4h': 7 }, tag = (L, jump) => { if (jump) for (const o of L) if (o.id !== 'abcd') o.jump = jump; return L; };
  function detect(C, jump = 0) {
    if (C.length < 40) return [];
    const A = avgRange(C); if (!(A > 0)) return [];
    const N = C.map(c => ({ t: c.t, o: -c.o, h: -c.l, l: -c.h, c: -c.c })), all = [];
    for (const k of SCALES) {
      const x = { C, A, P: zigzag(C, k * A), jump }, y = { C: N, A, P: zigzag(N, k * A), jump }, neg = [];
      tops(x, all); abcd(x, all); channels(x, all); diamond(x, all); bump(x, all);
      tops(y, neg); abcd(y, neg); all.push(...neg.map(unflip));
    }
    channels({ C, A, P: zigzag(C, A), jump }, all);      // ปลายสามเหลี่ยมสวิงเล็กลง ต้องใช้เกณฑ์ละเอียดกว่า
    rounding({ C, A, jump }, all);
    for (const o of all) {
      o.score = Math.round(clamp(45 + 40 * clamp(o.q, 0, 1) + 15 * clamp((o.size - 2.5) / 6, 0, 1), 0, 99));
      const xs = [...o.pts, ...(o.curve || [])].map(p => p.i); o.start = Math.floor(Math.min(...xs)); o.end = Math.ceil(Math.max(...xs));
    }
    for (const o of all) o.atr = A; tag(all, jump);
    // เหลือแพทเทิร์นละหนึ่งรายการ: ที่ยังไม่จบมาก่อน แล้วดูความชัดเจน
    const best = {}, rank = o => (o.status === 'done' ? 0 : 100) + o.score;
    for (const o of all) if (!best[o.id] || rank(o) > rank(best[o.id])) best[o.id] = o;
    // ยอดคู่ที่เป็นแค่ส่วนหนึ่งของยอดสามหรือหัวไหล่ ไม่นับซ้ำ
    for (const [two, big] of [['dt', ['tt', 'hs']], ['db', ['tb', 'ihs']]]) for (const b of big) {
      const t = best[two], g = best[b]; if (t && g && t.pts[3].i <= g.end && t.pts[1].i >= g.start) delete best[two];
    }
    return Object.values(best).sort((a, b) => rank(b) - rank(a));
  }
  /* รูปที่ยังไม่สมบูรณ์: สมมุติว่าจุดปลายที่ราคายังวิ่งอยู่คือจุดกลับตัวสุดท้าย แล้วหารูปด้วยกฎเดิม
     คืนเฉพาะรูปที่ใช้จุดปลายนั้นและยังไม่เบรก เส้นที่ต้องปิดทะลุ (level) คือจุดเบรก */
  function partial(C, skip = [], jump = 0) {
    if (C.length < 40) return [];
    const A = avgRange(C); if (!(A > 0)) return [];
    const N = C.map(c => ({ t: c.t, o: -c.o, h: -c.l, l: -c.h, c: -c.c })), all = [];
    for (const k of SCALES) {
      const x = { C, A, P: zigzag(C, k * A, true), kmin: 4, jump }, y = { C: N, A, P: zigzag(N, k * A, true), jump }, neg = [];
      tops(x, all); channels(x, all); diamond(x, all); tops(y, neg); all.push(...neg.map(unflip));
    }
    const best = {}, price = C.at(-1).c;
    for (const o of all) {
      if (o.status !== 'forming' || !o.pts.at(-1).open || skip.includes(o.id)) continue;
      if (o.dir * (o.level - price) <= -jump || (o.both && o.dir * (price - o.alt) <= -jump)) continue;      // ราคาอยู่เลยเส้นไปแล้ว
      Object.assign(o, { status: 'partial', atr: A, score: Math.round(clamp(30 + 40 * clamp(o.q, 0, 1) + 10 * clamp((o.size - 2.5) / 6, 0, 1), 0, 80)), start: Math.min(...o.pts.map(p => p.i)), end: Math.max(...o.pts.map(p => p.i)) });
      if (!best[o.id] || o.score > best[o.id].score) best[o.id] = o;
    }
    for (const [two, big] of [['dt', ['tt', 'hs']], ['db', ['tb', 'ihs']]]) if (big.some(b => best[b])) delete best[two];
    return tag(Object.values(best).sort((a, b) => b.score - a.score), jump);
  }
  // จุดเบรกที่แท่ง c ไปถึง และรูปหลังเบรกทางนั้น (รูปสองทางที่ออกอีกฝั่ง สลับจุดหยุดกับเป้า)
  const crossed = (o, c) => breaks(o).find(b => o.jump ? b.dir * ((b.dir > 0 ? c.h : c.l) - b.level) > o.jump : b.dir * (c.c - b.level) > 0.15 * o.atr);
  const turned = (o, b, i) => { const flip = b.dir !== o.dir; return { status: 'confirmed', both: false, dir: b.dir, level: b.level, stop: flip ? o.level : o.stop, target: flip ? b.level + b.dir * Math.abs(o.target - o.level) : o.target, breakIdx: i, end: Math.max(o.end, i), ...(o.status === 'partial' && { early: true }) }; };
  /* รูปที่ยังไม่สมบูรณ์แต่ทะลุจุดเบรกไปแล้วใน 3 แท่งล่าสุด (คิดจากจุดเบรกก่อนแท่งนั้นปิด ไม่เห็นอนาคต) */
  function early(C, skip = [], jump = 0) {
    const out = [], n = C.length;
    for (let i = n - 1; i >= n - 3 && i > 40; i--) for (const o of partial(C.slice(0, i), skip, jump).slice(0, 2)) {
      if (out.some(q => q.id === o.id)) continue;
      const b = crossed(o, C[i]); if (!b) continue; const q = { ...o, ...turned(o, b, i) };
      if (C.slice(jump ? i : i + 1).some((c, k) => q.dir * (c.c - q.stop) < 0 || ((!jump || k) && q.dir * ((q.dir > 0 ? c.h : c.l) - q.target) >= 0))) continue;      // เสียรูปหรือถึงเป้าไปแล้ว
      out.push(q);
    }
    return out;
  }
  // แท่งที่ยังวิ่งอยู่ (ลำดับ i) ไปเลยเส้นเกิน jump แล้วหรือยัง ถ้าใช่รูปนั้นเบรกทันที ค้างไว้แม้ราคาย้อนกลับ
  function strike(o, c, i) { const b = o.jump && crossed(o, c); if (!b) return false; Object.assign(o, turned(o, b, i), { px: null, ok: true, pass: i }); return true; }
  // จุดเบรกของรูปที่ยังไม่เบรก รูปที่ไปได้สองทางมีสองจุด
  const breaks = o => !['forming', 'partial'].includes(o.status) || o.held || o.id === 'abcd' ? [] : [{ dir: o.dir, level: o.level }, ...(o.both ? [{ dir: -o.dir, level: o.alt }] : [])].sort((a, b) => b.level - a.level);
  /* โอกาสที่รูปจะเบรกก่อนเสียรูป (ไม่ใช่โอกาสกำไร) ปรับจากข้อมูล 4 กรอบ 60% แรก แล้วตรวจกับ 40% หลัง: บอก 65-80% เกิดจริง 71%
     ตัวแปรหลักคือราคาใกล้จุดเบรกแค่ไหนเทียบกับจุดเสียรูป T = แนวโน้มของกรอบตัวเอง และกรอบใหญ่กว่าอีกสองกรอบ */
  const SAFE = 0.5;                          // ปิดเลยเส้นครึ่ง ATR เบรกหลอกเหลือ 31% จาก 38%
  function chance(o, price, T = []) {
    if (!breaks(o).length) return null;
    const d1 = o.dir * (o.level - price), d2 = o.dir * (price - (o.both ? o.alt : o.stop)); if (d1 <= -(o.jump || 0) || d2 <= -(o.both && o.jump || 0)) return null;
    const b = clamp(Math.max(d2, 0) / (Math.max(d1, 0) + Math.max(d2, 0)), 0.03, 0.97), [a = 0, c = 0, e = 0] = T.map(t => t * o.dir);
    const z = -0.03 + 0.82 * Math.log(b / (1 - b)) - 0.18 * (o.status === 'partial') + 0.22 * !!o.both + 0.21 * a + 0.11 * c + 0.22 * e + 0.08 * (o.score - 60) / 20, p = 1 / (1 + Math.exp(-z));
    const flip = o.both && p < 0.5, dir = flip ? -o.dir : o.dir, level = flip ? o.alt : o.level;
    return { p: flip ? 1 - p : p, dir, level, safe: safeAt(o, dir, level) };
  }
  /* จุดที่แท่งต้องปิดผ่านถึงนับว่าเบรกจริง: ถ้าผู้ใช้ตั้งแนวรับแนวต้านไว้ (o.lines) = แนวถัดไปจากจุดเบรกตามทิศที่เบรก นับแนวรองด้วย
     เบรกลงต้องปิดต่ำกว่าแนวนั้น เบรกขึ้นต้องปิดเหนือ ถ้าไม่ได้ตั้งแนวใช้ครึ่ง ATR */
  function nextLine({ base, step }, dir, level) { const u = step / SUB, q = (level - base) / u, k = dir > 0 ? Math.ceil(q - 1e-9) : Math.floor(q + 1e-9); return Math.round((base + k * u) * 1e4) / 1e4; }
  const safeAt = (o, dir, level) => o.jump ? level + dir * o.jump : o.lines ? nextLine(o.lines, dir, level) : level + dir * SAFE * o.atr;
  const lineKind = ({ base, step }, v) => { const q = (v - base) / step; return Math.abs(q - Math.round(q)) < 1e-6 ? 'แนวหลัก' : 'แนวรอง'; };
  const HOLDON = 24;                         // รอปิดผ่านแนวไม่เกินกี่แท่งหลังเบรก
  /* รวมทุกกรอบ: L = [{ o, k, T }] เรียงจากโอกาสมากไปน้อย จุดปลอดภัยของอันดับหนึ่งต้องเลยจุดเบรกฝั่งเดียวกันของกรอบอื่นที่อยู่ติดกันด้วย */
  function outlook(L, price) {
    const all = L.map(x => ({ ...x, ...chance(x.o, price, x.T) })).filter(x => x.p).sort((a, b) => b.p - a.p), top = all[0]; if (!top) return null;
    const near = all.filter(x => x !== top && x.dir === top.dir && Math.abs(x.level - top.level) <= top.o.atr);
    const safe = top.o.lines || top.o.jump ? top.safe : top.dir * Math.max(top.dir * top.safe, ...near.map(x => top.dir * x.level + 0.15 * top.o.atr));
    return { all, top: { ...top, safe }, near, up: all.filter(x => x.dir > 0).length, dn: all.filter(x => x.dir < 0).length };
  }
  // ราคาปิดผ่านจุดปลอดภัยแล้วหรือยัง ภายใน 6 แท่งหลังเบรก คืนลำดับแท่ง หรือ -1
  function passed(o, C) {
    if (o.status !== 'confirmed' || o.held || o.id === 'abcd') return -1;
    if (o.jump) return o.breakIdx;
    if (o.lines) {
      const lv = safeAt(o, o.dir, o.level); for (let j = o.breakIdx; j < Math.min(C.length, o.breakIdx + HOLDON + 1); j++) { if (o.dir * (C[j].c - o.stop) < 0) return -1; if (o.dir * (C[j].c - lv) > 0) return j; }
      return -1;
    }
    for (let j = o.breakIdx; j < Math.min(C.length, o.breakIdx + 6); j++) { const m = o.dir * (C[j].c - o.level) / o.atr; if (m < -0.5) return -1; if (m > SAFE) return j; }
    return -1;
  }
  /* ใกล้เกิดหรือยัง เทียบราคาล่าสุดกับเส้นที่ต้องทะลุ (หรือโซน D)
     near = เหลือไม่เกิน 1 ATR, touch = ราคาเลยเส้นแล้วแต่แท่งยังไม่ปิด */
  function proximity(o, price) {
    if (o.status !== 'forming' && o.status !== 'partial') return null;
    const side = (level, dir) => ({ level, dir, gap: dir * (level - price) });
    let s = o.id === 'abcd' ? { level: o.level, dir: o.dir, gap: o.dir * (price - o.level) } : side(o.level, o.dir);
    if (o.both) { const t = side(o.alt, -o.dir); if (t.gap < s.gap) s = t; }
    return s.gap > o.atr ? null : { ...s, stage: s.gap <= 0 ? 'touch' : 'near' };
  }

  /* แพทเทิร์นล่าสุดที่เคยเจอ ใช้ค้างบนกราฟตอนที่ปัจจุบันไม่มีรูปใด */
  function last(C, jump = 0) {
    for (let i = C.length - 2; i >= 40; i--) { const F = detect(C.slice(0, i + 1), jump); if (F.length) return hold(F[0], C); }
    return null;
  }
  // ค้างรูป o ไว้บนกราฟ C โดยแท่งหน้าสุดหลุดไปแล้ว cut แท่ง พร้อมผลจริงหลังจากนั้น
  function hold(o, C, cut = 0) {
    const mv = a => a && a.map(p => ({ ...p, i: p.i - cut })), b = o.breakIdx == null ? null : o.breakIdx - cut;
    const h = { ...o, held: true, px: null, both: false, start: o.start - cut, end: o.end - cut, breakIdx: b, pts: mv(o.pts), sup: mv(o.sup), res: mv(o.res), curve: mv(o.curve) };
    if (h.end < 0 || (b != null && b < 0)) return null;                        // เก่าจนหลุดกราฟไปแล้ว
    h.when ??= C[b ?? Math.max(0, h.start)].t; h.result = b == null ? 'void' : 'open';
    for (let j = b + 1; b != null && j < C.length; j++) {
      if (o.dir * (C[j].c - o.stop) < 0) { h.result = 'stop'; break; }
      if (o.dir * ((o.dir > 0 ? C[j].h : C[j].l) - o.target) >= 0) { h.result = 'target'; break; }
    }
    return h;
  }

  /* ---- โครงสร้างตลาด ----
     สวิงนับเมื่อราคากลับตัวเกิน 2 ATR ใช้ข้อมูลถึงแท่งนั้นเท่านั้น จึงไม่ย้อนมาแก้เหตุการณ์เดิม
     BOS = ปิดทะลุสวิงตามแนวโน้ม, CHoCH = ปิดทะลุสวิงล่าสุดฝั่งตรงข้าม แนวโน้มเปลี่ยน */
  function structure(C, mult = 2) {
    const n = C.length, swings = [], events = [], prev = { 1: null, '-1': null }, tr = [];
    let trend = 0, hi = null, lo = null, d = 0, H = 0, L = 0, sum = 0, atr = 0;
    const pivot = (i, t) => {
      const p = t > 0 ? C[i].h : C[i].l, q = prev[t], s = { i, p, t, tm: C[i].t, label: !q ? '' : t > 0 ? (p > q.p ? 'HH' : 'LH') : (p < q.p ? 'LL' : 'HL') };
      prev[t] = s; swings.push(s);
      if (t > 0) hi = trend > 0 && hi && hi.p > p ? hi : s; else lo = trend < 0 && lo && lo.p < p ? lo : s;
    };
    for (let i = 0; i < n; i++) {
      const c = C[i], pc = i ? C[i - 1].c : c.o; tr.push(Math.max(c.h, pc) - Math.min(c.l, pc)); sum += tr[i] - (i >= 50 ? tr[i - 50] : 0); atr = sum / Math.min(i + 1, 50);
      if (d >= 0 && c.h > C[H].h) H = i; if (d <= 0 && c.l < C[L].l) L = i;
      if (i >= 14) {
        if (d >= 0 && H < i && C[H].h - c.l >= mult * atr) { pivot(H, 1); d = -1; L = i; }
        else if (d <= 0 && L < i && c.h - C[L].l >= mult * atr) { pivot(L, -1); d = 1; H = i; }
      }
      for (const dir of [1, -1]) {
        const s = dir > 0 ? hi : lo; if (!s || s.i >= i || dir * (c.c - s.p) <= 0) continue;
        events.push({ i, tm: c.t, dir, type: trend === -dir ? 'CHoCH' : 'BOS', level: s.p, from: s.i }); 
        if (trend === -dir) { if (dir > 0) lo = prev[-1]; else hi = prev[1]; }      // แนวโน้มเปลี่ยน ฝั่งตรงข้ามใช้สวิงล่าสุด
        trend = dir; if (dir > 0) hi = null; else lo = null;
      }
    }
    return { trend, swings, events, hi, lo, atr, n };
  }
  /* Center Line แบบ Pivot Point SuperTrend: จุดกลับตัว = ไส้สูงสุดหรือต่ำสุดเทียบกับข้างละ n แท่ง
     รู้เมื่อปิดครบ n แท่งหลังจุดนั้น แล้วเส้นขยับเข้าหาจุดนั้น 1 ใน 3 ของระยะ C = แท่งที่ปิดแล้ว คืนราคาเส้นของทุกแท่ง (null = ยังไม่มีจุดกลับตัว) */
  function centerLine(C, n = 2) {
    const out = []; let v = null;
    for (let i = 0; i < C.length; i++) {
      const j = i - n, c = C[j]; let hi = j >= n, lo = hi;
      for (let k = 1; k <= n && (hi || lo); k++) { const a = C[j - k], b = C[j + k]; hi = hi && c.h >= a.h && c.h > b.h; lo = lo && c.l <= a.l && c.l < b.l; }
      if (hi || lo) { const p = hi ? c.h : c.l; v = v == null ? p : (v * 2 + p) / 3; }
      out.push(v);
    }
    return out;
  }
  /* Pivot Point SuperTrend: Center ลบ (ขาขึ้น) หรือบวก (ขาลง) factor เท่าของ ATR เส้นขยับตามเทรนด์ทางเดียว เปลี่ยนสีเมื่อแท่งปิดทะลุเส้นของแท่งก่อนหน้า
     ค่าเริ่มต้น 2, 3, 10 ตามอินดิเคเตอร์ใน TradingView C = แท่งที่ปิดแล้ว คืน { dir, v } ของทุกแท่ง (null = ยังไม่มีจุดกลับตัว) */
  function superTrend(C, n = 2, factor = 3, len = 10) {
    let atr = null, up = null, dn = null, dir = 1; const mid = centerLine(C, n);
    return C.map((c, i) => {
      const p = C[i - 1], tr = p ? Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c)) : c.h - c.l;
      atr = atr == null ? tr : (atr * (len - 1) + tr) / len; if (mid[i] == null) return null;
      const a = mid[i] - factor * atr, b = mid[i] + factor * atr, u = up, d = dn;
      up = u != null && p.c > u ? Math.max(a, u) : a; dn = d != null && p.c < d ? Math.min(b, d) : b;
      dir = d != null && c.c > d ? 1 : u != null && c.c < u ? -1 : dir; return { dir, v: dir > 0 ? up : dn };
    });
  }
  const msName = (type, dir) => `${type} ${dir > 0 ? 'ขึ้น' : 'ลง'}`;
  // เรื่องที่ควรเตือน: เกิดใน 3 แท่งล่าสุด หรือราคาห่างสวิงไม่เกินครึ่ง ATR
  /* สภาพคล่อง (LQ): SL มักกองอยู่เหนือยอดสวิงและใต้ก้นสวิง C = แท่งที่ปิดแล้ว st = structure(C)
     hi/lo = กองที่ราคายังไม่แตะ เรียงใกล้ราคาก่อน n = จำนวนยอดหรือก้นที่เท่ากัน (ห่างไม่เกิน 0.25 ATR)
     sweeps = ไส้แท่งทะลุกองแล้วปิดกลับเข้ามา (กวาด LQ) dir = ฝั่งที่ปิดกลับ (ย้อนหลังไปต่อฝั่งนี้แค่ 43-48% ใช้เป็นข้อมูล ไม่ใช่สัญญาณ) ปิดทะลุไปเลยนับเป็นเบรก ไม่ใช่กวาด */
  function liquidity(C, st = structure(C)) {
    const open = { 1: [], '-1': [] }, by = {}, price = C[C.length - 1].c;
    for (const s of st.swings) {
      let j = s.i + 1; while (j < C.length && s.t * ((s.t > 0 ? C[j].h : C[j].l) - s.p) <= 0) j++;
      if (j === C.length) { open[s.t].push(s); continue; }
      if (s.t * (C[j].c - s.p) > 0) continue;
      const k = j + '|' + s.t, q = by[k]; if (!q) by[k] = { i: j, tm: C[j].t, dir: -s.t, level: s.p, from: s.i, n: 1 }; else { q.n++; if (s.t * (s.p - q.level) > 0) { q.level = s.p; q.from = s.i; } }
    }
    const pool = t => { const out = []; for (const s of open[t].sort((a, b) => t * (a.p - b.p))) { const q = out[out.length - 1]; if (q && Math.abs(s.p - q.first) <= 0.25 * st.atr) { q.n++; q.p = s.p; q.i = Math.min(q.i, s.i); } else out.push({ p: s.p, first: s.p, i: s.i, n: 1, dir: t }); } return out.filter(q => t * (q.p - price) > 0); };
    return { hi: pool(1), lo: pool(-1), sweeps: Object.values(by).sort((a, b) => a.i - b.i) };
  }
  function msAlerts(m, price) {
    const out = m.events.filter(e => e.i >= m.n - 3).map(e => ({ stage: 'hit', dir: e.dir, type: e.type, level: e.level, key: `${e.type}${e.dir}|${e.tm}`,
      st: `${msName(e.type, e.dir)} ${e.type === 'BOS' ? 'ไปต่อตามแนวโน้ม' : `โครงสร้างเปลี่ยนเป็นขา${e.dir > 0 ? 'ขึ้น' : 'ลง'}`}` }));
    for (const [s, dir] of [[m.hi, 1], [m.lo, -1]]) {
      const gap = s && dir * (s.p - price); if (!s || gap > 0.5 * m.atr) continue;
      const type = m.trend === -dir ? 'CHoCH' : 'BOS'; out.push({ stage: 'near', dir, type, level: s.p, key: `near${dir}|${s.tm}`, st: gap > 0 ? `ใกล้เกิด ${msName(type, dir)}` : `แตะแนว ${msName(type, dir)} แล้ว รอแท่งปิด` });
    }
    return out;
  }

  /* แนวรับแนวต้านระยะเท่ากันจากราคาตั้งต้น ต่อเส้นไปเรื่อย ๆ จนถึงราคาปัจจุบัน ไม่ว่าตั้งต้นไกลแค่ไหน
     คืนต้าน 2 เส้นเหนือราคา และรับ 2 เส้นใต้ราคาที่ใกล้ที่สุด (ใกล้ไปไกล)
     ราคาข้ามแนวไหน แนวนั้นสลับหน้าที่เอง ราคาเท่ากับแนวพอดีนับเป็นรับ */
  function grid(base, step, price) {
    const n = Math.floor((price - base) / step + 1e-9), at = k => Math.round((base + k * step) * 1e4) / 1e4;
    return { res: [1, 2].map(k => at(n + k)), sup: [0, 1].map(k => at(n - k)).filter(v => v > 0) };
  }

  // แนวรอง 3 เส้นเท่า ๆ กันในแต่ละช่องของแนวหลัก ทุกเส้นที่อยู่ระหว่างแนว lo กับ hi
  const SUB = 4;
  function minors(base, step, lo, hi) {
    const out = []; for (let k = Math.ceil((lo - base) / step * SUB - 1e-6); k <= (hi - base) / step * SUB + 1e-6; k++) if (k % SUB) out.push(Math.round((base + k * step / SUB) * 1e4) / 1e4);
    return out;
  }

  /* ---- ส่วนที่หน้าเว็บกับบอตใช้ร่วมกัน ---- */
  // ตลาดทองปิด ศุกร์ 22:00 ถึง อาทิตย์ 22:00 UTC
  // วันหยุดทั้งวัน 25 ธ.ค. และ 1 ม.ค. ปิดตั้งแต่ 22:00 UTC ของวันก่อน แหล่งราคาเติมแท่งนิ่งมาให้เหมือนสุดสัปดาห์
  const holiday = t => { const d = new Date(t), m = d.getUTCMonth(), n = d.getUTCDate(); return (m === 11 && n === 25) || (m === 0 && n === 1); };
  const isShut = t => { const d = new Date(t), h = d.getUTCHours(), w = d.getUTCDay(); return holiday(t + 72e5) || w === 6 || (w === 5 && h >= 22) || (w === 0 && h < 22); };
  // ช่วงปิด Twelve Data เติมแท่งราคานิ่งมาให้ ต้องตัดออกก่อนหาแพทเทิร์น
  const realBar = (t, k) => { const d = new Date(t).getUTCDay(); return k === '1w' || (k === '1d' ? d !== 0 && d !== 6 && !holiday(t) : k === '4h' ? !isShut(t + 144e5 - 1) || !isShut(t) : !isShut(t)); };
  const HELD = { void: 'ไม่ได้เบรก เสียรูปแล้ว', open: 'เบรกแล้ว ยังไม่ถึงเป้า', stop: 'เบรกแล้ว โดนจุดหยุด', target: 'ถึงเป้าแล้ว' };
  const HELD_D = { void: 'ไปไม่ถึงจุด D', open: 'ครบจุด D แล้ว ยังไม่ถึงเป้า', stop: 'ครบจุด D แล้ว โดนจุดหยุด', target: 'ถึงเป้าแล้ว' };
  const points = v => (v * 100).toLocaleString('en-US') + ' จุด';
  const stName = o => o.status === 'partial' ? 'ยังไม่สมบูรณ์' + (!o.px ? '' : o.px.stage === 'touch' ? o.jump ? ' เลยเส้นแล้ว รอเกิน ' + points(o.jump) : ' แตะจุดเบรก รอแท่งปิด' : ` ใกล้เบรก${o.px.dir > 0 ? 'ขึ้น' : 'ลง'}`) : o.held ? (o.id === 'abcd' ? HELD_D : HELD)[o.result] : o.px ? (o.id === 'abcd' ? 'ใกล้ถึงจุด D' : o.px.stage === 'touch' ? o.jump ? 'เลยเส้นแล้ว รอเกิน ' + points(o.jump) : 'แตะเส้นแล้ว รอแท่งปิด' : 'ใกล้เบรก' + (o.px.dir > 0 ? 'ขึ้น' : 'ลง')) : o.status === 'done' ? 'ถึงเป้าแล้ว' : o.status === 'forming' ? 'กำลังก่อตัว' : o.id === 'abcd' ? 'ครบจุด D แล้ว' : (o.dir > 0 ? 'เบรกขึ้นแล้ว' : 'เบรกลงแล้ว') + (o.lines && !o.jump ? o.ok ? ' ผ่านแนวแล้ว' : ` รอปิด${o.dir > 0 ? 'เหนือ' : 'ต่ำกว่า'}${lineKind(o.lines, safeAt(o, o.dir, o.level))} ${safeAt(o, o.dir, o.level).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '');
  // สัญญาณจากแพทเทิร์น 1H/4H: ฝั่ง และทิศโครงสร้างของทั้งสองกรอบ (t1, t4 = 1 ขาขึ้น, -1 ขาลง, 0 ยังไม่ชัด)
  /* กฎวอลุ่ม: แท่ง 1 ชั่วโมง 2 แท่งติดกันไปทางเดียวกัน ราคารวมจากเปิดแท่งแรกถึงปิดแท่งสองเกิน 1,000 จุด (10 ดอลลาร์)
     คืนทิศของแต่ละแท่งที่ทำให้ครบกฎ (แท่งที่สองของคู่) ช่องว่างเกิน 3 ชั่วโมง เช่น ข้ามสุดสัปดาห์ ไม่นับว่าติดกัน */
  const VOLMOVE = 10;
  const volume = C => C.map((b, i) => {
    const a = C[i - 1]; if (!a || b.t - a.t > 3 * 36e5) return 0;
    const d = Math.sign(a.c - a.o); return d && d === Math.sign(b.c - b.o) && d * (b.c - a.o) > VOLMOVE ? d : 0;
  });
  const side = o => 'ฝั่ง ' + ((o.px ? o.px.dir : o.dir) > 0 ? 'Buy' : 'Sell');      // ทิศของแพทเทิร์น ไม่ใช่สัญญาณเข้า
  const trends = (dir, t1, t4) => { const w = t => t > 0 ? 'ขาขึ้น' : t < 0 ? 'ขาลง' : 'ยังไม่ชัด', a = [t1, t4].filter(t => t === dir).length, b = [t1, t4].filter(t => t === -dir).length;
    return `ทิศ 1H ${w(t1)} / 4H ${w(t4)}${a === 2 ? ' ตรงกันทั้งสองกรอบ' : b === 2 ? ' สวนทิศทั้งสองกรอบ' : b ? ' ระวัง สวนทิศหนึ่งกรอบ' : ''}`; };
  root.GoldEngine = { volume, VOLMOVE, side, trends, grid, minors, SUB, structure, centerLine, superTrend, liquidity, msAlerts, msName, last, hold, stName, isShut, realBar, proximity, detect, partial, early, strike, JUMP, points, breaks, SAFE, HOLDON, safeAt, nextLine, lineKind, chance, outlook, passed, zigzag, avgRange };
})(typeof window === 'undefined' ? globalThis : window);
