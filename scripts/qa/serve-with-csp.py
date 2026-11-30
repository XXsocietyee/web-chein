#!/usr/bin/env python3
"""把 dist 按线上 nginx 的安全头（Content-Security-Policy）在本机跑起来，看上线以后什么会被拦。
用法：python3 scripts/qa/serve-with-csp.py live|proposed [端口]"""
import sys, os, http.server, socketserver, functools
LIVE = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
PROPOSED = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.aliyuncs.com https://cdn.chengyinhub.com https://tile.openstreetmap.org; font-src 'self'; connect-src 'self' https://www.chengyinhub.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
MODE = (sys.argv[1:] or ['live'])[0]
CSP = PROPOSED if MODE == 'proposed' else LIVE
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 4180
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist'))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a): pass
    # 每个页面最前面插一小段脚本，把被拦下的请求记在 window.__csp 里，方便检查时读出来
    def do_GET(self):
        if self.path.startswith('/tiles/') and MODE != 'live':
            import urllib.request
            try:
                with urllib.request.urlopen(urllib.request.Request('https://tiles.openfreemap.org/' + self.path[7:], headers={'User-Agent': 'chein-qa'}), timeout=25) as r:
                    body = r.read(); self.send_response(200); self.send_header('Content-Type', r.headers.get('Content-Type', 'application/octet-stream')); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
            except Exception as e:
                self.send_response(502); self.end_headers()
            return
        return super().do_GET()
    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path): path = os.path.join(path, 'index.html')
        if path.endswith('.html') and os.path.isfile(path):
            body = open(path, 'rb').read().replace(b'<head>', b"<head><script>window.__csp=[];document.addEventListener('securitypolicyviolation',function(e){window.__csp.push(e.effectiveDirective+' '+String(e.blockedURI).slice(0,60))})</script>", 1)
            import io
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.end_headers()
            return io.BytesIO(body)
        return super().send_head()
socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('127.0.0.1', PORT), functools.partial(H, directory=ROOT)) as s:
    print('serving', ROOT, 'on', PORT, 'with', 'proposed' if CSP is PROPOSED else 'live', 'policy', flush=True)
    s.serve_forever()
