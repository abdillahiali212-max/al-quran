from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.request import Request, urlopen
from urllib.parse import urlparse
import re
import os

class AudioProxy(BaseHTTPRequestHandler):
    def do_GET(self):
        match = re.fullmatch(r"/audio/([0-9]+)/([A-Za-z0-9._-]+)/([0-9]+)\.mp3", self.path)

        if not match:
            self.send_error(404)
            return

        bitrate, reciter, ayah = match.groups()

        url = (
            f"https://cdn.islamic.network/quran/audio/"
            f"{bitrate}/{reciter}/{ayah}.mp3"
        )

        try:
            request = Request(url, headers={"User-Agent": "AL-QURAN-Website"})
            with urlopen(request, timeout=30) as response:
                audio = response.read()

            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(audio)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(audio)

        except Exception as error:
            print("Audio proxy error:", error)
            self.send_error(502, "Audio download failed")

    def log_message(self, format, *args):
        print(format % args)

server = HTTPServer(("0.0.0.0", int(os.environ.get("PORT", "10000"))), AudioProxy)
print("AL-QURAN audio proxy running at http://127.0.0.1:8001")
server.serve_forever()
