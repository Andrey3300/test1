#!/usr/bin/env python3
"""Local static server for the research viewer. No network proxy or real game API."""
import argparse
import mimetypes
import re
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
mimetypes.add_type('audio/mp4', '.m4a')
mimetypes.add_type('application/xml', '.plist')
mimetypes.add_type('text/plain', '.strings')
mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('font/woff', '.woff')
mimetypes.add_type('audio/ogg', '.opus')
mimetypes.add_type('image/gif', '.gif')
mimetypes.add_type('text/plain', '.atlas')
mimetypes.add_type('application/xml', '.fnt')
mimetypes.add_type('application/wasm', '.wasm')
mimetypes.add_type('video/webm', '.webm')
mimetypes.add_type('video/mp4', '.mp4')
mimetypes.add_type('video/ogg', '.ogg')
mimetypes.add_type('image/ktx2', '.ktx2')
mimetypes.add_type('font/woff2', '.woff2')
mimetypes.add_type('application/json', '.php')
mimetypes.add_type('font/ttf', '.ttf')
mimetypes.add_type('application/javascript', '.js')

class Handler(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.send_file(head=True)

    def do_GET(self):
        self.send_file(head=False)

    def do_POST(self):
        self.send_error(405, 'No server-side game API')

    def send_file(self, head=False):
        raw = unquote(urlsplit(self.path).path)
        if '\x00' in raw:
            self.send_error(400)
            return
        rel = raw.lstrip('/') or 'index.html'
        candidate = (ROOT / rel).resolve()
        try:
            candidate.relative_to(ROOT)
        except ValueError:
            self.send_error(403)
            return
        if candidate.is_dir():
            candidate = candidate / 'index.html'
            rel = candidate.relative_to(ROOT).as_posix()
        if not candidate.is_file():
            self.send_error(404)
            return
        total = candidate.stat().st_size
        start, end = 0, total - 1
        value = self.headers.get('Range')
        if value:
            match = re.fullmatch(r'bytes=(\d*)-(\d*)', value.strip())
            if not match or not (match.group(1) or match.group(2)):
                self.send_response(416); self.send_header('Content-Range', f'bytes */{total}'); self.end_headers(); return
            left, right = match.groups()
            if left:
                start = int(left)
                if right: end = min(int(right), total - 1)
            else:
                size = int(right)
                start = max(0, total - size)
            if start > end or start >= total:
                self.send_response(416); self.send_header('Content-Range', f'bytes */{total}'); self.end_headers(); return
        length = max(0, end - start + 1)
        self.send_response(206 if value else 200)
        kind = mimetypes.guess_type(candidate.name)[0] or 'application/octet-stream'
        if kind.startswith('text/') or kind in ('application/javascript', 'application/json'):
            kind += '; charset=utf-8'
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(length))
        self.send_header('Accept-Ranges', 'bytes')
        if rel == 'shared/service-worker/sw.js': self.send_header('Service-Worker-Allowed', '/')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self' blob: data:; connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'")
        if value: self.send_header('Content-Range', f'bytes {start}-{end}/{total}')
        self.end_headers()
        if head: return
        try:
            with candidate.open('rb') as stream:
                stream.seek(start)
                remaining = length
                while remaining:
                    chunk = stream.read(min(65536, remaining))
                    if not chunk: break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (ConnectionError, BrokenPipeError):
            pass

    def log_message(self, fmt, *args):
        if self.command not in ('GET', 'HEAD') or str(args[1]) not in ('200', '206'):
            super().log_message(fmt, *args)

def main():
    parser = argparse.ArgumentParser(description='Serve the Wild Bounty Showdown offline visual laboratory.')
    parser.add_argument('--bind', default='127.0.0.1', help='listen address; 127.0.0.1 by default')
    parser.add_argument('--port', type=int, default=8803)
    parser.add_argument('--open', action='store_true', help='open the default browser')
    args = parser.parse_args()
    httpd = None
    for port in range(args.port, args.port + 21):
        try:
            httpd = ThreadingHTTPServer((args.bind,port),Handler)
            break
        except OSError:
            continue
    if httpd is None:
        print('Cannot start local server; ports are in use.',file=sys.stderr);return 1
    httpd.daemon_threads = True
    url=f'http://127.0.0.1:{port}/'
    print('Wild Bounty Showdown Visual Lab:',url,flush=True)
    print('Local test responses only. Press Ctrl+C to stop.',flush=True)
    if args.open: threading.Timer(0.6,lambda:webbrowser.open(url)).start()
    try: httpd.serve_forever()
    except KeyboardInterrupt: pass
    finally: httpd.server_close()
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
