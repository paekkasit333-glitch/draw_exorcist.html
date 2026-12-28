# กราฟทองจาก MT5

หน้าเว็บกราฟแท่งเทียนที่ดึงราคาทองจาก MetaTrader 5 บนเครื่องของคุณ อ่านข้อมูลอย่างเดียว ส่งคำสั่งซื้อขายไม่ได้

## วิธีใช้ (Windows)

1. ติดตั้ง [Python](https://www.python.org/downloads/) แบบ 64-bit และติ๊ก "Add python.exe to PATH"
2. เปิด MT5 และล็อกอินบัญชี (บัญชีเดโมก็ได้)
3. ดับเบิลคลิก `start.bat` เบราว์เซอร์จะเปิด http://localhost:8000 ให้เอง

ครั้งแรกจะติดตั้งไลบรารี `MetaTrader5` ให้อัตโนมัติ

| ต้องการ | คำสั่ง |
| --- | --- |
| ลองหน้าเว็บด้วยข้อมูลจำลอง ไม่ต้องมี MT5 | `python server.py --demo` |
| ระบุชื่อสัญลักษณ์เอง | `start.bat --symbol XAUUSDm` |
| มี MT5 หลายตัว | `start.bat --path "C:\Program Files\MetaTrader 5\terminal64.exe"` |
| เปิดจากมือถือใน Wi-Fi เดียวกัน | `start.bat --host 0.0.0.0` แล้วเข้า `http://<IP ของคอม>:8000` |

- เวลาบนกราฟเป็นเวลาเซิร์ฟเวอร์ของโบรกเกอร์ ตรงกับที่เห็นใน MT5
- ปริมาณ (Volume) คือ tick volume
- เลื่อนกราฟไปทางซ้ายเพื่อโหลดประวัติเพิ่ม ถ้าหยุดเร็วเกินไป ให้เพิ่ม Max bars in chart ใน MT5 (Tools > Options > Charts)
- ใช้ `--host 0.0.0.0` เฉพาะในเครือข่ายที่ไว้ใจได้ เพราะไม่มีรหัสผ่าน

กราฟวาดด้วย [Lightweight Charts™](https://www.tradingview.com/) ของ TradingView (Apache-2.0)
