#!/usr/bin/env python3
"""Dev-Tool: Screenshot + Konsolenfehler aus headless Chromium via CDP.

Nutzt das bereits installierte Brave (Chromium-basiert). Einmalige Nutzung pro
Screenshot-Lauf; fuer wiederholte Tests einfach erneut aufrufen.

Aufruf:
  tools/shot.py <url> <outfile.png> [wait-sekunden] [breite] [hoehe] [halt-taste]
Beispiel:
  tools/shot.py "http://127.0.0.1:8899/?autostart&debug" /tmp/shot.png 3
  tools/shot.py "http://127.0.0.1:8899/?autostart&debug" /tmp/shot.png 1.5 390 844 Space
"""
import base64, json, os, subprocess, sys, tempfile, time, urllib.request

import websocket  # websocket-client

BRAVE = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
PORT = 9333

KEYDEFS = {
    "Space":   {"key": " ",          "code": "Space",      "vk": 32},
    "Enter":   {"key": "\r",         "code": "Enter",      "vk": 13},
    "ArrowDown":  {"key": "ArrowDown",  "code": "ArrowDown",  "vk": 40},
    "ArrowLeft":  {"key": "ArrowLeft",  "code": "ArrowLeft",  "vk": 37},
    "ArrowRight": {"key": "ArrowRight", "code": "ArrowRight", "vk": 39},
}

DRAG_RE = __import__("re").compile(r"^M:([\d.]+),([\d.]+)>([\d.]+),([\d.]+)$")

def main():
    url = sys.argv[1]
    out = sys.argv[2]
    wait = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
    width = int(sys.argv[4]) if len(sys.argv) > 4 else 390
    height = int(sys.argv[5]) if len(sys.argv) > 5 else 844
    hold_key = sys.argv[6] if len(sys.argv) > 6 else None
    drag = DRAG_RE.match(hold_key) if hold_key else None
    kd = KEYDEFS.get(hold_key) if hold_key and not drag else None

    profile = tempfile.mkdtemp(prefix="cdpbrave.")
    proc = subprocess.Popen([
        BRAVE, "--headless=new", "--disable-gpu", "--no-first-run",
        f"--remote-debugging-port={PORT}", f"--user-data-dir={profile}",
        "--window-size=%d,%d" % (width, height), "about:blank",
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    try:
        # DevTools erreichbar warten
        targets = None
        for _ in range(50):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json") as r:
                    targets = json.load(r)
                break
            except Exception:
                time.sleep(0.2)
        if targets is None:
            print("FEHLER: DevTools nicht erreichbar", file=sys.stderr)
            return 1

        page = next((t for t in targets if t["type"] == "page"), targets[0])
        ws = websocket.create_connection(page["webSocketDebuggerUrl"], timeout=15)
        mid = [0]

        def send(method, params=None):
            mid[0] += 1
            ws.send(json.dumps({"id": mid[0], "method": method, "params": params or {}}))
            while True:
                msg = json.loads(ws.recv())
                if msg.get("id") == mid[0]:
                    return msg
                if msg.get("method") == "Runtime.consoleAPICalled":
                    args = msg["params"].get("args", [])
                    txt = " ".join(str(a.get("value", a.get("description", ""))) for a in args)
                    print(f"[console.{msg['params'].get('type')}] {txt}")
                if msg.get("method") == "Runtime.exceptionThrown":
                    d = msg["params"]["exceptionDetails"]
                    print(f"[EXCEPTION] {d.get('text')} {d.get('exception', {}).get('description', '')[:400]}")

        send("Page.enable")
        send("Runtime.enable")
        send("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 2, "mobile": True,
        })
        send("Page.navigate", {"url": url})
        time.sleep(wait)  # echte Zeit: Physik/Animationen laufen

        if drag:
            x0, y0, x1, y1 = map(float, drag.groups())
            send("Input.dispatchMouseEvent", {"type": "mousePressed",
                 "x": x0, "y": y0, "button": "left", "clickCount": 1})
            for i in range(1, 9):
                t = i / 8
                send("Input.dispatchMouseEvent", {"type": "mouseMoved",
                     "x": x0 + (x1 - x0) * t, "y": y0 + (y1 - y0) * t, "button": "left"})
                time.sleep(0.05)
            time.sleep(1.3)  # halten; Knick folgt federnd dem Cursor
        elif kd:  # Taste gedueckt halten, Screenshot entsteht im gehaltenen Zustand
            send("Input.dispatchKeyEvent", {"type": "keyDown", **kd})
            time.sleep(1.4)

        shot = send("Page.captureScreenshot", {"format": "png"})
        data = shot.get("result", {}).get("data")
        if not data:
            print("FEHLER: kein Bild erhalten", shot, file=sys.stderr)
            return 1
        with open(out, "wb") as f:
            f.write(base64.b64decode(data))
        print(f"gespeichert: {out} ({os.path.getsize(out)} Bytes)")
        ws.close()
        return 0
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

if __name__ == "__main__":
    sys.exit(main())