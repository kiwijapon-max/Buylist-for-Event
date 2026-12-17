"""Local-only launcher for the buylist and its official WebP archive."""
import json
import mimetypes
import re
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote
from urllib.request import build_opener, HTTPRedirectHandler

from storage import exchange
from build_catalog import ROOT, PUBLIC

ARCHIVE = ROOT / '公式画像'
MAX_SIZE = 12 * 1024 * 1024
LOCKS = [threading.Lock() for _ in range(64)]
STATIC = {'index.html', 'product.js', 'app.js', 'search.js'}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download(url):
    with build_opener(NoRedirect).open(url, timeout=15) as response:
        return response.read(MAX_SIZE + 1)


def valid(data):
    return (20 <= len(data) <= MAX_SIZE and data[:4] == b'RIFF'
            and data[8:12] == b'WEBP' and data[12:16] in (b'VP8 ', b'VP8L', b'VP8X')
            and int.from_bytes(data[4:8], 'little') == len(data) - 8)


def save_image(folder, row, fetch=download):
    fid = row['id']
    if not re.fullmatch('[A-Za-z0-9_-]+', fid) or not row['remote'].startswith(PUBLIC):
        raise ValueError('Unknown print')
    target = folder / (fid + '.webp')
    with LOCKS[hash(fid) % len(LOCKS)]:
        if target.is_file():
            data = target.read_bytes()
            if valid(data):
                return data
        data = fetch(row['remote'])
        if not valid(data):
            raise ValueError('Invalid WebP')
        folder.mkdir(exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=folder, delete=False) as temp:
            try:
                temp.write(data)
                temp.close()
                Path(temp.name).replace(target)
            finally:
                Path(temp.name).unlink(missing_ok=True)
        return data


def local_path(uri):
    if not uri.startswith('file:///C:/'):
        raise ValueError('Unknown local path')
    return Path('/mnt/c') / unquote(uri[len('file:///C:/'):])


def catalog_data():
    raw = (ROOT / 'catalog.local.js').read_text(encoding='utf8')
    rows = json.loads(raw.removeprefix('window.cardCatalog=').strip().removesuffix(';'))
    client = []
    for row in rows:
        fid = row['id']
        client.append(dict(row, local='original/'+fid if row['local'] else '',
                           remote='official/'+fid if row['remote'] else '',
                           direct=row['remote']))
    script = 'window.autoSave=true;window.cardCatalog=' + json.dumps(client) + ';'
    return {row['id']:row for row in rows}, script.encode()


def resource(name, rows, script):
    if name in STATIC:
        return mimetypes.guess_type(name)[0], (ROOT / name).read_bytes()
    if name == 'catalog.local.js':
        return 'text/javascript', script
    kind, _, fid = name.partition('/')
    row = rows[fid]
    if kind == 'official':
        return 'image/webp', save_image(ARCHIVE, row)
    if kind == 'original':
        path = local_path(row['local'])
        return mimetypes.guess_type(path.name)[0], path.read_bytes()
    raise KeyError(name)


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if (self.path != '/state' or self.headers.get('Host') != self.server.address
                or self.headers.get('Origin') != 'http://' + self.server.address
                or self.headers.get('Content-Type') != 'application/json'):
            self.send_error(403)
            return
        try:
            size = int(self.headers['Content-Length'])
            if not 0 < size <= 128 * 1024 * 1024:
                self.send_error(413)
                return
            request = json.loads(self.rfile.read(size))
            result = exchange(ROOT / 'buylist.sqlite3', request.get('revision'), request.get('state'))
        except FileExistsError:
            self.send_error(409)
            return
        except (ValueError, TypeError, AttributeError):
            self.send_error(400)
            return
        body = json.dumps(result, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if (self.headers.get('Host') != self.server.address
                or self.headers.get('Sec-Fetch-Site') not in (None, 'none', 'same-origin')):
            self.send_error(403)
            return
        try:
            mime, body = resource(self.path[1:] or 'index.html', *self.server.catalog)
        except (OSError, ValueError, KeyError):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Cache-Control', 'no-store' if not mime.startswith('image/') else 'private, max-age=86400')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        server.catalog = catalog_data()
        server.address = '127.0.0.1:' + str(server.server_port)
        url = 'http://' + server.address + '/'
        print('Event Buylist   ' + url, flush=True)
        print('使用中はこの画面を開いたままにしてください。終了は Ctrl+C です。', flush=True)
        try:
            subprocess.Popen(['/mnt/c/Windows/System32/cmd.exe','/c','start','',url],
                             cwd='/mnt/c/Windows')
        except OSError:
            print('上のアドレスをブラウザで開いてください。')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
