# draw_exorcist.html

## gold/

spsignal: เว็บสแกนแพทเทิร์นกราฟทอง 18 แบบ (`gold/index.html` + `gold/engine.js`) ดึงราคาจริงจาก Binance / Kraken ไม่ต้องใช้ API key

ทดสอบตัวตรวจจับ: `node gold/engine.test.js`

### บอต Telegram

`.github/workflows/gold-bot.yml` รัน `gold/bot.js` ทุก 15 นาที (ทำงานเมื่ออยู่บน `main`) ต้องตั้ง secrets ที่ Settings → Secrets and variables → Actions:
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TWELVEDATA_KEY` ถ้ายังไม่รู้ Chat ID ให้กด Start ที่บอตแล้วรัน workflow หนึ่งครั้ง บอตจะส่งมาให้

ทดสอบ: `node gold/bot.test.js`

### เล่นย้อนหลัง

`gold/replay.js` เดินกราฟทีละแท่ง 1H โดยไม่เห็นอนาคต ทดสอบ: `node gold/replay.test.js`
