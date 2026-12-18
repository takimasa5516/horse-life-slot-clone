"""競走馬人生スロット ローカルサーバー起動スクリプト。"""

import argparse
import functools
import http.server
import os
import socketserver
import threading
import webbrowser


class UTF8StaticHandler(http.server.SimpleHTTPRequestHandler):
    """ES Modules と日本語ファイルに対応した静的ファイルハンドラ。"""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
    }

    def end_headers(self) -> None:
        # キャッシュによる古いJSの読み込みを防ぐ
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description="競走馬人生スロット ローカルサーバー")
    parser.add_argument("--port", type=int, default=8766, help="待受ポート番号（既定: 8766）")
    parser.add_argument("--no-browser", action="store_true", help="ブラウザを自動で開かない")
    args = parser.parse_args()

    root = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(UTF8StaticHandler, directory=root)
    socketserver.TCPServer.allow_reuse_address = True

    with socketserver.TCPServer(("127.0.0.1", args.port), handler) as httpd:
        url = f"http://127.0.0.1:{args.port}/"
        print(f"Serving {root} at {url}")
        if not args.no_browser:
            threading.Timer(0.6, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nサーバーを停止しました。")


if __name__ == "__main__":
    main()
