// รัน: node gold/bot.test.js — จำลอง Telegram และ Twelve Data แล้วเดินเวลาทีละรอบ
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gold-')), H = 36e5, T0 = Date.UTC(2026, 11, 23, 12);
Object.assign(process.env, { TELEGRAM_BOT_TOKEN: 'T', TELEGRAM_CHAT_ID: '1', TWELVEDATA_KEY: 'K', STATE_FILE: path.join(dir, 's.json') });
let extra = [], calls = [], td = 0, fail = null, lost = false;
// 1H: สามเหลี่ยมขาขึ้น แนวต้าน ~105  กรอบอื่น: ราคานิ่งเป็นแนวเฉียง ไม่มีรูป
const base = [[0, 50], [28, 78], [36, 105], [44, 87], [52, 104.6], [60, 95], [67, 105], [70, 101.5]], px = [];
for (let s = 0; s < base.length - 1; s++) for (let i = base[s][0]; i < base[s + 1][0]; i++) px.push(base[s][1] + (base[s + 1][1] - base[s][1]) * (i + 1 - base[s][0]) / (base[s + 1][0] - base[s][0]));
function series(k) {
  const m = { '1h': 1, '4h': 4, '1day': 24, '1week': 168 }[k], ps = k === '1h' ? [...px, ...extra] : Array.from({ length: 200 }, (_, i) => 60 + i * .2);
  const start = k === '1h' ? T0 - px.length * H : T0 - ps.length * m * H; let t = start; const out = [];
  ps.forEach((c, i) => { const o = i ? ps[i - 1] : c; out.push({ datetime: new Date(start + i * m * H).toISOString().slice(0, 19).replace('T', ' '), open: o, close: c, high: Math.max(o, c) + .3, low: Math.min(o, c) - .3 }); });
  return out.reverse();
}
global.fetch = async (url, o = {}) => ({ json: async () => {
  if (url.includes('twelvedata')) { td++; assert(!url.includes('K&') && o.headers.Authorization === 'apikey K'); return fail ? { status: 'error', code: fail } : { status: 'ok', values: series(new URL(url).searchParams.get('interval')) }; }
  const method = url.split('/').pop(), b = JSON.parse(o.body); calls.push({ method, ...b });
  if (method === 'editMessageText' && lost) { lost = false; return { ok: false, description: 'Bad Request: message to edit not found' }; }
  if (method === 'getUpdates') return { ok: true, result: [{ message: { chat: { id: 77 } } }] };
  return { ok: true, result: { message_id: 5 } };
} });
require('./engine.js'); globalThis.GoldEngine.realBar = () => true;            // ข้อมูลจำลองคร่อมวันหยุด
const { main } = require('./bot.js'), run = async t => { calls = []; const n = td; await main(t); return { sent: calls.filter(c => c.method === 'sendMessage'), edit: calls.filter(c => c.method === 'editMessageText'), td: td - n }; };
(async () => {
  let r = await run(T0 + 2 * 6e4); assert(r.sent.length === 1 && r.td === 4 && /สามเหลี่ยมขาขึ้น 1H/.test(r.sent[0].text)); console.log('ok   รอบแรกส่งสถานะข้อความเดียว\n' + r.sent[0].text);
  r = await run(T0 + 17 * 6e4); assert(!r.sent.length && r.edit.length === 1 && r.td === 1); console.log('ok   รอบถัดไปแก้ข้อความเดิม ดึง 1 ครั้ง');
  extra = [104.2]; r = await run(T0 + 32 * 6e4); assert(r.sent.length === 1 && /ใกล้เกิด/.test(r.sent[0].text)); console.log('ok   ใกล้เกิด\n' + r.sent[0].text);
  r = await run(T0 + 47 * 6e4); assert(!r.sent.length); console.log('ok   ไม่เตือนซ้ำ');
  extra = [107]; r = await run(T0 + 62 * 6e4); assert(r.sent.some(s => /^เกิดแล้ว/.test(s.text) && /เบรกขึ้นแล้ว/.test(s.text)) && r.td === 4); console.log('ok   เบรก\n' + r.sent[0].text);
  fail = 429; r = await run(T0 + 77 * 6e4); assert(!r.sent.length && /โควตา/.test(r.edit[0].text)); console.log('ok   โควตาหมดใช้ข้อมูลเดิม');
  fail = 401; await assert.rejects(run(T0 + 92 * 6e4), /คีย์/); fail = null; console.log('ok   คีย์ผิดแจ้งชัด');
  lost = true; r = await run(T0 + 107 * 6e4); assert(r.sent.length === 1 && r.sent[0].disable_notification); console.log('ok   ข้อความสถานะถูกลบ สร้างใหม่');
  r = await run(Date.UTC(2026, 11, 26, 12)); assert(r.td === 0 && /ตลาดปิด/.test(r.edit[0].text)); console.log('ok   วันหยุดไม่ใช้โควตา');
  { const seq = [[0, 100], [20, 130], [30, 115], [50, 150], [60, 135], [80, 170], [90, 156], [98, 164]], zz = []; for (let s = 0; s < seq.length - 1; s++) for (let i = seq[s][0]; i < seq[s + 1][0]; i++) zz.push(seq[s][1] + (seq[s + 1][1] - seq[s][1]) * (i + 1 - seq[s][0]) / (seq[s + 1][0] - seq[s][0]));
    const T = Date.UTC(2026, 11, 22), put = (ps, now) => { const st = JSON.parse(fs.readFileSync(process.env.STATE_FILE)); st.cache['4h'] = { at: now, C: ps.map((c, i) => ({ t: now - (ps.length - i) * 4 * H, o: i ? ps[i - 1] : c, c, h: Math.max(c, i ? ps[i - 1] : c) + .3, l: Math.min(c, i ? ps[i - 1] : c) - .3 })) }; fs.writeFileSync(process.env.STATE_FILE, JSON.stringify(st)); };
    put(zz, T); await run(T + 1000); put([...zz, 158, 150], T + 8 * H); r = await run(T + 8 * H + 1000); const m = r.sent.filter(s => /โครงสร้างตลาด/.test(s.text)); assert(m.some(s => /CHoCH ลง/.test(s.text) && /^เกิดแล้ว/.test(s.text)), JSON.stringify(r.sent)); console.log('ok   โครงสร้างตลาด\n' + m[0].text);
    r = await run(T + 8 * H + 9e5); assert(!r.sent.some(s => /CHoCH/.test(s.text)) && /4H: ขาลง/.test(r.edit[0].text)); console.log('ok   ไม่เตือนโครงสร้างซ้ำ'); }
  delete process.env.TELEGRAM_CHAT_ID; delete require.cache[require.resolve('./bot.js')]; calls = [];
  await assert.rejects(require('./bot.js').main(), /ส่ง Chat ID/); assert(calls[1].chat_id === 77); console.log('ok   บอก Chat ID ทาง Telegram'); console.log('ผ่านทั้งหมด');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
