#!/usr/bin/env python3
"""
BIRTHDAY TIMES — Zero-Dependency Local CMS & Static Server
Serves the public e-magazine (/) and the Admin CMS (/admin),
with JSON persistence, multi-edition support, and local image uploads.
"""

import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import shutil
import time
from http import cookies
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
EDITIONS_DIR = DATA_DIR / "editions"
UPLOAD_DIR = BASE_DIR / "assets" / "uploads"
DEFAULT_CONFIG_PATH = DATA_DIR / "default-config.json"
ACTIVE_CONFIG_PATH = DATA_DIR / "config.json"
META_PATH = DATA_DIR / "editions-meta.json"
AUTH_PATH = DATA_DIR / "auth.json"

MAX_BODY_BYTES = 16 * 1024 * 1024  # 16 MB for image uploads
SESSIONS: dict[str, float] = {}
SESSION_TTL = 60 * 60 * 24 * 7  # 7 days

ALLOWED_IMAGE_EXTS = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


def ensure_storage() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    EDITIONS_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    if not ACTIVE_CONFIG_PATH.exists() and DEFAULT_CONFIG_PATH.exists():
        shutil.copyfile(DEFAULT_CONFIG_PATH, ACTIVE_CONFIG_PATH)

    if not META_PATH.exists():
        META_PATH.write_text(
            json.dumps({"activeEdition": "default", "editions": []}, indent=2),
            encoding="utf-8",
        )

    if not AUTH_PATH.exists():
        salt = secrets.token_hex(16)
        pw_hash = hash_password("admin123", salt)
        AUTH_PATH.write_text(
            json.dumps({"salt": salt, "hash": pw_hash}, indent=2),
            encoding="utf-8",
        )


def hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000
    ).hex()


def verify_password(password: str) -> bool:
    auth = json.loads(AUTH_PATH.read_text(encoding="utf-8"))
    computed = hash_password(password, auth["salt"])
    return hmac.compare_digest(computed, auth["hash"])


def update_password(new_password: str) -> None:
    salt = secrets.token_hex(16)
    pw_hash = hash_password(new_password, salt)
    AUTH_PATH.write_text(
        json.dumps({"salt": salt, "hash": pw_hash}, indent=2),
        encoding="utf-8",
    )


def slugify(value: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]+", "-", value.strip().lower()).strip("-")
    return s[:48] or f"edition-{int(time.time())}"


def load_meta() -> dict:
    try:
        return json.loads(META_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {"activeEdition": "default", "editions": []}


def save_meta(meta: dict) -> None:
    META_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


def get_edition_path(slug: str) -> Path:
    if not slug or slug == "default":
        return ACTIVE_CONFIG_PATH
    safe = slugify(slug)
    return EDITIONS_DIR / f"{safe}.json"


def load_config(edition: str | None = None) -> dict:
    if edition:
        p = get_edition_path(edition)
        if p.exists():
            return json.loads(p.read_text(encoding="utf-8"))
    meta = load_meta()
    active = meta.get("activeEdition", "default")
    p = get_edition_path(active)
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    if ACTIVE_CONFIG_PATH.exists():
        return json.loads(ACTIVE_CONFIG_PATH.read_text(encoding="utf-8"))
    return json.loads(DEFAULT_CONFIG_PATH.read_text(encoding="utf-8"))


class BirthdayTimesHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:
        # Concise server logs
        print(f"[BirthdayTimes] {self.address_string()} - {format % args}")

    # ---- Auth Helpers ----
    def get_session_token(self) -> str | None:
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            return auth_header[7:].strip()
        cookie_header = self.headers.get("Cookie", "")
        if cookie_header:
            jar = cookies.SimpleCookie()
            jar.load(cookie_header)
            if "bt_admin_session" in jar:
                return jar["bt_admin_session"].value
        return None

    def is_authenticated(self) -> bool:
        token = self.get_session_token()
        if not token or token not in SESSIONS:
            return False
        if SESSIONS[token] < time.time():
            SESSIONS.pop(token, None)
            return False
        return True

    # ---- JSON Helpers ----
    def read_json_body(self) -> dict | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json({"error": "Invalid Content-Length"}, 400)
            return None
        if length > MAX_BODY_BYTES:
            self.send_json({"error": "Payload too large (max 16MB)"}, 413)
            return None
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_json({"error": "Invalid JSON body"}, 400)
            return None

    def send_json(self, payload: dict, status: int = 200, extra_headers: dict | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    # ---- Routing: GET ----
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        # Protect private auth file from direct static access
        if path.startswith("/data/auth"):
            self.send_error(403, "Forbidden")
            return

        # Clean /admin route
        if path in ("/admin", "/admin/"):
            self.path = "/admin.html"
            return super().do_GET()

        if path == "/api/auth/status":
            return self.send_json({"authenticated": self.is_authenticated()})

        if path == "/api/config":
            edition = qs.get("edition", [None])[0]
            cfg = load_config(edition)
            return self.send_json(cfg)

        if path == "/api/editions":
            if not self.is_authenticated():
                return self.send_json({"error": "Unauthorized"}, 401)
            meta = load_meta()
            # Include default + all saved custom editions
            items = []
            default_cfg = json.loads(ACTIVE_CONFIG_PATH.read_text(encoding="utf-8"))
            items.append({
                "slug": "default",
                "title": default_cfg.get("meta", {}).get("recipientName", "(name)"),
                "age": default_cfg.get("meta", {}).get("age", 24),
                "isDefault": True,
            })
            for entry in meta.get("editions", []):
                p = get_edition_path(entry["slug"])
                if p.exists():
                    c = json.loads(p.read_text(encoding="utf-8"))
                    items.append({
                        "slug": entry["slug"],
                        "title": entry.get("title") or c.get("meta", {}).get("recipientName", entry["slug"]),
                        "age": c.get("meta", {}).get("age", 24),
                        "isDefault": False,
                    })
            return self.send_json({
                "activeEdition": meta.get("activeEdition", "default"),
                "editions": items,
            })

        if path == "/api/uploads":
            if not self.is_authenticated():
                return self.send_json({"error": "Unauthorized"}, 401)
            files = []
            for p in sorted(UPLOAD_DIR.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
                if p.is_file() and not p.name.startswith("."):
                    files.append({
                        "name": p.name,
                        "url": f"assets/uploads/{p.name}",
                        "size": p.stat().st_size,
                    })
            return self.send_json({"uploads": files})

        return super().do_GET()

    # ---- Routing: POST ----
    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/login":
            data = self.read_json_body()
            if data is None:
                return
            password = str(data.get("password", ""))
            if not verify_password(password):
                return self.send_json({"error": "Password salah. Silakan coba lagi."}, 401)
            token = secrets.token_urlsafe(32)
            SESSIONS[token] = time.time() + SESSION_TTL
            cookie = f"bt_admin_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL}"
            return self.send_json({"ok": True, "token": token}, 200, {"Set-Cookie": cookie})

        if path == "/api/logout":
            token = self.get_session_token()
            if token:
                SESSIONS.pop(token, None)
            cookie = "bt_admin_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
            return self.send_json({"ok": True}, 200, {"Set-Cookie": cookie})

        if not self.is_authenticated():
            return self.send_json({"error": "Unauthorized"}, 401)

        if path == "/api/auth/password":
            data = self.read_json_body()
            if data is None:
                return
            current_pw = str(data.get("currentPassword", ""))
            new_pw = str(data.get("newPassword", "")).strip()
            if not verify_password(current_pw):
                return self.send_json({"error": "Password lama tidak cocok."}, 400)
            if len(new_pw) < 4:
                return self.send_json({"error": "Password baru minimal 4 karakter."}, 400)
            update_password(new_pw)
            return self.send_json({"ok": True, "message": "Password admin berhasil diperbarui!"})

        if path == "/api/reset":
            data = self.read_json_body() or {}
            edition = data.get("edition") or load_meta().get("activeEdition", "default")
            default_cfg = json.loads(DEFAULT_CONFIG_PATH.read_text(encoding="utf-8"))
            target_path = get_edition_path(edition)
            target_path.write_text(json.dumps(default_cfg, indent=2, ensure_ascii=False), encoding="utf-8")
            return self.send_json({"ok": True, "config": default_cfg})

        if path == "/api/editions":
            data = self.read_json_body()
            if data is None:
                return
            action = data.get("action", "create")
            meta = load_meta()

            if action == "create":
                title = str(data.get("title", "")).strip() or "New Edition"
                slug = slugify(data.get("slug") or title)
                if slug == "default":
                    slug = f"{slug}-{int(time.time())}"
                # Clone from source edition or current active
                source_cfg = load_config(data.get("fromEdition"))
                source_cfg.setdefault("meta", {})["recipientName"] = title
                source_cfg["meta"]["recipientNameUpper"] = title.upper()
                dest = get_edition_path(slug)
                dest.write_text(json.dumps(source_cfg, indent=2, ensure_ascii=False), encoding="utf-8")

                editions = [e for e in meta.get("editions", []) if e["slug"] != slug]
                editions.append({"slug": slug, "title": title})
                meta["editions"] = editions
                meta["activeEdition"] = slug
                save_meta(meta)
                return self.send_json({"ok": True, "slug": slug, "config": source_cfg})

            if action == "activate":
                slug = str(data.get("slug", "default"))
                p = get_edition_path(slug)
                if not p.exists():
                    return self.send_json({"error": "Edition not found"}, 404)
                meta["activeEdition"] = slug
                save_meta(meta)
                return self.send_json({"ok": True, "activeEdition": slug, "config": load_config(slug)})

            return self.send_json({"error": "Unknown action"}, 400)

        if path == "/api/upload":
            data = self.read_json_body()
            if data is None:
                return
            data_url = str(data.get("dataUrl", ""))
            orig_name = str(data.get("filename", "photo"))
            match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", data_url, re.S)
            if not match:
                return self.send_json({"error": "Format gambar tidak valid."}, 400)
            mime, b64_data = match.group(1).lower(), match.group(2)
            ext = ALLOWED_IMAGE_EXTS.get(mime)
            if not ext:
                return self.send_json({"error": f"Tipe gambar {mime} tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF."}, 400)
            try:
                binary = base64.b64decode(b64_data)
            except Exception:
                return self.send_json({"error": "Gagal mendekode data gambar."}, 400)

            stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", Path(orig_name).stem).strip("_")[:32] or "img"
            filename = f"{int(time.time() * 1000)}_{stem}{ext}"
            out_path = UPLOAD_DIR / filename
            out_path.write_bytes(binary)
            return self.send_json({
                "ok": True,
                "name": filename,
                "url": f"assets/uploads/{filename}",
                "size": len(binary),
            })

        return self.send_json({"error": "Endpoint not found"}, 404)

    # ---- Routing: PUT ----
    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if not self.is_authenticated():
            return self.send_json({"error": "Unauthorized"}, 401)

        if path == "/api/config":
            data = self.read_json_body()
            if data is None:
                return
            edition = qs.get("edition", [None])[0] or load_meta().get("activeEdition", "default")
            target = get_edition_path(edition)
            target.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

            # Sync title in editions meta if custom edition
            if edition != "default":
                meta = load_meta()
                for entry in meta.get("editions", []):
                    if entry["slug"] == edition:
                        entry["title"] = data.get("meta", {}).get("recipientName", edition)
                save_meta(meta)

            return self.send_json({"ok": True, "edition": edition})

        return self.send_json({"error": "Endpoint not found"}, 404)

    # ---- Routing: DELETE ----
    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if not self.is_authenticated():
            return self.send_json({"error": "Unauthorized"}, 401)

        if path.startswith("/api/uploads/"):
            fname = Path(path.split("/api/uploads/", 1)[1]).name
            target = UPLOAD_DIR / fname
            if target.exists() and target.is_file():
                target.unlink()
                return self.send_json({"ok": True})
            return self.send_json({"error": "File tidak ditemukan"}, 404)

        if path.startswith("/api/editions/"):
            slug = slugify(path.split("/api/editions/", 1)[1])
            if slug == "default":
                return self.send_json({"error": "Edisi default tidak bisa dihapus."}, 400)
            p = get_edition_path(slug)
            if p.exists():
                p.unlink()
            meta = load_meta()
            meta["editions"] = [e for e in meta.get("editions", []) if e["slug"] != slug]
            if meta.get("activeEdition") == slug:
                meta["activeEdition"] = "default"
            save_meta(meta)
            return self.send_json({"ok": True, "activeEdition": meta["activeEdition"]})

        return self.send_json({"error": "Endpoint not found"}, 404)


def run(port: int = 8080) -> None:
    ensure_storage()
    mimetypes.add_type("image/webp", ".webp")
    server = ThreadingHTTPServer(("0.0.0.0", port), BirthdayTimesHandler)
    print(f"BIRTHDAY TIMES server running:")
    print(f"  Public Magazine : http://localhost:{port}/")
    print(f"  Admin Panel     : http://localhost:{port}/admin")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    run(port)
