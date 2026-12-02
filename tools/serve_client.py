"""Trusted standalone HTTPS static client. Do not run on VM2."""
import argparse
import functools
import ssl
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--directory',default=str(Path(__file__).resolve().parents[1]/'frontend'/'dist'))
    parser.add_argument('--cert',required=True);parser.add_argument('--key',required=True)
    parser.add_argument('--host',default='127.0.0.1');parser.add_argument('--port',type=int,default=5173)
    parser.add_argument('--api-origin',default='https://192.168.56.12:5000')
    args=parser.parse_args(); directory=Path(args.directory).resolve()
    if not (directory/'index.html').is_file():raise SystemExit('Build the trusted frontend first.')
    parsed=urlsplit(args.api_origin)
    if parsed.scheme!='https' or parsed.path not in ('','/') or not parsed.netloc or any(c in args.api_origin for c in "';\r\n "):
        raise SystemExit('Expected an HTTPS API origin.')
    class Handler(SimpleHTTPRequestHandler):
        def list_directory(self,path):
            self.send_error(404);return None
        def do_GET(self):
            candidate=Path(self.translate_path(urlsplit(self.path).path)).resolve()
            if not candidate.is_relative_to(directory):
                self.send_error(404);return
            if not candidate.exists() and not Path(urlsplit(self.path).path).suffix:
                self.path='/index.html'
            super().do_GET()
        def end_headers(self):
            self.send_header('Content-Security-Policy',f"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' {args.api_origin}; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")
            self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Strict-Transport-Security','max-age=31536000')
            super().end_headers()
    server=ThreadingHTTPServer((args.host,args.port),functools.partial(Handler,directory=str(directory)))
    tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);tls.minimum_version=ssl.TLSVersion.TLSv1_2;tls.load_cert_chain(args.cert,args.key)
    server.socket=tls.wrap_socket(server.socket,server_side=True)
    print(f'Trusted client: https://{args.host}:{args.port}; API origin: {args.api_origin}',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()


if __name__=='__main__':main()
