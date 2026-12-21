"""Statisks HTTP serveris testiem (projekta saknē, 127.0.0.1:8080).
python -m http.server uz vecākiem Python (3.9) noraida daudzus vienlaicīgus pieprasījumus,
bet lapa ielādē ~25 JS moduļus paralēli – tāpēc lielāka savienojumu rinda."""
import functools, http.server, os, sys

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
print(f'http://127.0.0.1:{port}/', flush=True)
Server(('127.0.0.1', port), handler).serve_forever()
