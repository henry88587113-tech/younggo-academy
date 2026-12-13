#!/usr/bin/env python3
"""로컬 확인용: dist 를 GitHub Pages 경로(/younggo-academy/) 그대로 서빙한다."""
import functools
import http.server
import os
import socketserver
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dist")
BASE = "/younggo-academy"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4199


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = path.split("?")[0]
        if not p.startswith(BASE):
            return os.path.join(ROOT, "__missing__")
        rel = os.path.normpath(p[len(BASE):]).lstrip("/")
        return os.path.join(ROOT, rel)

    def log_message(self, *a):
        pass

    def do_GET(self):
        p = self.translate_path(self.path)
        if os.path.isdir(p):
            self.path = self.path.rstrip("/") + "/index.html"
        return super().do_GET()


handler = functools.partial(Handler, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("0.0.0.0", PORT), handler) as httpd:
    print(f"serving {ROOT} at http://0.0.0.0:{PORT}{BASE}/", flush=True)
    httpd.serve_forever()
