// รัน: node gold/engine.test.js — สร้างกราฟจำลองทีละรูปแล้วเช็กว่าตรวจเจอถูกตัว
require('./engine.js'); const { detect } = globalThis.GoldEngine;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// เส้นหักเป็นจุด [แท่ง, ราคา] -> แท่งเทียน
function make(kn, noise = 1) {
  const C = []; let prev = kn[0][1];
  for (let s = 0; s < kn.length - 1; s++) { const [i0, p0] = kn[s], [i1, p1] = kn[s + 1];
    for (let i = i0; i < i1; i++) { const c = p0 + (p1 - p0) * (i + 1 - i0) / (i1 - i0) + (rnd() - .5) * noise;
      C.push({ t: C.length, o: prev, c, h: Math.max(prev, c) + rnd() * noise * .5, l: Math.min(prev, c) - rnd() * noise * .5 }); prev = c; } }
  return C;
}
const flip = k => k.map(([i, p]) => [i, 200 - p]);
const cup = [[0, 130], [30, 122]]; for (let j = 0; j <= 30; j++) { const u = j / 15 - 1; cup.push([32 + j * 2, 96 + 24 * u * u]); }
const dt = [[0, 70], [30, 110], [40, 95], [50, 110.5]], tt = [[0, 70], [30, 110], [40, 97], [50, 110.5], [60, 97.3], [70, 110]], hs = [[0, 70], [30, 108], [40, 96], [52, 120], [64, 96.5], [74, 108]];
const cases = {
  dt: [dt, [54, 103], [60, 90]], tt: [tt, [74, 104], [80, 92]], hs: [hs, [78, 101], [84, 91]],
  db: [flip(dt), [54, 97], [60, 110]], tb: [flip(tt), [74, 96], [80, 108]], ihs: [flip(hs), [78, 99], [84, 109]],
  fw: [[[0, 150], [30, 120], [38, 100], [46, 112], [54, 95], [62, 104], [70, 91]], [73, 95], [80, 107]],
  rb: [cup, null, [100, 128]],
  bump: [[[0, 78], [20, 80], [30, 90], [40, 86], [48, 95], [56, 91], [68, 128]], [78, 105], [86, 88]],
  rw: [[[0, 60], [30, 90], [38, 110], [46, 98], [54, 115], [62, 106], [70, 119]], [73, 115], [80, 102]],
  diamond: [[[0, 60], [30, 104], [36, 97], [46, 114], [56, 84], [66, 107], [74, 94], [80, 101]], [82, 99], [88, 86]],
  abcd: [[[0, 115], [15, 130], [35, 90], [50, 114.7], [67, 74.8]], [71, 83], null],
  pennant: [[[0, 60], [20, 62], [32, 110], [38, 96], [44, 107], [50, 98.5], [56, 105.5]], [60, 101.8], [66, 115]],
  sym: [[[0, 95], [25, 98], [30, 118], [38, 90], [46, 112], [54, 96], [62, 107]], [65, 102], [72, 115]],
  rect: [[[0, 70], [28, 110], [36, 98], [44, 110.3], [52, 98.2], [60, 110], [66, 98]], [69, 103], [76, 116]],
  flag: [[[0, 60], [15, 62], [28, 110], [35, 98], [42, 106], [49, 94], [56, 102], [62, 90.5]], [64, 94], [74, 108]],
  desc: [[[0, 150], [28, 122], [36, 95], [44, 113], [52, 95.4], [60, 105], [67, 95]], [70, 99], [77, 87]],
  asc: [[[0, 50], [28, 78], [36, 105], [44, 87], [52, 104.6], [60, 95], [67, 105]], [70, 101], [77, 113]],
};
let fail = 0;
for (const [id, [base, form, brk]] of Object.entries(cases)) for (const [want, tail] of [['forming', form ? [form] : []], ['confirmed', id === 'abcd' ? [form] : id === 'rb' ? [brk] : [form, brk]]]) {
  if (id === 'abcd' && want === 'forming') continue;
  let ok = 0; const seen = {}; const T = 40;
  for (let r = 0; r < T; r++) { seed = 1000 + r * 77; const k = [...base, ...tail], R = detect(make(k)); const m = R.find(o => o.id === id);
    if (m && (m.status === want || (want === 'confirmed' && m.status === 'done'))) ok++; R.forEach(o => { if (o.id !== id) seen[o.id] = (seen[o.id] || 0) + 1; }); }
  if (ok < T * .8) fail++;
  console.log(ok < T * .8 ? 'FAIL' : 'ok  ', id.padEnd(8), want.padEnd(10), `${ok}/${T}`, 'อื่นที่เจอร่วม', JSON.stringify(seen));
}
// ธงต้องมีเทรนนำ: ตัวธงเดียวกัน ถ้าเป็นแค่เด้งกลางขาลง (มียอดสูงกว่าอยู่ก่อนหน้า) ต้องไม่นับ ขาลงใช้กติกาเดียวกัน
{ const f = cases.flag[0].slice(2), tail = cases.flag.slice(1), n = (head, turn) => { let c = 0; for (let r = 0; r < 40; r++) { seed = 1000 + r * 77; const k = [...head, ...f, ...tail]; if (detect(make(turn ? flip(k) : k)).some(o => o.id === 'flag' && o.dir === (turn ? -1 : 1))) c++; } return c; };
  const up = [[0, 60], [15, 62]], fall = [[0, 150], [15, 62]], v = [n(up), n(up, 1), n(fall), n(fall, 1)], ok = v[0] >= 32 && v[1] >= 32 && !v[2] && !v[3]; if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'ธงต้องมีเทรนนำ', v.join('/')); }
// ใกล้เกิด: เตือนเมื่อเหลือไม่เกิน 1 ATR ก่อนถึงเส้น
{ const px = globalThis.GoldEngine.proximity, o = { id: 'asc', status: 'forming', dir: 1, level: 100, atr: 2 }, r = { ...o, id: 'rect', both: true, alt: 90 };
  const chk = [[px(o, 97), undefined], [px(o, 99), 'near'], [px(o, 100.5), 'touch'], [px({ ...o, status: 'confirmed' }, 99), undefined], [px({ ...o, dir: -1 }, 101), 'near'],
    [px(r, 91), 'near'], [px(r, 95), undefined], [px({ ...o, id: 'abcd' }, 101), 'near'], [px({ ...o, id: 'abcd' }, 105), undefined]];
  const bad = chk.filter(([a, b]) => a?.stage !== b).length; if (bad || px(r, 91).dir !== -1) fail++; console.log(bad ? 'FAIL' : 'ok  ', 'ใกล้เกิด', chk.length - bad + '/' + chk.length); }
// ค้างรูปล่าสุด: ยอดคู่ถึงเป้าแล้วราคานิ่งยาว ปัจจุบันไม่เจอ แต่ต้องค้างไว้พร้อมผล
{ const E = globalThis.GoldEngine; seed = 9; const C = make([...cases.dt[0], [60, 76], [150, 77]]), now = detect(C), h = E.last(C), s = E.hold(h, C.slice(5), 5);
  const ok = !now.length && h?.held && ['stop', 'target', 'open', 'void'].includes(h.result) && s.start === h.start - 5 && s.when === h.when && s.result === h.result && E.hold(h, C, 200) === null;
  seed = 9; const D = make([...cases.dt[0], [60, 76], [64, 76]]), d = detect(D).find(o => o.id === 'dt'), r = d && E.hold(d, D).result;
  if (!ok || r !== 'target') fail++; console.log(ok && r === 'target' ? 'ok  ' : 'FAIL', 'ค้างรูปล่าสุด', now.length, h?.id, h?.result, r); }
// โครงสร้างตลาด: ขึ้นเป็นขั้น แล้วหลุดสวิงล่าสุดลงมา
{ const E = globalThis.GoldEngine; seed = 5; const C = make([[0, 100], [20, 130], [30, 115], [50, 150], [60, 135], [80, 170], [90, 155], [100, 166], [120, 125], [130, 140], [150, 110]]), m = E.structure(C), s = m.events.map(e => e.type + e.dir).join(' ');
  let same = true; for (let i = 60; i < C.length; i += 7) { const q = E.structure(C.slice(0, i)).events; same &&= JSON.stringify(q) === JSON.stringify(m.events.filter(e => e.i < i)); }
  const first = m.events.find(e => e.type === 'CHoCH'), al = E.msAlerts(E.structure(C.slice(0, first.i + 1)), C[first.i].c), nr = E.msAlerts({ ...m, events: [], hi: { p: 100, tm: 1 }, lo: null, atr: 4, trend: -1 }, 98.5);
  const ok = /^BOS1 BOS1 CHoCH-1 BOS-1$/.test(s) && same && m.trend === -1 && al.some(a => a.stage === 'hit' && a.type === 'CHoCH') && nr[0]?.st === 'ใกล้เกิด CHoCH ขึ้น'; if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'โครงสร้างตลาด', s, m.swings.map(x => x.label).join(' '), same); }
// แนวรับแนวต้านที่กำหนดเอง
{ const g = globalThis.GoldEngine.grid, J = JSON.stringify, eq = (a, r, s) => J(a) === J({ res: r, sup: s });
  const ok = eq(g(3600, 50, 3639.8), [3650, 3700], [3600, 3550]) && eq(g(3600, 50, 3650), [3700, 3750], [3650, 3600]) && eq(g(3600, 50, 3649.99), [3650, 3700], [3600, 3550])
    && eq(g(1000, 50, 3639.8), [3650, 3700], [3600, 3550]) && eq(g(9000, 50, 3639.8), [3650, 3700], [3600, 3550]) && eq(g(1012, 37.5, 3639.8), [3674.5, 3712], [3637, 3599.5]) && eq(g(100, .1, 3600.3), [3600.4, 3600.5], [3600.3, 3600.2]);
  if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'แนวรับแนวต้าน'); }
{ const ok = JSON.stringify(globalThis.GoldEngine.minors(3600, 100, 3500, 3700)) === '[3525,3550,3575,3625,3650,3675]'; if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'แนวรอง'); }
{ const H = 36e5, mk = a => a.map(([o, c], i) => ({ t: i * H, o, c, h: Math.max(o, c), l: Math.min(o, c) })), V = a => globalThis.GoldEngine.volume(mk(a)).join();
  const gap = mk([[100, 106], [106, 112]]); gap[1].t += 40 * H;
  const T = [['ขึ้น 2 แท่ง 12', V([[100, 106], [106, 112]]), '0,1'], ['ลง 2 แท่ง 12', V([[112, 106], [106, 100]]), '0,-1'], ['พอดี 10 ไม่นับ', V([[100, 105], [105, 110]]), '0,0'], ['คนละทาง', V([[100, 130], [130, 129]]), '0,0'],
    ['แท่งเดียวแรงแต่แท่งสองไม่ขยับ', V([[100, 130], [130, 130]]), '0,0'], ['ต่อเนื่อง 3 แท่ง', V([[100, 106], [106, 112], [112, 118]]), '0,1,1'], ['ข้ามสุดสัปดาห์', globalThis.GoldEngine.volume(gap).join(), '0,0']];
  for (const [n, got, want] of T) { if (got !== want) fail++; console.log(got === want ? 'ok  ' : 'FAIL', 'วอลุ่ม', n, got === want ? '' : got); } }
// ราคาสุ่มล้วน: ดูว่าเจอเกินจริงแค่ไหน
seed = 42; let hits = 0; const by = {}; const R = 400;
for (let r = 0; r < R; r++) { let p = 1000; const C = []; for (let i = 0; i < 300; i++) { const o = p; let h = o, l = o; for (let k = 0; k < 8; k++) { p += (rnd() + rnd() + rnd() - 1.5) * 2; h = Math.max(h, p); l = Math.min(l, p); } C.push({ t: i, o, h, l, c: p }); }
  for (const o of detect(C)) { hits++; by[o.id] = (by[o.id] || 0) + 1; for (const v of [o.level, o.stop, o.target]) if (!Number.isFinite(v)) { fail++; console.log('NaN', o.id); }
    if (o.status !== 'done' && (Math.sign(o.target - o.level) !== o.dir || Math.sign(o.stop - o.level) !== -o.dir)) { fail++; console.log('FAIL stop/target ผิดฝั่ง', o.id, o.dir, o.level, o.stop, o.target); } } }
console.log('ราคาสุ่ม: เฉลี่ย', (hits / R).toFixed(2), 'แพทเทิร์น/กราฟ', JSON.stringify(by));
// รูปที่ยังไม่สมบูรณ์: ยอดที่สองยังวิ่งอยู่ ต้องเจอพร้อมจุดเบรก และหายเมื่อปิดทะลุจุดเบรก
{ const { partial, breaks } = globalThis.GoldEngine, w = [[0, 1000], [20, 1000], [40, 1060], [55, 1030], [69, 1058]], C = [];
  for (let s = 1; s < w.length; s++) for (let i = w[s - 1][0]; i < w[s][0]; i++) { const f = j => w[s - 1][1] + (w[s][1] - w[s - 1][1]) * (j - w[s - 1][0]) / (w[s][0] - w[s - 1][0]), o = f(i), c = f(i + 1); C.push({ t: i, o, c, h: Math.max(o, c) + 1, l: Math.min(o, c) - 1 }); }
  const P = partial(C), d = P.find(o => o.id === 'dt'), b = d && breaks(d); if (!d || d.status !== 'partial' || b[0].dir !== -1 || Math.abs(b[0].level - 1029) > 1.5 || detect(C).some(o => o.id === 'dt') || partial(C, ['dt']).some(o => o.id === 'dt')) { fail++; console.log('FAIL ยอดคู่ไม่สมบูรณ์', JSON.stringify(P.map(o => [o.id, o.level]))); }
  if (partial([...C, { t: 69, o: 1057, h: 1058, l: 1019, c: 1020 }]).some(o => o.id === 'dt')) { fail++; console.log('FAIL เบรกแล้วยังค้าง'); }
  const E = globalThis.GoldEngine.early([...C, { t: 69, o: 1057, h: 1058, l: 1019, c: 1020 }]).find(o => o.id === 'dt'); if (!E || E.dir !== -1 || E.breakIdx !== C.length || !(E.stop > E.level && E.target < E.level)) { fail++; console.log('FAIL เบรกก่อนรูปครบ', E); } }
// LQ: ยอดเท่ากันรวมเป็นกองเดียว ไส้ทะลุแล้วปิดกลับ = กวาด ปิดทะลุ = เบรก ไม่ใช่กวาด
{ // Center Line: ยอด 130 รู้หลังปิด 2 แท่ง แล้วก้น 100 ดึงเส้นลง 1 ใน 3 เป็น 120 แท่งที่เพิ่มมาทีหลังไม่เปลี่ยนค่าเดิม
  const { centerLine } = globalThis.GoldEngine, C = [110, 120, 130, 120, 110, 101, 105, 110, 115].map(p => ({ h: p, l: p - 1 })), v = centerLine(C), good = v.slice(0, 4).every(x => x === null) && v.slice(4).join() === '130,130,130,120,120' && centerLine(C.slice(0, 7)).join() === v.slice(0, 7).join();
  if (!good) fail++; console.log(good ? 'ok  ' : 'FAIL', 'Center Line', v.join()); }
{ // SuperTrend: ขาขึ้นเส้นอยู่ใต้ราคาและไม่ถอยลง ขาลงกลับกัน เปลี่ยนสีเมื่อปิดทะลุเท่านั้น แท่งที่เพิ่มมาทีหลังไม่เปลี่ยนค่าเดิม
  const { superTrend } = globalThis.GoldEngine, P = Array.from({ length: 160 }, (_, i) => (i < 80 ? 100 + i : 260 - i) + 3 * Math.sin(i)), C = P.map((c, i) => { const o = P[i - 1] ?? c; return { o, c, h: Math.max(o, c) + .5, l: Math.min(o, c) - .5 }; }), S = superTrend(C);
  const good = S[0] === null && S[70].dir === 1 && S[150].dir === -1 && S.every((s, i) => !s || !S[i - 1] || (s.dir === S[i - 1].dir ? s.dir * (s.v - S[i - 1].v) >= 0 && s.dir * (C[i].c - S[i - 1].v) >= 0 : s.dir * (C[i].c - S[i - 1].v) > 0)) && JSON.stringify(superTrend(C.slice(0, 100))) === JSON.stringify(S.slice(0, 100));
  if (!good) fail++; console.log(good ? 'ok  ' : 'FAIL', 'SuperTrend', S.filter((s, i) => s && S[i - 1] && s.dir !== S[i - 1].dir).length); }
{ const { liquidity } = globalThis.GoldEngine, b = (o, c, h = Math.max(o, c) + .2, l = Math.min(o, c) - .2) => ({ o, c, h, l }), T = [[0, 100], [16, 100.5], [24, 112], [32, 101], [40, 111.9], [48, 103]], z = [];
  for (let s = 0; s < T.length - 1; s++) for (let q = T[s][0]; q < T[s + 1][0]; q++) { const f = k => T[s][1] + (T[s + 1][1] - T[s][1]) * (k - T[s][0]) / (T[s + 1][0] - T[s][0]); z.push(b(f(q), f(q + 1))); }
  const go = (...x) => liquidity([...z, ...x].map((c, t) => ({ ...c, t }))), a = go(), s = go(b(103, 108), b(108, 111, 113)), k = go(b(103, 108), b(108, 114));
  const ok = a.hi.length === 1 && a.hi[0].n === 2 && Math.abs(a.hi[0].p - 112.2) < .01 && a.sweeps.length === 0 && s.sweeps.length === 1 && s.sweeps[0].dir === -1 && s.sweeps[0].n === 2 && s.sweeps[0].i === 49 && s.hi.length === 0 && k.sweeps.length === 0 && k.hi.length === 0;
  if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'LQ กอง กวาด เบรก', ok ? '' : JSON.stringify([a, s, k])); }
// แนวยืนยัน: เบรกลงต้องปิดต่ำกว่าแนวถัดลงไป เบรกขึ้นต้องปิดเหนือแนวถัดขึ้นไป (นับแนวรอง ช่องละ step/4)
{ const { nextLine, passed, stName, chance } = globalThis.GoldEngine, L = { base: 3600, step: 50 }, o = { id: 'dt', status: 'confirmed', dir: -1, level: 3585, stop: 3610, atr: 10, breakIdx: 0, lines: L }, c = (...a) => a.map(x => ({ c: x }));
  const ok = nextLine(L, -1, 3585) === 3575 && nextLine(L, 1, 3585) === 3587.5 && nextLine(L, -1, 3575) === 3575 && passed(o, c(3582, 3576, 3574)) === 2 && passed(o, c(3582, 3611, 3574)) === -1 && passed(o, c(...Array(26).fill(3580), 3570)) === -1
    && stName(o) === 'เบรกลงแล้ว รอปิดต่ำกว่าแนวรอง 3,575.00' && globalThis.GoldEngine.lineKind(L, 3550) === 'แนวหลัก' && stName({ ...o, ok: true }) === 'เบรกลงแล้ว ผ่านแนวแล้ว' && chance({ ...o, status: 'forming', score: 60 }, 3590).safe === 3575; if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', 'แนวยืนยันการเบรก'); }
// โอกาสและจุดปลอดภัย
{ const { chance, outlook, passed } = globalThis.GoldEngine, o = { id: 'dt', status: 'forming', dir: -1, level: 90, stop: 110, atr: 4, score: 60 }, near = chance(o, 92), far = chance(o, 108), ok = (v, n) => { if (!v) { fail++; console.log('FAIL', n); } };
  ok(near.p > 0.8 && far.p < 0.2 && near.safe === 88, 'ใกล้จุดเบรกต้องโอกาสสูงกว่า'); ok(chance(o, 92, [-1, -1, -1]).p > near.p && chance(o, 92, [1, 1, 1]).p < near.p, 'ตามโครงสร้างต้องสูงกว่า');
  const b = { ...o, id: 'sym', both: true, alt: 110 }, u = chance(b, 108); ok(u.dir === 1 && u.level === 110 && u.p > 0.5, 'สองทาง เลือกฝั่งที่ใกล้'); ok(chance(o, 89) === null && chance({ ...o, id: 'abcd' }, 92) === null, 'เลยเส้นแล้ว');
  const z = outlook([{ o, k: 'a', T: [] }, { o: { ...o, level: 87 }, k: 'b', T: [] }, { o: { ...o, dir: 1, level: 120, stop: 80 }, k: 'c', T: [] }], 92); ok(z.top.k === 'a' && z.near.length === 1 && z.top.safe < 87 && z.dn === 2 && z.up === 1, 'รวมกรอบ'); ok(outlook([], 1) === null, 'ว่าง');
  const c = { ...o, status: 'confirmed', breakIdx: 0 }; ok(passed(c, [{ c: 89 }, { c: 87 }]) === 1 && passed(c, [{ c: 89 }, { c: 93 }, { c: 80 }]) === -1, 'ผ่านจุดปลอดภัย'); }
{ // กติกา 4H: ราคาเลยเส้นรูปเกิน 700 จุดคือเบรก ไม่รอปิดแท่ง
  const ok = (v, n) => { if (!v) fail++; console.log(v ? 'ok  ' : 'FAIL', n); }, { strike, passed, breaks, JUMP, safeAt, stName } = globalThis.GoldEngine, J = JUMP['4h'], C = Array.from({ length: 5 }, (_, t) => ({ t, o: 100, h: 101, l: 99, c: 100 }));
  const o = () => ({ id: 'sym', status: 'forming', dir: 1, level: 110, stop: 90, target: 130, both: true, alt: 95, atr: 5, end: 3, pts: [], jump: J, lines: { base: 100, step: 20 } }), bar = (l, h) => ({ t: 5, o: 105, h, l, c: 105 });
  let q = o(); ok(J === 7 && !strike(q, bar(104, 117), 5) && q.status === 'forming', '4H เลยเส้น 700 พอดียังไม่เบรก'); ok(strike(q, bar(104, 117.01), 5) && q.status === 'confirmed' && q.dir === 1 && q.breakIdx === 5 && passed(q, C) === 5 && !breaks(q).length && stName(q) === 'เบรกขึ้นแล้ว', '4H เกิน 700 เบรกทันที');
  ok(!strike(q, bar(80, 105), 5) && q.dir === 1, '4H เบรกแล้วค้าง'); q = o(); ok(strike(q, bar(87.9, 105), 5) && q.dir === -1 && q.stop === 110 && q.target === 75, '4H ออกอีกฝั่ง'); ok(safeAt(o(), 1, 110) === 117 && safeAt({ ...o(), jump: 0 }, 1, 110) === 110, '4H ไม่ใช้แนวผู้ใช้');
  q = { ...o(), jump: 0 }; ok(!strike(q, bar(50, 200), 5), 'กรอบอื่นรอปิดแท่ง'); q = { ...o(), status: 'partial' }; ok(strike(q, bar(104, 118), 5) && q.early === true, '4H รูปยังไม่ครบก็นับ'); }
{ const { isShut, realBar } = globalThis.GoldEngine, u = (...a) => Date.UTC(...a), T = [[isShut(u(2027, 0, 1, 10)), true], [isShut(u(2026, 11, 31, 21, 55)), false], [isShut(u(2026, 11, 31, 22)), true], [isShut(u(2026, 11, 25, 12)), true], [isShut(u(2026, 11, 24, 12)), false], [isShut(u(2027, 0, 3, 23)), false], [realBar(u(2026, 11, 31, 20), '4h'), true], [realBar(u(2027, 0, 1, 4), '4h'), false], [realBar(u(2027, 0, 1), '1d'), false], [realBar(u(2026, 11, 31), '1d'), true]];
  const bad = T.findIndex(([a, b]) => a !== b); console.log(bad < 0 ? 'ok   วันหยุด 25 ธ.ค. และ 1 ม.ค.' : 'FAIL วันหยุดข้อ ' + bad); if (bad >= 0) fail++; }
console.log(fail ? `ไม่ผ่าน ${fail}` : 'ผ่านทั้งหมด'); process.exit(fail ? 1 : 0);
