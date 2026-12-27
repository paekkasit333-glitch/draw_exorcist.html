/* ทดสอบย้อนหลังแบบเดินหน้าทีละแท่ง ใช้ตัวตรวจจับ หน้าต่าง 400 แท่ง และกติกาไม่เตือนซ้ำเดียวกับของจริง
   ดึงข้อมูล: TWELVEDATA_KEY=... node gold/backtest.js fetch <โฟลเดอร์>
   ทดสอบ:   node gold/backtest.js run <โฟลเดอร์> <1h|4h|1d|1w>   (ผลเป็น JSON ใน <โฟลเดอร์>/result-<tf>.json)
   สรุปขึ้นเว็บ: node gold/backtest.js report <โฟลเดอร์> */
'use strict';
const fs = require('fs'), path = require('path'); require('./engine.js');
const { detect, proximity, realBar } = globalThis.GoldEngine;
const API = { '1h': ['1h', 4], '4h': ['4h', 2], '1d': ['1day', 1], '1w': ['1week', 1] };   // [ชื่อ interval, จำนวนหน้า หน้าละ 5000 แท่ง]
const COST = +(process.env.COST || 0.00012), LATE = +(process.env.LATE || 0), WIN = 400;                                  // สเปรดรวมต่อไม้ เป็นสัดส่วนของราคา (ราว $0.43 ที่ทอง 3,600)

async function fetchAll(dir) {
  for (const [k, [api, pages]] of Object.entries(API)) {
    const m = new Map(); let end = '';
    for (let p = 0; p < pages; p++) {
      const j = await (await fetch(`https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${api}&outputsize=5000&timezone=UTC${end && '&end_date=' + encodeURIComponent(end)}`, { headers: { Authorization: 'apikey ' + process.env.TWELVEDATA_KEY } })).json();
      if (j.status !== 'ok') { console.error(k, j.code, (j.message || '').slice(0, 120)); break; }
      for (const v of j.values) { const t = Date.parse(v.datetime.replace(' ', 'T') + (v.datetime.length > 10 ? 'Z' : 'T00:00:00Z')); if (realBar(t, k)) m.set(t, { t, o: +v.open, h: +v.high, l: +v.low, c: +v.close }); }
      end = j.values.at(-1).datetime;
    }
    const C = [...m.values()].sort((a, b) => a.t - b.t); fs.writeFileSync(path.join(dir, k + '.json'), JSON.stringify(C));
    console.log(k, C.length, new Date(C[0].t).toISOString().slice(0, 10), new Date(C.at(-1).t).toISOString().slice(0, 10));
  }
}

// เข้าที่ราคาเปิดแท่งถัดไป ถ้าแท่งเดียวแตะทั้งเป้าและหยุด นับว่าโดนหยุดก่อน หมดเวลาแล้วปิดที่ราคาปิด
function trade(C, i, dir, stop, target, hold) {
  const e = C[i + 1]; if (!e) return null;
  const risk = dir * (e.o - stop); if (risk <= 0 || dir * (target - e.o) <= 0) return null;
  const end = Math.min(C.length - 1, i + hold);
  for (let j = i + 1; j <= end; j++) {
    const b = C[j], bad = dir > 0 ? b.l : b.h, good = dir > 0 ? b.h : b.l; let x = null, why;
    if (dir * (bad - stop) <= 0) { x = dir * (b.o - stop) < 0 ? b.o : stop; why = 'stop'; }
    else if (dir * (good - target) >= 0) { x = dir * (b.o - target) > 0 ? b.o : target; why = 'target'; }
    else if (j === i + hold) { x = b.c; why = 'time'; }
    if (x != null) return { r: (dir * (x - e.o) - COST * e.o) / risk, why, bars: j - i, risk, rr: dir * (target - e.o) / risk };
  }
  return null;
}
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function run(C) {
  const trades = [], nears = [], seen = {};
  for (let i = WIN - 1; i < C.length - 1; i++) {
    const off = i - WIN + 1, found = detect(C.slice(off, i + 1));
    for (const o of found) {
      if (o.status === 'done') continue;
      const px = proximity(o, C[i].c), stage = px ? 'near' : o.status === 'confirmed' ? 'hit' : null; if (!stage) continue;
      const key = o.id + stage, fresh = seen[key] == null || i - seen[key] > 3; seen[key] = i; if (!fresh) continue;
      const width = o.end - o.start;
      if (stage === 'near') { nears.push({ i, id: o.id, hold: Math.max(8, Math.round(width * .6)), hit: false }); continue; }
      for (const n of nears) if (n.id === o.id && i > n.i && i - n.i <= n.hold) n.hit = true;
      const hold = Math.max(20, width * 2), t = trade(C, i + LATE, o.dir, o.stop, o.target, hold); if (!t) continue;
      // กลุ่มเทียบ: ทิศ ระยะหยุด/เป้า (เทียบเป็น %) และเวลาถือเท่ากัน แต่เข้าเวลาสุ่ม
      const e = C[i + 1].o, ds = (e - o.stop) / e, dt = (o.target - e) / e; let s = 0, n = 0;
      for (let k = 0; k < 40; k++) { const q = WIN + Math.floor(rnd() * (C.length - WIN - 2)), p = C[q + 1].o, b = trade(C, q, o.dir, p * (1 - ds), p * (1 + dt), hold); if (b) { s += b.r; n++; } }
      trades.push({ id: o.id, t: C[i].t, dir: o.dir, score: o.score, base: n ? s / n : 0, ...t });
    }
  }
  return { bars: C.length, from: C[WIN].t, to: C.at(-1).t, trades, nears: nears.map(n => ({ id: n.id, hit: n.hit })) };
}
// สรุปผล ช่วงเชื่อมั่น 95% สุ่มซ้ำทั้งเดือน เพราะไม้ในช่วงเดียวกันไม่เป็นอิสระต่อกัน
function stat(T) {
  const n = T.length; if (!n) return { n: 0 };
  const avg = f => T.reduce((s, t) => s + f(t), 0) / n, g = {};
  for (const t of T) { const m = t.tf[1] + new Date(t.t).toISOString().slice(0, 7); (g[m] ??= [0, 0]); g[m][0] += t.r - t.base; g[m][1]++; }
  const G = Object.values(g), B = []; for (let b = 0; b < 2000; b++) { let s = 0, c = 0; for (let i = 0; i < G.length; i++) { const x = G[Math.floor(rnd() * G.length)]; s += x[0]; c += x[1]; } B.push(s / c); }
  B.sort((a, b) => a - b); const r = v => Math.round(v * 1000) / 1000;
  return { n, win: r(avg(t => t.r > 0)), r: r(avg(t => t.r)), base: r(avg(t => t.base)), edge: r(avg(t => t.r - t.base)), lo: r(B[50]), hi: r(B[1949]) };
}
function report(dir) {
  const out = { tf: {}, id: {}, cell: {} }; let all = [], near = [];
  for (const tf of Object.keys(API)) {
    const R = JSON.parse(fs.readFileSync(path.join(dir, `result-${tf}.json`))), T = R.trades.map(t => ({ ...t, tf })), h = T.length >> 1; all = all.concat(T); near = near.concat(R.nears);
    out.tf[tf] = { ...stat(T), from: R.from, to: R.to, h1: stat(T.slice(0, h)).edge, h2: stat(T.slice(h)).edge, near: R.nears.length, nearHit: Math.round(R.nears.filter(x => x.hit).length / R.nears.length * 1000) / 1000 };
    for (const id of new Set(T.map(t => t.id))) { const s = stat(T.filter(t => t.id === id)); out.cell[tf + '|' + id] = { n: s.n, win: s.win, r: s.r, base: s.base }; }
  }
  for (const id of new Set(all.map(t => t.id))) out.id[id] = stat(all.filter(t => t.id === id));
  out.all = { ...stat(all), near: near.length, nearHit: Math.round(near.filter(x => x.hit).length / near.length * 1000) / 1000 }; return out;
}
if (require.main === module) {
  const [, , cmd, dir, tf] = process.argv;
  if (cmd === 'fetch') fetchAll(dir);
  else if (cmd === 'report') fs.writeFileSync(path.join(__dirname, 'backtest-data.js'), '/* สร้างโดย gold/backtest.js report */\nwindow.GOLD_BACKTEST = ' + JSON.stringify(report(dir)) + ';\n');
  else { const r = run(JSON.parse(fs.readFileSync(path.join(dir, tf + '.json')))); fs.writeFileSync(path.join(dir, `result-${tf}.json`), JSON.stringify(r)); console.log(tf, r.bars, 'แท่ง', r.trades.length, 'ไม้'); }
}
module.exports = { run, trade, report };
