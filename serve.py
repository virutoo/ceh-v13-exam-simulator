"""Serve only simulator assets on loopback."""
import argparse
from dataset import prepare
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
HOST = "127.0.0.1"
PORT = 8765
TYPES = {"index.html": "text/html", "style.css": "text/css", "bank.json": "application/json"}


class LocalServer(ThreadingHTTPServer):
    dataset: bytes
    allow_reuse_address = False


class Assets(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get("Host") != f"{HOST}:{self.server.server_port}":
            return self.send_error(403)
        name = self.path.split("?", 1)[0][1:] or "index.html"
        if name == "bank.json":
            data = self.server.dataset
        elif name in TYPES or name in {"app.mjs", "art.mjs", "engine.mjs", "reports.mjs", "storage.mjs"}:
            path = WEB / name
            if not path.is_file() or path.is_symlink():
                return self.send_error(404)
            data = path.read_bytes()
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", TYPES.get(name, "text/javascript") + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    do_HEAD = do_GET


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=PORT, choices=range(1, 65536), metavar="PORT")
    parser.add_argument("file", nargs="?", type=Path, default=ROOT / "questions.json",
                        help="your local JSON file (default: questions.json beside serve.py)")
    args = parser.parse_args()
    try:
        dataset = prepare(args.file.read_bytes())
    except (OSError, ValueError) as error:
        raise SystemExit(f"Could not load {args.file}. {error}\n"
                         "Supply your own questions.json. See README.md for the file format.")
    if args.port != PORT:
        print("A different port has separate progress. Return to port 8765 for existing progress.")
    try:
        server = LocalServer((HOST, args.port), Assets)
    except OSError as error:
        raise SystemExit(f"Port {args.port} unavailable ({error}). Close the other server and retry. "
                         "Using another --port creates separate browser progress.")
    server.dataset = dataset
    with server:
        url = f"http://{HOST}:{args.port}/"
        print(f"Open {url} in your browser. Leave this window open. Press Ctrl+C to stop.", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Simulator stopped.")


if __name__ == "__main__":
    main()
