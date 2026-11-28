#!/usr/bin/env python3
"""Serve the fictional PlayDemo demo locally; no game API or network proxy."""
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
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('image/webp', '.webp')
# Browser opens the included instructions as readable text instead of downloading.
mimetypes.add_type('text/plain', '.md')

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
        relative = raw.lstrip('/') or 'index.html'
        candidate = (ROOT / relative).resolve()
        try:
            candidate.relative_to(ROOT)
        except ValueError:
            self.send_error(403)
            return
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
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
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
    parser = argparse.ArgumentParser(description='Serve the local PlayDemo test catalogue.')
    parser.add_argument('--bind', default='127.0.0.1', help='listen address; local only by default')
    parser.add_argument('--port', type=int, default=8870)
    parser.add_argument('--open', action='store_true', help='open the default browser')
    args = parser.parse_args()
    if args.port < 1 or args.port > 65515:
        print('Port must be between 1 and 65515.', file=sys.stderr)
        return 1
    httpd = None
    port = args.port
    for port in range(args.port, args.port + 21):
        try:
            httpd = ThreadingHTTPServer((args.bind, port), Handler)
            break
        except OSError:
            continue
    if httpd is None:
        print('Cannot start server: all requested ports are in use.', file=sys.stderr)
        return 1
    httpd.daemon_threads = True
    url = f'http://127.0.0.1:{port}/'
    print('PlayDemo local demo:', url, flush=True)
    print('Open this address in Chrome or Edge. Close this window to stop.', flush=True)
    if args.open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
