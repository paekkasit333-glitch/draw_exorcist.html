/* แจ้งเตือนเมื่อเบรก แม้ปิดเว็บ: Google Apps Script ของผู้ใช้เรียกทุก 5 นาที ทำงานจริงชั่วโมงละครั้งหลังแท่ง 1H ปิด
   เตือนเมื่อเกิดอย่างใดอย่างหนึ่ง: แพทเทิร์นเบรก (รวมรูปที่ยังไม่ครบ) / แท่งปิดผ่านแนวหลักหรือแนวรอง / โครงสร้าง 4H D เบรก (BOS CHoCH) */
(function (root) {
  'use strict';
  const HR = 36e5, TF = [['1h', '1H', 1, '1h'], ['4h', '4H', 4, '4h'], ['1d', 'D', 24, '1day'], ['1w', 'W', 168, '1week']], KEEP = 28 * 24 * HR;
  const NAME = { dt: 'ยอดเขาสองยอด', tt: 'ยอดเขาสามยอด', hs: 'หัวและไหล่', db: 'ก้นสองยอด', tb: 'ก้นสามยอด', ihs: 'หัวและไหล่กลับหัว', fw: 'ลิ่มขาลง', rb: 'ก้นโค้งมน',
    bump: 'พุ่งขึ้นแล้วกลับตัว', rw: 'ลิ่มขาขึ้น', diamond: 'เพชร', abcd: 'ABCD', pennant: 'ธงสามเหลี่ยมขาขึ้น', sym: 'สามเหลี่ยมสมมาตร', rect: 'สี่เหลี่ยมผืนผ้า', flag: 'ธง', desc: 'สามเหลี่ยมขาลง', asc: 'สามเหลี่ยมขาขึ้น' };
  const fmt = v => { const [a, b] = v.toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',') + '.' + b; };
  const arrow = d => d > 0 ? '▲' : '▼', way = d => d > 0 ? 'ขึ้น' : 'ลง';
  const check = a => { const C = a.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] })); if (C.length < 40 || C.some(c => !(c.l > 0 && c.h >= c.l && c.t > 0))) throw Error('ข้อมูลราคาไม่ครบ'); return C; };
  // get(url, headers) คืน JSON
  function candles(get, KEY, k, api) {
    if (!KEY) return check(get(`https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=${k}&limit=400`, {}));
    const j = get(`https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${api}&outputsize=400&timezone=UTC`, { Authorization: 'apikey ' + KEY });
    if (j.status !== 'ok') throw Error(j.code === 401 ? 'คีย์ Twelve Data ไม่ถูกต้อง' : j.code === 429 ? 'โควตา Twelve Data ครบแล้ว' : 'Twelve Data ตอบผิดพลาด ' + j.code);
    return check(j.values.map(v => [Date.parse(v.datetime.replace(' ', 'T') + (v.datetime.length > 10 ? 'Z' : 'T00:00:00Z')), v.open, v.high, v.low, v.close]).reverse().filter(r => root.GoldEngine.realBar(r[0], k)));
  }
  // run = แท่งที่ยังวิ่งอยู่ ใช้กับกรอบที่นับเบรกทันทีเมื่อราคาเลยเส้นเกินกำหนด (GoldEngine.JUMP)
  // เรื่องเบรกที่เพิ่งเกิดจากแท่งที่ปิดแล้ว A = { '1h': [...], ... } คืน [{ keys, dir, text }]
  function events(A, LINES, run = {}) {
    const G = root.GoldEngine, out = [];
    for (const [k, n] of TF) {
      const J = G.JUMP[k] || 0, base = A[k], C = J && run[k] ? [...base, run[k]] : base, N = C.length, found = G.detect(base, J), ids = found.map(o => o.id), soon = G.early(base, ids, J), all = [...found, ...soon, ...(J ? G.partial(base, [...ids, ...soon.map(o => o.id)], J).slice(0, 2) : [])], S = LINES[k === '1h' ? '4h' : k] || null;
      if (C !== base) for (const o of all) G.strike(o, run[k], N - 1);
      for (const o of all) {
        if (o.status !== 'confirmed') continue; o.lines = o.jump ? null : S; const j = G.passed(o, C); o.ok = j >= 0;
        const id = [k, o.id, o.dir, C[o.breakIdx].t].join('|'), keys = []; if (o.breakIdx >= N - 3) keys.push(id); if (!o.jump && j >= N - 3) keys.push(id + '|p'); if (!keys.length) continue;
        const lv = G.safeAt(o, o.dir, o.level), st = o.jump ? `ราคาเลยเส้นเกิน ${G.points(o.jump)} แล้ว` : S ? o.ok ? `ปิดผ่าน${G.lineKind(S, lv)} ${fmt(lv)} แล้ว` : `รอปิด${o.dir > 0 ? 'เหนือ' : 'ต่ำกว่า'}${G.lineKind(S, lv)} ${fmt(lv)}` : o.ok ? `ผ่านจุดปลอดภัย ${fmt(lv)} แล้ว` : `ปลอดภัยกว่าเมื่อปิด${o.dir > 0 ? 'เหนือ' : 'ต่ำกว่า'} ${fmt(lv)}`;
        out.push({ keys, dir: o.dir, text: `${arrow(o.dir)} ${NAME[o.id]} ${n} เบรก${way(o.dir)}${o.early ? ' ก่อนรูปครบ' : ''}\nเส้นรูป ${fmt(o.level)} ${st}\nเป้า ${fmt(o.target)} จุดเสียรูป ${fmt(o.stop)}` });
      }
      if (k === '4h' || k === '1d') for (const a of G.msAlerts(G.structure(base), base[base.length - 1].c)) if (a.stage === 'hit') out.push({ keys: [k + '|ms|' + a.key], dir: a.dir, text: `${arrow(a.dir)} โครงสร้าง ${n} ${a.st}\nแนว ${fmt(a.level)}` });
    }
    return out;
  }
  /* หนึ่งรอบ คืนสถานะใหม่ (เก็บเป็นข้อความสั้นไม่เกิน 9KB) โยน error = ให้ลองใหม่รอบหน้า
     st = { hour, seen: { key: เวลา } } รอบแรกบอกว่าเชื่อมแล้ว ไม่เตือนเรื่องเก่า */
  function tick({ now, KEY = '', LINES = {}, SITE = '', get, send, st = {} }) {
    const G = root.GoldEngine, hour = Math.floor(now / HR), first = !st.seen; if (st.hour === hour) return st;
    if (!first && KEY && G.isShut(now) && G.isShut(now - HR)) return { ...st, hour };
    const A = {}, run = {}; for (const [k, , m, api] of TF) { const L = candles(get, KEY, k, api); A[k] = L.filter(c => c.t + m * HR <= now); run[k] = L.find(c => c.t <= now && c.t + m * HR > now); }
    if (!first && now - hour * HR < 20 * 6e4 && A['1h'][A['1h'].length - 1].t < (hour - 1) * HR && !(KEY && G.isShut(now - HR))) throw Error('แท่งล่าสุดยังไม่มา');
    const seen = { ...(st.seen || {}) }, E = events(A, LINES, run), fresh = E.filter(e => e.keys.some(k => !seen[k])), price = A['1h'][A['1h'].length - 1].c, src = KEY ? 'XAU/USD' : 'PAXG';
    if (first) send(`เชื่อมแจ้งเตือนทองสำเร็จ\nราคา ${src} ${fmt(price)}\nจากนี้จะเตือนเมื่อแพทเทิร์นหรือโครงสร้างเบรก ตรวจทุกครั้งที่แท่ง 1H ปิด${E.length ? `\n\nที่เพิ่งเบรกไปแล้ว\n${E.slice(0, 6).map(e => e.text).join('\n\n')}` : ''}`);
    else if (fresh.length) send(`ทองเบรก ${src} ${fmt(price)}\n\n${fresh.slice(0, 8).map(e => e.text).join('\n\n')}${fresh.length > 8 ? `\n\nและอีก ${fresh.length - 8} เรื่อง` : ''}${SITE ? '\n\n' + SITE : ''}`);
    for (const e of E) for (const k of e.keys) seen[k] = now;
    const L = Object.entries(seen).filter(([, t]) => now - t < KEEP).sort((a, b) => b[1] - a[1]).slice(0, 120);
    return { hour, seen: Object.fromEntries(L) };
  }
  root.GoldPush = { NAME, events, tick };
})(typeof window === 'undefined' ? globalThis : window);
