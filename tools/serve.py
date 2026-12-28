#!/usr/bin/env python3
"""Start the game from THIS copy:  python3 tools/serve.py [port]
Prints the address. Without a port it takes the first free one from 8200 up, so several copies can run side by side.
Nothing is kept in the browser's cache: a reload always shows the last edit."""
import http.server, os, socket, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    changed = {}  # the test tools put a changed game.js here

    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        body = self.changed.get(self.path.split('?')[0])
        if body is None: return super().do_GET()
        self.send_response(200); self.send_header('Content-Type', 'application/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()

    def log_message(self, *a): pass

    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass


def free(port):
    """really free: nothing answers there, on either kind of local address"""
    for kind, host in ((socket.AF_INET, '127.0.0.1'), (socket.AF_INET6, '::1')):
        with socket.socket(kind, socket.SOCK_STREAM) as s:
            s.settimeout(.5)
            if s.connect_ex((host, port)) == 0: return False
    return True


http.server.ThreadingHTTPServer.request_queue_size = 128   # a busy computer: do not drop files
def server(port=0, handler=Handler): return http.server.ThreadingHTTPServer(('127.0.0.1', port), handler)


if __name__ == '__main__':
    want = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('PORT') or 0)
    if want and not free(want): sys.exit(f'Port {want} is already in use, probably by another copy of the game. Leave the number out to get a free one.')
    port = want or next(p for p in range(8200, 8300) if free(p))
    print(f'The game in {os.path.basename(ROOT)} is at http://localhost:{port}/   (?pc=1 computer version, ?touch=1 phone version, Ctrl+C stops it)', flush=True)
    try: server(port).serve_forever()
    except KeyboardInterrupt: pass
