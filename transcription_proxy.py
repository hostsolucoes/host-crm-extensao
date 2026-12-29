"""Optional loopback transcription relay. Credentials are read only by Python."""
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
from urllib.error import HTTPError, URLError
import ipaddress
import json
import re
import threading
import uuid

PORT = 8765
PATH = "/v1/audio/transcriptions"
MAX_BODY = 8 * 1024 * 1024 + 65536
MAX_AUDIO = 8 * 1024 * 1024
OPENAI_URL = "https://api.openai.com/v1/audio/transcriptions"
ENV_FILE = Path(__file__).with_name(".env")
BUSY = threading.BoundedSemaphore(1)


def load_env(path=ENV_FILE):
    result = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, sep, value = line.partition("=")
        name = name.strip()
        if not sep or not re.fullmatch(r"[A-Z_][A-Z0-9_]*", name):
            raise ValueError("Linha inválida no .env.")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        result[name] = value
    return result


def settings(path=ENV_FILE):
    env = load_env(path)
    ext = env.get("CRM_EXTENSION_ID", "")
    if not re.fullmatch(r"[a-p]{32}", ext):
        raise ValueError("Configure CRM_EXTENSION_ID em .env.")
    provider = env.get("TRANSCRIPTION_PROVIDER", "openai")
    if provider not in ("openai", "local"):
        raise ValueError("TRANSCRIPTION_PROVIDER deve ser openai ou local.")
    model = env.get("TRANSCRIPTION_MODEL", "")
    if not model or len(model) > 150:
        raise ValueError("Configure TRANSCRIPTION_MODEL.")
    endpoint = OPENAI_URL if provider == "openai" else env.get("TRANSCRIPTION_ENDPOINT", "")
    key = env.get("OPENAI_API_KEY" if provider == "openai" else "TRANSCRIPTION_API_KEY", "")
    if provider == "openai" and not key:
        raise ValueError("Configure OPENAI_API_KEY.")
    url = urlsplit(endpoint)
    if url.scheme not in ("http", "https") or not url.hostname or url.username or url.password or url.query or url.fragment:
        raise ValueError("Endpoint inválido.")
    if url.scheme == "http":
        try:
            private = ipaddress.ip_address(url.hostname).is_private and not ipaddress.ip_address(url.hostname).is_unspecified
        except ValueError:
            private = url.hostname == "localhost"
        if not private or (key and url.hostname not in ("localhost", "127.0.0.1", "::1")):
            raise ValueError("Use HTTPS para endpoint remoto com chave.")
    if "\r" in key or "\n" in key:
        raise ValueError("Chave inválida.")
    return {"origin": "chrome-extension://" + ext, "provider": provider, "model": model, "endpoint": endpoint, "key": key}


def multipart(content_type, body, model):
    if not content_type.lower().startswith("multipart/form-data;") or "\n" in content_type or "\r" in content_type:
        raise ValueError("Formato multipart necessário.")
    message = BytesParser(policy=default).parsebytes(b"Content-Type: " + content_type.encode("ascii") + b"\r\nMIME-Version: 1.0\r\n\r\n" + body)
    parts = [part for part in message.iter_parts() if part.get_param("name", header="content-disposition") == "file"]
    if len(parts) != 1:
        raise ValueError("Envie um único arquivo de áudio.")
    part = parts[0]
    audio = part.get_payload(decode=True)
    mime = part.get_content_type()
    suffix = {"audio/ogg":"ogg","audio/opus":"ogg","audio/mpeg":"mp3","audio/mp4":"m4a","audio/webm":"webm","audio/wav":"wav","audio/aac":"aac"}.get(mime)
    if not suffix or not audio or len(audio) > MAX_AUDIO:
        raise ValueError("Áudio inválido ou superior a 8 MB.")
    boundary = uuid.uuid4().hex
    b = boundary.encode()
    data = (b"--"+b+b'\r\nContent-Disposition: form-data; name="model"\r\n\r\n'+model.encode()+b'\r\n--'+b+
            b'\r\nContent-Disposition: form-data; name="file"; filename="audio.'+suffix.encode()+b'"\r\nContent-Type: '+mime.encode()+b'\r\n\r\n'+audio+b'\r\n--'+b+b'--\r\n')
    return "multipart/form-data; boundary="+boundary, data


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def upstream(config, content_type, body):
    ctype, data = multipart(content_type, body, config["model"])
    headers = {"Content-Type": ctype}
    if config["key"]:
        headers["Authorization"] = "Bearer " + config["key"]
    req = Request(config["endpoint"], data=data, headers=headers, method="POST")
    with build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=165) as response:
        result = json.loads(response.read(1024 * 1024))
    text = result.get("text")
    if not isinstance(text, str) or not text.strip() or len(text) > 100000:
        raise ValueError("O motor não retornou texto válido.")
    return {"text": text, "model": config["model"]}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass  # No audio, credentials, URL or conversation in logs.

    def reply(self, status, data, origin=None):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        if self.path != PATH or self.headers.get("Host") != f"127.0.0.1:{PORT}":
            self.reply(404, {"error":"Endpoint inválido."})
            return None
        try:
            config = settings()
        except (OSError, ValueError):
            self.reply(503, {"error":"Revise o .env."})
            return None
        if self.headers.get("Origin") != config["origin"]:
            self.reply(403, {"error":"Extensão não autorizada."})
            return None
        return config

    def do_OPTIONS(self):
        config = self.authorized()
        if config:
            self.reply(200, {}, config["origin"])

    def do_POST(self):
        config = self.authorized()
        if not config:
            return
        origin = config["origin"]
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BODY:
            self.reply(413, {"error":"Tamanho inválido."}, origin)
            return
        if not BUSY.acquire(blocking=False):
            self.reply(429, {"error":"Transcrição já em andamento."}, origin)
            return
        try:
            self.connection.settimeout(15)
            body = self.rfile.read(size)
            result = upstream(config, self.headers.get("Content-Type", ""), body)
            self.reply(200, result, origin)
        except HTTPError as exc:
            self.reply(exc.code if 400 <= exc.code < 600 else 502, {"error":"Motor retornou erro."}, origin)
        except (URLError, TimeoutError, OSError):
            self.reply(502, {"error":"Motor indisponível."}, origin)
        except (ValueError, TypeError):
            self.reply(400, {"error":"Configuração, áudio ou resposta inválida."}, origin)
        finally:
            BUSY.release()


if __name__ == "__main__":
    try:
        settings()
    except (OSError, ValueError) as exc:
        raise SystemExit(str(exc))
    with ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as server:
        print(f"Transcrição Host: http://127.0.0.1:{PORT}{PATH} (Ctrl+C para parar)")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
