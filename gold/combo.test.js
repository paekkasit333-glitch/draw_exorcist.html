// รัน: node gold/combo.test.js
require('./engine.js'); require('./combo.js'); const A = require('assert'), E = globalThis.GoldCombo;
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, bar = (o, h, l, c, i) => ({ t: i * 36e5, o, h, l, c }), mk = x => x.map((v, i) => bar(...v, i));
// แนวรองห่าง 20 (แนวหลักห่าง 80) เส้นที่ 100, 120, 140
let R = E.retests(mk([[110, 111, 109, 110], [110, 126, 109, 125], [125, 128, 119, 124], [124, 125, 118, 119]]), 100, 80);
A.deepEqual(R.hit, [{}, {}, { 1: 120 }, {}]); A.equal(R.open[1].length, 0);                         // แท่ง 2 แตะแล้วยืน แท่ง 3 ปิดหลุด แนวเลิกใช้
R = E.retests(mk([[110, 111, 109, 110], [110, 126, 109, 125]]), 100, 80); A.deepEqual(R.open[1], [{ level: 120, left: 10 }]);
R = E.retests(mk([[110, 111, 109, 110], [110, 111, 97, 98], [98, 101, 95, 96]]), 100, 80); A.equal(R.hit[2][-1], 100);
R = E.retests(mk([[110, 111, 109, 110], [110, 126, 109, 125], ...Array(11).fill([125, 128, 122, 125]), [125, 126, 119, 124]]), 100, 80); A.deepEqual(R.hit[13], {});   // เกิน 10 แท่ง
const C0 = mk([[110, 111, 109, 110], [110, 126, 109, 125], [125, 128, 119, 124], [124, 126, 122, 125], [125, 260, 124, 255]]), sim = (st, any) => E.sim(C0, C0.map(() => st), E.retests(C0, 100, 80).hit, 1, 80, any);
let t = sim({ dir: 1, pat: 'flag' })[0]; A(t.i === 3 && t.entry === 124 && t.stop === 80 && t.target === 256 && t.why === 'target' && Math.abs(t.r - (132 - 124 * .00012) / 44) < 1e-9);
A.equal(sim({ dir: 1, pat: null }).length, 0); A.equal(sim({ dir: -1, pat: 'flag' }).length, 0); A.equal(sim({ dir: 0, pat: null }, true).length, 1); console.log('ok   ทะลุ รีเทส และกติกาเข้าออก');
A.deepEqual(E.closes(mk([[110, 111, 109, 110], [110, 270, 109, 265], [265, 266, 150, 170], [170, 175, 165, 172]]), 100, 80), [{}, { 1: 260 }, { '-1': 180 }, {}]);
const st = (dir, pat) => ({ dir, pat }); A.deepEqual(E.before([null, st(1, 'flag'), st(1, null), st(1, 'dt'), st(-1, 'dt'), st(-1, null)]).map(x => x.pat), [null, null, 'flag', null, null, 'dt']);
{ const P = [110, 125, 95, 105, 185, 190, 150], C = mk(P.map(c => [c, c + 1, c - 1, c])), up = st(1, 'flag'), u = undefined;      // แนวห่าง 80: 20, 100, 180, 260
  let q = E.locks(C, P.map(() => up), 100, 80); A.deepEqual(q.hit.map(h => h[1]), [u, u, u, u, 180, u, u]); A.deepEqual(q.lock, { dir: 1, level: 260 });      // ข้าม 100 ไปมาไม่นับ รอปิดเหนือ 180
  q = E.locks(C, P.map(() => st(-1, 'dt')), 100, 80); A.deepEqual(q.hit.map(h => h[-1]), [u, u, 100, u, u, u, u]); A.deepEqual(q.lock, { dir: -1, level: 100 });      // ราคาขึ้นไป 190 แนวรับที่ล็อกเลื่อนจาก 20 เป็น 100
  const D = mk([350, 170, 110, 165, 185].map(c => [c, c + 1, c - 1, c])); q = E.locks(D, D.map(() => up), 100, 80); A.equal(q.hit[4][1], undefined); A.equal(q.lock.level, 260);      // ล็อก 420 ราคาลงมา 110 แนวเลื่อนมาเป็น 260
  q = E.locks(C, [up, up, up, st(1, null), up, up, up], 100, 80); A.equal(q.hit[4][1], undefined); A.equal(q.lock.level, 260); }      // แพทเทิร์นหาย ล็อกใหม่
A.deepEqual(E.born([null, { dir: 1, pat: 'flag', hit: null }, { dir: 1, pat: 'flag', hit: 'asc' }]), [null, st(1, null), st(1, 'asc')]); A.equal(E.broke([{ status: 'forming' }]), null);
{ const v = [...Array(20).fill(10), 15, 5, null]; A.equal(E.surge(v, 20), 1.5); A(E.surge(v, 21) < 1); A.equal(E.surge(v, 22), null); A.equal(E.surge(v, 5), null);
  A.deepEqual(E.withVol(v.map(() => st(1, 'flag')), v).slice(20).map(s => s.pat), ['flag', null, null]); }
A.deepEqual(E.tally([{ r: 3 }, { r: -1 }, { r: -1 }, { r: 2 }, { r: -1 }]), { win: 2, lose: 3, sum: 2, streak: 2 }); console.log('ok   ปิดทะลุแนวหลัก และนับแพ้ชนะ');
const walk = n => { let p = 3600; return Array.from({ length: n }, (_, i) => { const o = p; let h = p, l = p; for (let j = 0; j < 40; j++) { p += (r() - .5) * 2; h = Math.max(h, p); l = Math.min(l, p); } return bar(o, h, l, p, i); }); };
const all = []; for (let k = 0; k < 8; k++) {
  const C = walk(900), f = D => E.sim(D, D.map((_, i) => i < 59 ? null : E.state(D, i)), E.retests(D, 3600, 25).hit, 60, 25), T = f(C); all.push(...T);
  const g = D => { const S = E.born(D.map((_, i) => i < 59 ? null : E.state(D, i))); return E.sim(D, E.before(S), E.locks(D, S, 3600, 25).hit, 61, 25); };
  if (!k) { A.deepEqual(g(C.slice(0, 600)), g(C).filter(x => x.j < 600)); A.deepEqual(f(C.slice(0, 600)), T.filter(x => x.j < 600)); console.log('ok   ไม่เห็นอนาคต'); }
}
const q = E.stat(all); console.log('     ราคาสุ่ม', q.n, 'ไม้', q.r.toFixed(3) + 'R ±' + q.se.toFixed(2)); A(q.n > 20 && Math.abs(q.r) < 2.5 * q.se + .05); console.log('ผ่านทั้งหมด');
