"""ดึงราคาทองจาก MetaTrader 5 แล้วเปิดเป็นหน้าเว็บกราฟ (อ่านข้อมูลอย่างเดียว ไม่มีคำสั่งซื้อขาย)

    python server.py                    ใช้ MT5 ที่เปิดอยู่ หาชื่อสัญลักษณ์ทองให้เอง
    python server.py --symbol XAUUSDm   ระบุชื่อสัญลักษณ์เอง
    python server.py --demo             ข้อมูลจำลอง ใช้ลองหน้าเว็บโดยไม่ต้องมี MT5
"""
import argparse
import calendar
import json
import math
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/lightweight-charts.standalone.production.js":
        ("lightweight-charts.standalone.production.js", "text/javascript; charset=utf-8"),
}
TIMEFRAMES = {"M1": 60, "M5": 300, "M15": 900, "M30": 1800, "H1": 3600,
              "H4": 14400, "D1": 86400, "W1": 604800, "MN1": 2592000}
MAX_BARS = 5000


class SourceError(Exception):
    """ข้อผิดพลาดที่แสดงให้ผู้ใช้อ่านบนหน้าเว็บได้"""


class MT5Source:
    demo = False

    def __init__(self, symbol=None, path=None):
        try:
            import MetaTrader5
        except ImportError:
            raise SystemExit("ไม่พบไลบรารี MetaTrader5 (ใช้ได้เฉพาะ Windows)\n"
                             "ติดตั้งด้วย:  python -m pip install MetaTrader5\n"
                             "หรือลองหน้าเว็บด้วยข้อมูลจำลอง:  python server.py --demo")
        self.mt5 = MetaTrader5
        self.wanted = symbol
        self.path = path
        self.names = None

    def _connect(self):
        info = self.mt5.terminal_info()
        if info is None:
            self.names = None
            args = [self.path] if self.path else []
            if not self.mt5.initialize(*args):
                raise SourceError(f"เชื่อมต่อ MT5 ไม่ได้ เปิดโปรแกรม MT5 และล็อกอินก่อน {self.mt5.last_error()}")
            info = self.mt5.terminal_info()
        if self.names is None:
            self.names = self._find_symbols()
        return info

    def _find_symbols(self):
        if self.wanted:
            if self.mt5.symbol_info(self.wanted) is None:
                raise SourceError(f"ไม่พบสัญลักษณ์ {self.wanted} ในบัญชีนี้")
            return [self.wanted]
        names = [s.name for s in self.mt5.symbols_get() or ()
                 if "XAU" in s.name.upper() or s.name.upper().startswith("GOLD")]
        if not names:
            raise SourceError("ไม่พบสัญลักษณ์ทองในบัญชีนี้ ระบุเองด้วย --symbol ชื่อสัญลักษณ์")

        def rank(name):
            u = name.upper()
            return (0 if u == "XAUUSD" else 1 if u.startswith("XAUUSD") else
                    2 if "XAUUSD" in u else 3 if u.startswith("GOLD") else 4, len(name), name)
        return sorted(names, key=rank)

    def _symbol(self, symbol):
        self._connect()
        symbol = symbol or self.names[0]
        if symbol not in self.names:
            raise SourceError(f"ไม่รู้จักสัญลักษณ์ {symbol}")
        info = self.mt5.symbol_info(symbol)
        if info is None or not (info.visible or self.mt5.symbol_select(symbol, True)):
            raise SourceError(f"เปิดสัญลักษณ์ {symbol} ใน Market Watch ไม่ได้")
        return symbol

    def info(self):
        self._connect()
        return [{"name": n, "digits": self.mt5.symbol_info(n).digits,
                 "description": self.mt5.symbol_info(n).description} for n in self.names[:30]]

    def bars(self, symbol, tf, start, count):
        symbol = self._symbol(symbol)
        frame = getattr(self.mt5, "TIMEFRAME_" + tf)
        rates = None
        # ครั้งแรก MT5 อาจยังโหลดประวัติจากโบรกเกอร์ไม่เสร็จ
        for attempt in range(2 if start else 6):
            rates = self.mt5.copy_rates_from_pos(symbol, frame, start, count)
            if rates is not None and len(rates):
                break
            time.sleep(0.4)
        if rates is None or not len(rates):
            if start:
                return []
            raise SourceError(f"MT5 ยังไม่ส่งข้อมูล {symbol} {tf} มา {self.mt5.last_error()}")
        return [[int(r["time"]), float(r["open"]), float(r["high"]), float(r["low"]),
                 float(r["close"]), int(r["tick_volume"])] for r in rates]

    def tick(self, symbol):
        symbol = self._symbol(symbol)
        t = self.mt5.symbol_info_tick(symbol)
        if t is None:
            raise SourceError(f"ยังไม่มีราคาของ {symbol}")
        return {"time": int(t.time), "bid": t.bid, "ask": t.ask,
                "connected": bool(self.mt5.terminal_info().connected)}


class DemoSource:
    """ราคาสุ่มแบบคงที่ตามเวลา ทุกไทม์เฟรมจึงสอดคล้องกัน ไม่ใช่ราคาทองจริง"""
    demo = True

    def info(self):
        return [{"name": "XAUUSD", "digits": 2, "description": "ข้อมูลจำลอง"}]

    @staticmethod
    def _noise(octave, i):
        h = (i * 374761393 + octave * 668265263) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((h ^ (h >> 16)) & 0xFFFF) / 32767.5 - 1

    def _price(self, t):
        p = 2400.0
        for k in range(20):
            x = t / (20 * 2 ** k)
            i = math.floor(x)
            f = x - i
            f = f * f * (3 - 2 * f)
            p += 0.35 * 2 ** (k / 2) * (self._noise(k, i) * (1 - f) + self._noise(k, i + 1) * f)
        return round(p, 2)

    @staticmethod
    def _open_time(tf, now, back):
        if tf == "MN1":
            y, m = time.gmtime(now)[:2]
            n = y * 12 + m - 1 - back
            return calendar.timegm((n // 12, n % 12 + 1, 1, 0, 0, 0))
        step = TIMEFRAMES[tf]
        shift = 4 * 86400 if tf == "W1" else 0  # 1 ม.ค. 1970 เป็นวันพฤหัส สัปดาห์เริ่มวันอาทิตย์
        return (now + shift) // step * step - shift - back * step

    def bars(self, symbol, tf, start, count):
        now = int(time.time())
        out = []
        for back in range(min(start + count, 6000) - 1, start - 1, -1):
            t = self._open_time(tf, now, back)
            end = self._open_time(tf, now, back - 1) if back else now
            p = [self._price(t + (end - t) * i / 10) for i in range(11)]
            vol = int((end - t) ** 0.8 * (1.4 + self._noise(40, t // 60)) * 2) + 1
            out.append([t, p[0], max(p), min(p), p[-1], vol])
        return out

    def tick(self, symbol):
        now = int(time.time())
        bid = self._price(now)
        return {"time": now, "bid": bid, "ask": round(bid + 0.2, 2), "connected": True}


class Handler(BaseHTTPRequestHandler):
    source = None
    lock = threading.Lock()  # ไลบรารี MT5 ไม่รองรับการเรียกพร้อมกันหลายเธรด

    def log_message(self, *args):
        pass

    def _send(self, status, body, ctype):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        try:
            if url.path in STATIC:
                name, ctype = STATIC[url.path]
                return self._send(200, (HERE / name).read_bytes(), ctype)
            if not url.path.startswith("/api/"):
                return self._send(404, b"not found", "text/plain")
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            try:
                with self.lock:
                    status, data = 200, self._api(url.path[5:], q)
            except SourceError as e:
                status, data = 503, {"error": str(e)}
            except (ValueError, KeyError) as e:
                status, data = 400, {"error": f"คำขอไม่ถูกต้อง: {e}"}
            self._send(status, json.dumps(data, ensure_ascii=False).encode(),
                       "application/json; charset=utf-8")
        except (BrokenPipeError, ConnectionError):
            pass  # เบราว์เซอร์ยกเลิกคำขอเอง

    def _api(self, name, q):
        src = self.source
        if name == "info":
            return {"demo": src.demo, "symbols": src.info()}
        symbol, tf = q.get("symbol"), q.get("tf", "H1")
        if tf not in TIMEFRAMES:
            raise ValueError("tf")
        if name == "bars":
            start = max(0, int(q.get("start", 0)))
            count = min(MAX_BARS, max(1, int(q.get("count", 1000))))
            return {"bars": src.bars(symbol, tf, start, count)}
        if name == "live":
            since = int(q["since"])
            bars = src.bars(symbol, tf, 0, 5)
            if bars[0][0] > since:  # หลุดไปนาน เช่น พับจอเครื่อง
                bars = src.bars(symbol, tf, 0, 1000)
            days = src.bars(symbol, "D1", 0, 2)
            return {"bars": [b for b in bars if b[0] >= since], "gap": bars[0][0] > since,
                    "tick": src.tick(symbol), "prevClose": days[0][4] if len(days) > 1 else None}
        raise ValueError(name)


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="กราฟทองจาก MT5")
    ap.add_argument("--symbol", help="ชื่อสัญลักษณ์ เช่น XAUUSDm (ปกติหาให้เอง)")
    ap.add_argument("--path", help="ตำแหน่ง terminal64.exe เมื่อมี MT5 หลายตัว")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1", help="ใช้ 0.0.0.0 เพื่อเปิดจากมือถือในวงแลนเดียวกัน")
    ap.add_argument("--demo", action="store_true", help="ใช้ข้อมูลจำลอง")
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    Handler.source = DemoSource() if a.demo else MT5Source(a.symbol, a.path)
    try:
        httpd = ThreadingHTTPServer((a.host, a.port), Handler)
    except OSError as e:
        raise SystemExit(f"เปิดพอร์ต {a.port} ไม่ได้ ลอง --port 8001 ({e})")
    url = f"http://localhost:{a.port}/"
    print(f"เปิดกราฟที่ {url}  (กด Ctrl+C เพื่อหยุด)", flush=True)
    if not a.no_browser:
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
