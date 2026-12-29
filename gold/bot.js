/* บอตแจ้งเตือนแพทเทิร์นทองเข้า Telegram รันครั้งละรอบ (GitHub Actions เรียกทุก 15 นาที)
   - เรื่องใหม่ (ใกล้เกิด / เบรกแล้ว) ส่งเป็นข้อความใหม่ มีเสียงเตือน
   - สถานะล่าสุดแก้ในข้อความเดิม ไม่ส่งซ้ำทุกรอบ
   ตัวแปร: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TWELVEDATA_KEY (ไม่ใส่จะใช้ราคา PAXG) */
'use strict';
const fs = require('fs'); require('./engine.js');
const { detect, strike, JUMP, proximity, side, trends, structure, msAlerts, msName, stName, isShut, realBar } = globalThis.GoldEngine;
const { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: CHAT, TWELVEDATA_KEY: KEY } = process.env;
const TG = process.env.TELEGRAM_API || 'https://api.telegram.org', FILE = process.env.STATE_FILE || 'state/gold.json';
const TF = [['1h', '1H', 60, '1h'], ['4h', '4H', 240, '4h'], ['1d', 'D', 1440, '1day'], ['1w', 'W', 10080, '1week']];
const NAME = { dt: 'ยอดเขาสองยอด', tt: 'ยอดเขาสามยอด', hs: 'หัวและไหล่', db: 'ก้นสองยอด', tb: 'ก้นสามยอด', ihs: 'หัวและไหล่กลับหัว', fw: 'ลิ่มขาลง', rb: 'ก้นโค้งมน',
  bump: 'พุ่งขึ้นแล้วกลับตัว', rw: 'ลิ่มขาขึ้น', diamond: 'เพชร', abcd: 'ABCD', pennant: 'ธงสามเหลี่ยมขาขึ้น', sym: 'สามเหลี่ยมสมมาตร', rect: 'สี่เหลี่ยมผืนผ้า', flag: 'ธง', desc: 'สามเหลี่ยมขาลง', asc: 'สามเหลี่ยมขาขึ้น' };
const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = t => new Date(t).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function getJSON(url, opt) { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(15000) }); return r.json(); }
async function tg(method, body) {
  let j; try { j = await getJSON(`${TG}/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw Error(`ติดต่อ Telegram ไม่ได้ (${method})`); }                 // ไม่พิมพ์ URL เพราะมี token
  if (!j.ok) throw Object.assign(Error(`Telegram ${method}: ${j.description}`), { desc: j.description || '' });
  return j.result;
}
const rows = a => { const C = a.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] })); if (C.length < 40 || C.some(c => !(c.l > 0 && c.h >= c.l && c.t > 0))) throw Error('ข้อมูลราคาไม่ครบ'); return C; };
async function candles(k, api) {
  if (!KEY) return rows(await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=${k}&limit=400`));
  let j; try { j = await getJSON(`https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${api}&outputsize=400&timezone=UTC`, { headers: { Authorization: `apikey ${KEY}` } }); }
  catch { throw Error('ติดต่อ Twelve Data ไม่ได้'); }
  if (j.status !== 'ok') throw Object.assign(Error(j.code === 401 ? 'คีย์ Twelve Data ไม่ถูกต้อง' : j.code === 429 ? 'โควตา Twelve Data ครบแล้ว' : 'Twelve Data ตอบผิดพลาด ' + j.code), { code: j.code });
  return rows(j.values.map(v => [Date.parse(v.datetime.replace(' ', 'T') + (v.datetime.length > 10 ? 'Z' : 'T00:00:00Z')), v.open, v.high, v.low, v.close]).reverse().filter(r => realBar(r[0], k)));
}

// 1H ดึงทุกรอบ กรอบใหญ่ดึงชั่วโมงละครั้ง รวมราว 170 ครั้ง/วัน เหลือโควตาให้หน้าเว็บ
async function refresh(st, now) {
  const src = KEY ? 'XAU/USD' : 'PAXG'; if (st.src !== src) { st.src = src; st.cache = {}; st.seen = {}; st.started = false; }
  let err = null; const closed = KEY && isShut(now) && isShut(now - 36e5);       // เผื่อ 1 ชม. ให้เก็บแท่งสุดท้ายก่อนตลาดปิด
  for (const [k, , , api] of TF) {
    const c = st.cache[k], sameHour = c && Math.floor(now / 36e5) === Math.floor(c.at / 36e5);
    if (c && (closed || (k !== '1h' && sameHour))) continue;
    try { st.cache[k] = { at: now, C: await candles(k, api) }; } catch (e) { if (!c || e.code === 401) throw e; err = e.message; }
  }
  return err;
}
function scan(st, now) {
  const price = st.cache['1h'].C.at(-1).c, out = [];
  for (const [k, n, m] of TF) for (const o of detect(st.cache[k].C.filter(c => c.t + m * 6e4 <= now), JUMP[k])) {
    const run = st.cache[k].C.at(-1); if (run.t + m * 6e4 > now) strike(o, run, st.cache[k].C.length - 1);
    if (o.status === 'done') continue; o.px = proximity(o, price); out.push({ k, n, m, o });
  }
  const ms = [['4h', '4H', 240], ['1d', 'D', 1440]].map(([k, n, m]) => { const s = structure(st.cache[k].C.filter(c => c.t + m * 6e4 <= now)); return { k, n, s, al: msAlerts(s, price) }; });
  const dir = k => structure(st.cache[k].C.filter(c => c.t + (k === '1h' ? 60 : 240) * 6e4 <= now)).trend;
  return { price, out, ms, t1: dir('1h'), t4: dir('4h') };
}
function detail({ k, n, o }, { price, t1, t4 }) {
  const two = k === '1h' || k === '4h', L = [`${two ? `<b>${side(o)}</b> ` : ''}<b>${NAME[o.id]}</b> กรอบ ${n}`, `${stName(o)}`];
  if (o.px) L.push(o.px.gap > 0 ? `เหลืออีก ${fmt(o.px.gap)} ถึงเส้น ${fmt(o.px.level)}` : `ราคาเลยเส้น ${fmt(o.px.level)} แล้ว`);
  else L.push(`${o.id === 'abcd' ? 'จุด D' : 'เบรกที่'} ${fmt(o.level)}`);
  if (!o.px || o.px.dir === o.dir) L.push(`เป้าหมายตามรูป ${fmt(o.target)}`, `จุดหยุดขาดทุน ${fmt(o.stop)}`);
  if (two) L.push(trends(o.px ? o.px.dir : o.dir, t1, t4));
  return [...L, `ราคาตอนนี้ ${fmt(price)}`, `ความชัดเจนของรูป ${o.score}%`].join('\n');
}
function summary({ price, out, ms }, st, now, err) {
  const row = x => `• ${NAME[x.o.id]} ${x.n}: ${stName(x.o)}${x.o.px || x.o.status === 'forming' ? ` (เส้น ${fmt((x.o.px || x.o).level)})` : ''}`;
  const part = (t, a) => a.length ? `\n<b>${t}</b>\n${a.map(row).join('\n')}\n` : '';
  const near = out.filter(x => x.o.px), hit = out.filter(x => x.o.status === 'confirmed'), form = out.filter(x => !x.o.px && x.o.status === 'forming');
  return `<b>ทอง ${st.src} ${fmt(price)}</b>\nตรวจล่าสุด ${clock(now)} น.\n${KEY && isShut(now) ? 'ตลาดปิดช่วงสุดสัปดาห์\n' : ''}${err ? `${err} ใช้ข้อมูลรอบก่อน\n` : ''}`
    + `\n<b>โครงสร้างตลาด</b>\n${ms.map(({ n, s, al }) => { const e = s.events.at(-1), nr = al.find(a => a.stage === 'near'); return `• ${n}: ${s.trend > 0 ? 'ขาขึ้น' : s.trend < 0 ? 'ขาลง' : 'ยังไม่ชัด'}${e ? ` (ล่าสุด ${msName(e.type, e.dir)} ${fmt(e.level)})` : ''}${nr ? `\n   ${nr.st} ที่ ${fmt(nr.level)}` : ''}`; }).join('\n')}\n`
    + (part('ใกล้เกิด', near) + part('เกิดแล้ว', hit) + part('กำลังก่อตัว ยังไกลเส้น', form) || '\nยังไม่พบแพทเทิร์นใน 1H 4H D W\n') + '\nใช้ประกอบการศึกษา ไม่ใช่คำแนะนำการลงทุน';
}

async function main(now = Date.now()) {
  if (!TOKEN) throw Error('ยังไม่ได้ตั้ง secret ชื่อ TELEGRAM_BOT_TOKEN');
  if (!CHAT) {                                                                // บอก chat id ทาง Telegram เอง ไม่พิมพ์ลง log ที่เป็นสาธารณะ
    const ids = [...new Set((await tg('getUpdates', {})).map(u => u.message?.chat?.id).filter(Boolean))];
    for (const id of ids) await tg('sendMessage', { chat_id: id, parse_mode: 'HTML', text: `Chat ID ของคุณคือ <code>${id}</code>\nนำไปใส่เป็น secret ชื่อ TELEGRAM_CHAT_ID ใน GitHub` });
    throw Error(ids.length ? 'ส่ง Chat ID ให้ทาง Telegram แล้ว นำไปตั้ง secret ชื่อ TELEGRAM_CHAT_ID' : 'ยังไม่มีใครทักบอต เปิดบอตใน Telegram กด Start แล้วรันใหม่');
  }
  let st = {}; try { st = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  st.cache ??= {}; st.seen ??= {};
  const save = () => { fs.mkdirSync(require('path').dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(st)); };
  const err = await refresh(st, now), res = scan(st, now);
  for (const x of res.out) {
    const stage = x.o.px ? 'near' : x.o.status === 'confirmed' ? 'hit' : null; if (!stage) continue;
    const key = [x.k, x.o.id, stage].join('|'), fresh = !st.seen[key] || now - st.seen[key] > Math.max(3 * x.m * 6e4, 108e5);
    if (fresh && st.started) await tg('sendMessage', { chat_id: CHAT, parse_mode: 'HTML', text: (stage === 'near' ? 'เตือนล่วงหน้า ใกล้เกิด\n' : 'เกิดแล้ว\n') + detail(x, res) });
    st.seen[key] = now; save();
  }
  for (const { k, n, al } of res.ms) for (const a of al) {
    const key = [k, 'ms', a.key].join('|');
    if (!st.seen[key] && st.started) await tg('sendMessage', { chat_id: CHAT, parse_mode: 'HTML', text: `${a.stage === 'near' ? 'เตือนล่วงหน้า' : 'เกิดแล้ว'}\n<b>โครงสร้างตลาด</b> กรอบ ${n}\n${a.st}\nแนว ${fmt(a.level)}\nราคาตอนนี้ ${fmt(res.price)}` });
    st.seen[key] = now; save();
  }
  for (const key in st.seen) if (now - st.seen[key] > 120 * 864e5) delete st.seen[key];
  const text = summary(res, st, now, err);
  let edited = false;
  if (st.msg) try { await tg('editMessageText', { chat_id: CHAT, message_id: st.msg, parse_mode: 'HTML', text }); edited = true; }
  catch (e) { if (/not modified/.test(e.desc)) edited = true; else if (!/message (to edit )?(not found|can't be edited)|MESSAGE_ID_INVALID/i.test(e.desc)) throw e; }
  if (!edited) st.msg = (await tg('sendMessage', { chat_id: CHAT, parse_mode: 'HTML', text, disable_notification: !!st.started })).message_id;
  st.started = true; save();
  console.log(`เสร็จ พบ ${res.out.length} รายการ${err ? ' (' + err + ')' : ''}`);
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { main };
