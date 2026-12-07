"""Shows the itch.io package the way itch.io does: inside a fixed-size frame on a page that scrolls,
with the game served from a different site than the page around it.

Run `python itch/build.py` first, then `python itch/frame.py` and open http://localhost:8766
The frame loads the game from 127.0.0.1, which browsers treat as another site than localhost, so saving,
copying and sharing are tested under the same third-party rules as on itch.io. The game is read straight
out of the zip in itch/release, so what is tested is the file that gets uploaded.
Add ?w=960&h=600 to try another frame size, and ?nosave=1 to frame it the way a browser that blocks
third-party storage does (nothing can be saved, and the title screen should say so).

`python itch/frame.py --dev` is for testing and for taking the store pictures; leave it off otherwise. It also
serves web/dev/, lets a page POST a picture to /shot/<name> (written to itch/<name>.png), and adds a few lines
to the framed game so the page around it can run code inside it: `await inFrame('return S.coins')`.
"""
import base64
import re
import sys
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = 8766
here = Path(__file__).resolve().parent
root = here.parent
SHOTS = '--dev' in sys.argv
# the frame attributes itch.io puts on a browser game (read from a public game page, December 2026)
ALLOW = 'autoplay; fullscreen *; geolocation; microphone; camera; midi; monetization; xr-spatial-tracking; gamepad; gyroscope; accelerometer; xr; cross-origin-isolated; web-share'
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png'}


def package():
    zips = sorted((here / 'release').glob('minifolk-meadows-*-itch.zip'), key=lambda p: p.stat().st_mtime)
    return zips[-1] if zips else None


def page(w, h, name, nosave):
    return ('<!doctype html><meta charset="utf-8"><title>itch.io frame test</title>'
            '<style>body{margin:0;background:#2b2b2b;color:#ddd;font:15px sans-serif}main{width:%dpx;margin:0 auto;padding:30px 0 900px}'
            'iframe{display:block;width:%dpx;height:%dpx;border:0;background:#000}</style>'
            '<main><p>Page above the game (%d x %d frame, playing %s).</p>'
            '<iframe id="game_drop" src="http://127.0.0.1:%d/game/index.html%s" allow="%s" frameborder="0" scrolling="no" allowfullscreen="true"></iframe>'
            '<p>Page below the game. Turning the wheel over the game should not scroll this page.</p></main>'
            '<script>let n = 0; const wait = {}; addEventListener("message", e => { if (wait[e.data.id]) { wait[e.data.id](e.data.r); delete wait[e.data.id]; } });'
            'window.inFrame = code => new Promise(r => { wait[++n] = r; document.getElementById("game_drop").contentWindow.postMessage({ id: n, code }, "http://127.0.0.1:%d"); });</script>'
            ) % (w, w, h, w, h, name, PORT, '?nosave=1' if nosave else '', ALLOW, PORT)


# --dev only: lets the test page run code inside the framed game, which a page on another site otherwise cannot do
BRIDGE = ('<script>addEventListener("message", async e => { if (e.origin !== "http://localhost:%d" || !e.data || !e.data.code) return; let r;'
          ' try { r = await (0, eval)("(async () => {" + e.data.code + "})()"); } catch (err) { r = "ERR " + (err && err.message || err); }'
          ' e.source.postMessage({ id: e.data.id, r }, e.origin); });</script>') % PORT
# ?nosave=1: what Chrome does to a framed game when third-party cookies are blocked: touching localStorage throws
NOSAVE = b'<script>Object.defineProperty(window, "localStorage", { get: function () { throw new DOMException("Access is denied for this document.", "SecurityError"); } });</script>'


class Handler(BaseHTTPRequestHandler):
    def send(self, code, body=b'', kind='text/plain; charset=utf-8'):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        zp = package()
        if url.path == '/':
            if not zp:
                return self.send(500, b'No package yet: run python itch/build.py first.')
            q = parse_qs(url.query)
            return self.send(200, page(int(q.get('w', ['1280'])[0]), int(q.get('h', ['720'])[0]), zp.name, 'nosave' in q).encode('utf8'), TYPES['.html'])
        if url.path.startswith('/game/') and zp:
            with zipfile.ZipFile(zp) as z:
                name = url.path[6:]
                if name in z.namelist():            # exact names only, as on itch.io: no folders, no other spelling
                    data = z.read(name)
                    if name == 'index.html' and 'nosave' in parse_qs(url.query):
                        data = data.replace(b'<head>', b'<head>' + NOSAVE, 1)
                    if SHOTS and name == 'index.html':
                        data = data.replace(b'</body>', BRIDGE.encode('utf8') + b'</body>')
                    return self.send(200, data, TYPES.get(Path(name).suffix, 'application/octet-stream'))
            return self.send(403)
        if SHOTS and re.fullmatch(r'/dev/[a-z0-9]+\.js', url.path):
            f = root / 'web' / url.path[1:]
            if f.is_file():
                return self.send(200, f.read_bytes(), TYPES['.js'])
        self.send(404)

    def do_POST(self):
        m = re.fullmatch(r'/shot/([a-z0-9-]+)', urlparse(self.path).path)
        if not (SHOTS and m):
            return self.send(404)
        body = self.rfile.read(int(self.headers.get('Content-Length', '0'))).decode('ascii', 'replace')
        if not body.startswith('data:image/png;base64,'):
            return self.send(400, b'expected a PNG data URL')
        data = base64.b64decode(body.split(',', 1)[1])
        (here / (m.group(1) + '.png')).write_bytes(data)
        self.send(200, ('saved %d bytes' % len(data)).encode('ascii'))

    def log_message(self, *a):
        pass


print('itch.io frame test: http://localhost:%d%s' % (PORT, '  (dev mode: the framed game takes code and pictures from the page)' if SHOTS else ''), flush=True)
ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
