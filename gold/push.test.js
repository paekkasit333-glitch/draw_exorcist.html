// รัน: node gold/push.test.js — จำลอง Google Apps Script, Twelve Data และ Telegram แล้วรันสคริปต์ที่หน้าเว็บสร้างให้ผู้ใช้จริง
const fs = require('fs'), vm = require('vm'), A = require('assert'), H = 36e5, read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const html = read('index.html'), i = html.indexOf('const pushScript ='), j = html.indexOf("$('pff').onsubmit"), make = (key, SR) => new Function('key', 'SR', 'location', html.slice(i, j) + 'return pushScript;')(key, SR, { href: 'https://x.test/gold/index.html?a' })('123:' + 'T'.repeat(35));
// 1H: สามเหลี่ยมขาขึ้น แนวต้าน ~105 กรอบอื่นเป็นแนวเฉียง
const base = [[0, 50], [28, 78], [36, 105], [44, 87], [52, 104.6], [60, 95], [67, 105], [70, 101.5]], px = []; for (let s = 0; s < base.length - 1; s++) for (let q = base[s][0]; q < base[s + 1][0]; q++) px.push(base[s][1] + (base[s + 1][1] - base[s][1]) * (q + 1 - base[s][0]) / (base[s + 1][0] - base[s][0]));
const T0 = Date.UTC(2026, 11, 23, 12); let extra = [], now = T0, code = 0, sent = [], td = 0, tgFail = false, chats = [77], late = false;
const series = k => { const m = { '1h': 1, '4h': 4, '1day': 24, '1week': 168 }[k], ps = k === '1h' ? [...px, ...extra] : Array.from({ length: 200 }, (_, q) => 60 + q * .2), t = k === '1h' ? T0 - px.length * H : T0 - ps.length * m * H;
  return ps.map((c, q) => { const o = q ? ps[q - 1] : c; return { datetime: new Date(t + q * m * H).toISOString().slice(0, 19).replace('T', ' '), open: o, close: c, high: Math.max(o, c) + .3, low: Math.min(o, c) - .3 }; }).slice(0, late && k === '1h' ? -1 : undefined).reverse(); };
function gas(src) {
  const P = {}, T = []; class D extends Date { static now() { return now; } }
  const ctx = vm.createContext({ Date: D, console, PropertiesService: { getScriptProperties: () => ({ getProperty: k => P[k] ?? null, setProperty: (k, v) => { A(v.length < 9000, 'เกินที่เก็บ 9KB'); P[k] = v; }, deleteProperty: k => { delete P[k]; } }) },
    ScriptApp: { getProjectTriggers: () => [...T], deleteTrigger: t => T.splice(T.indexOf(t), 1), newTrigger: f => ({ timeBased: () => ({ everyMinutes: n => ({ create: () => T.push({ f, n }) }) }) }) },
    UrlFetchApp: { fetch: (url, o = {}) => ({ getContentText: () => {
      if (url.startsWith('https://x.test/gold/')) return read(url.slice(20).split('?')[0]) + (url.includes('engine') ? ';globalThis.GoldEngine.realBar=()=>true;' : '');
      if (url.includes('twelvedata')) { td++; A.equal(o.headers.Authorization, 'apikey KK'); A(!url.includes('KK')); return JSON.stringify(code ? { status: 'error', code } : { status: 'ok', values: series(new URL(url).searchParams.get('interval')) }); }
      A(url.startsWith('https://api.telegram.org/bot123:')); const b = JSON.parse(o.payload); if (url.endsWith('getUpdates')) return JSON.stringify({ ok: true, result: chats.map(id => ({ message: { chat: { id } } })) });
      if (tgFail) return '{"ok":false,"description":"x"}'; A.equal(b.chat_id, '77'); sent.push(b.text); return '{"ok":true,"result":{}}'; } }) } });
  vm.runInContext(src, ctx); return { run: f => { sent = []; td = 0; vm.runInContext(f + '()', ctx); return sent; }, P, T };
}
const g = gas(make('KK', { '4h': { base: 100, step: 24, center: true } })), ok = n => console.log('ok  ', n);
chats = []; A.throws(() => g.run('start'), /กด Start/); chats = [77]; ok('ยังไม่กด Start บอกชัด');
now = T0 + 2 * 6e4; let r = g.run('start'); A(r.length === 1 && /เชื่อมแจ้งเตือนทองสำเร็จ/.test(r[0]) && td === 4); A.deepEqual(g.T, [{ f: 'check', n: 5 }]); g.run('start'); A.equal(g.T.length, 1); ok('ติดตั้ง\n' + r[0]);
now += 5 * 6e4; A(!g.run('check').length && td === 0); ok('ชั่วโมงเดิมไม่ดึงข้อมูล');
extra = [104.2]; now = T0 + H + 2 * 6e4; late = true; A.throws(() => g.run('check'), /ยังไม่มา/); late = false; now += 5 * 6e4; A(!g.run('check').length && td === 4); ok('แท่งมาช้าลองใหม่ และยังไม่เบรกไม่เตือน');
extra = [104.2, 105.9]; now = T0 + 2 * H + 6e4; tgFail = true; A.throws(() => g.run('check')); tgFail = false; now += 5 * 6e4; r = g.run('check'); A(r.length === 1 && /เบรกขึ้น/.test(r[0]) && /รอปิดเหนือแนวรอง 106\.00/.test(r[0]), r[0]); ok('เบรก ส่งไม่ผ่านแล้วลองใหม่\n' + r[0]);
extra.push(105.8); now = T0 + 3 * H + 6e4; A(!g.run('check').length); ok('ไม่เตือนซ้ำ');
extra.push(107); now = T0 + 4 * H + 6e4; r = g.run('check'); A(r.length === 1 && /ปิดผ่านแนวรอง 106\.00 แล้ว/.test(r[0]), r[0]); ok('ปิดผ่านแนว');
code = 401; now = T0 + 5 * H + 6e4; A.throws(() => g.run('check'), /คีย์/); code = 0; now = Date.UTC(2026, 11, 26, 12); A(!g.run('check').length && td === 0); ok('คีย์ผิดบอกชัด วันหยุดไม่ดึงข้อมูล');
{ const { events } = (require('./engine.js'), require('./push.js'), globalThis.GoldPush), seq = [[0, 100], [20, 130], [30, 115], [50, 150], [60, 135], [80, 170], [90, 156], [98, 164], [99, 158], [100, 150]], z = []; for (let s = 0; s < seq.length - 1; s++) for (let q = seq[s][0]; q < seq[s + 1][0]; q++) z.push(seq[s][1] + (seq[s + 1][1] - seq[s][1]) * (q + 1 - seq[s][0]) / (seq[s + 1][0] - seq[s][0]));
  const C = z.map((c, q) => ({ t: q * 4 * H, o: q ? z[q - 1] : c, c, h: Math.max(c, q ? z[q - 1] : c) + .3, l: Math.min(c, q ? z[q - 1] : c) - .3 })), flat = Array.from({ length: 200 }, (_, q) => ({ t: q * H, o: 60 + q * .2, c: 60.2 + q * .2, h: 60.5 + q * .2, l: 59.7 + q * .2 }));
  A(events({ '1h': flat, '4h': C, '1d': flat, '1w': flat }, {}).some(e => /โครงสร้าง 4H CHoCH ลง/.test(e.text) && e.dir < 0)); ok('โครงสร้างเบรก'); }
console.log('ผ่านทั้งหมด');
