"""Real-time screenshots of the app through Chrome DevTools (localhost only).

Emulates a screen size (phone or laptop), waits in real time so the camera and model run,
optionally clicks buttons, and saves PNGs.
Usage: python3 -I cdp_shot.py <url> <out prefix> <width> <height> <mobile 0|1> <fake camera file> [click:Label@sec | js:code@sec | media:print@sec | shot@sec]...
"""
import base64
import json
import os
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT = 9336


class WebSocket:
    """Minimal client: enough for Chrome DevTools text messages."""

    def __init__(self, url):
        host_port, path = url.split("//", 1)[1].split("/", 1)
        host, port = host_port.split(":")
        self.sock = socket.create_connection((host, int(port)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall(
            f"GET /{path} HTTP/1.1\r\nHost: {host_port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode()
        )
        response = b""
        while b"\r\n\r\n" not in response:
            response += self.sock.recv(1)
        if b" 101 " not in response.split(b"\r\n")[0]:
            raise RuntimeError(response.decode(errors="replace"))
        self.next_id = 0

    def _read(self, n):
        data = b""
        while len(data) < n:
            chunk = self.sock.recv(n - len(data))
            if not chunk:
                raise ConnectionError("closed")
            data += chunk
        return data

    def send(self, text):
        payload = text.encode()
        header = bytearray([0x81])
        n = len(payload)
        if n < 126:
            header.append(0x80 | n)
        elif n < 65536:
            header.append(0x80 | 126)
            header += struct.pack(">H", n)
        else:
            header.append(0x80 | 127)
            header += struct.pack(">Q", n)
        mask = os.urandom(4)
        self.sock.sendall(bytes(header) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))

    def receive(self):
        message = b""
        while True:
            b1, b2 = self._read(2)
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._read(8))[0]
            message += self._read(n)
            if b1 & 0x80:
                return json.loads(message)

    def call(self, method, **params):
        self.next_id += 1
        self.send(json.dumps({"id": self.next_id, "method": method, "params": params}))
        while True:
            msg = self.receive()
            if msg.get("id") == self.next_id:
                if "error" in msg:
                    raise RuntimeError(msg["error"])
                return msg.get("result", {})


def main(url, prefix, width, height, mobile, camera, *actions):
    profile = tempfile.mkdtemp()
    chrome = subprocess.Popen(
        [CHROME, "--headless=new", "--no-first-run", f"--user-data-dir={profile}",
         f"--remote-debugging-port={PORT}", "--remote-debugging-address=127.0.0.1",
         "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
         f"--use-file-for-fake-video-capture={camera}", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(50):
            try:
                pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json"))
                page = next(p for p in pages if p["type"] == "page")
                break
            except Exception:
                time.sleep(0.2)
        ws = WebSocket(page["webSocketDebuggerUrl"])
        ws.call("Emulation.setDeviceMetricsOverride", width=int(width), height=int(height),
                deviceScaleFactor=2 if mobile == "1" else 1, mobile=mobile == "1")
        if os.environ.get("DOWNLOAD_DIR"):
            ws.call("Page.setDownloadBehavior", behavior="allow", downloadPath=os.environ["DOWNLOAD_DIR"])
        ws.call("Page.navigate", url=url)
        start = time.time()
        for action in actions:
            what, at = action.rsplit("@", 1)
            time.sleep(max(0, float(at) - (time.time() - start)))
            if what.startswith("media:"):
                ws.call("Emulation.setEmulatedMedia", media=what[6:])
            elif what.startswith("js:"):
                ws.call("Runtime.evaluate", expression=what[3:])
            elif what.startswith("click:"):
                label = what[6:]
                ws.call("Runtime.evaluate", expression=(
                    f"[...document.querySelectorAll('button')].find(b => b.textContent === {json.dumps(label)})?.click()"))
            else:
                shot = ws.call("Page.captureScreenshot", format="png", captureBeyondViewport=True)
                path = f"{prefix}-{what}.png"
                open(path, "wb").write(base64.b64decode(shot["data"]))
                print(path)
    finally:
        chrome.terminate()
        chrome.wait()


if __name__ == "__main__":
    main(*sys.argv[1:])
