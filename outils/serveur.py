#!/usr/bin/env python3
"""Sert public/ comme le fera Vercel : mêmes en-têtes de sécurité, adresses sans .html, page 404.
   Usage : python3 outils/serveur.py [port]"""
import functools, http.server, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
RULES = [(re.compile('^' + h['source'] + '$'), h['headers']) for h in json.loads((ROOT / 'vercel.json').read_text('utf-8'))['headers']]
class Site(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.js': 'text/javascript'}
    def end_headers(self):
        for rx, hs in RULES:
            if rx.match(self.path.split('?')[0]): [self.send_header(h['key'], h['value']) for h in hs]
        super().end_headers()
    def send_head(self):
        p = self.translate_path(self.path)
        if not pathlib.Path(p).exists():
            body = (ROOT / 'public/404.html').read_bytes(); self.send_response(404); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.end_headers()
            if self.command != 'HEAD': self.wfile.write(body)
            return None
        return super().send_head()
    def log_message(self, *a): pass
def serve(port): return http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Site, directory=str(ROOT / 'public')))
if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080; print(f'http://localhost:{port}'); serve(port).serve_forever()
