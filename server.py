#!/usr/bin/env python3
"""
ANNIVERSARY TIMES — Zero-Dependency Local CMS & Static Server
Serves the public e-magazine (/) and the Admin Studio (/admin) directly without login,
with JSON persistence, multi-edition support, and local image uploads.
"""

import base64
import json
import mimetypes
import os
import re
import shutil
import time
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

MAX_BODY_BYTES = 16 * 1024 * 1024  # 16 MB for image uploads

ALLOWED_MEDIA_EXTS = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/mp4": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/aac": ".aac",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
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


class AnniversaryTimesHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:
        print(f"[AnniversaryTimes] {self.address_string()} - {format % args}")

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

    def send_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    # ---- Routing: GET ----
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path in ("/admin", "/admin/"):
            self.path = "/admin.html"
            return super().do_GET()

        if path == "/api/config":
            edition = qs.get("edition", [None])[0]
            cfg = load_config(edition)
            return self.send_json(cfg)

        if path == "/api/editions":
            meta = load_meta()
            items = []
            default_cfg = json.loads(ACTIVE_CONFIG_PATH.read_text(encoding="utf-8"))
            items.append({
                "slug": "default",
                "title": default_cfg.get("meta", {}).get("recipientName", "Azzam & Renra"),
                "age": default_cfg.get("meta", {}).get("age", 1),
                "isDefault": True,
            })
            for entry in meta.get("editions", []):
                p = get_edition_path(entry["slug"])
                if p.exists():
                    c = json.loads(p.read_text(encoding="utf-8"))
                    items.append({
                        "slug": entry["slug"],
                        "title": entry.get("title") or c.get("meta", {}).get("recipientName", entry["slug"]),
                        "age": c.get("meta", {}).get("age", 1),
                        "isDefault": False,
                    })
            return self.send_json({
                "storageMode": "local",
                "activeEdition": meta.get("activeEdition", "default"),
                "editions": items,
            })

        if path == "/api/uploads":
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
            orig_name = str(data.get("filename", "media"))
            match = re.match(r"^data:((?:image|audio)/[a-zA-Z0-9.+-]+);base64,(.+)$", data_url, re.S)
            if not match:
                return self.send_json({"error": "Format file tidak valid."}, 400)
            mime, b64_data = match.group(1).lower(), match.group(2)
            ext = ALLOWED_MEDIA_EXTS.get(mime)
            if not ext:
                return self.send_json({"error": f"Tipe file {mime} tidak didukung."}, 400)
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

        if path == "/api/config":
            data = self.read_json_body()
            if data is None:
                return
            edition = qs.get("edition", [None])[0] or load_meta().get("activeEdition", "default")
            target = get_edition_path(edition)
            target.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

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
        qs = parse_qs(parsed.query)

        if path == "/api/uploads" or path.startswith("/api/uploads/"):
            raw_name = qs.get("name", [None])[0]
            if not raw_name and path.startswith("/api/uploads/"):
                raw_name = path.split("/api/uploads/", 1)[1]
            if not raw_name:
                return self.send_json({"error": "Missing file name"}, 400)
            fname = Path(raw_name).name
            target = UPLOAD_DIR / fname
            if target.exists() and target.is_file():
                target.unlink()
                return self.send_json({"ok": True})
            return self.send_json({"error": "File tidak ditemukan"}, 404)

        if path == "/api/editions" or path.startswith("/api/editions/"):
            raw_slug = qs.get("slug", [None])[0]
            if not raw_slug and path.startswith("/api/editions/"):
                raw_slug = path.split("/api/editions/", 1)[1]
            if not raw_slug:
                return self.send_json({"error": "Missing slug"}, 400)
            slug = slugify(raw_slug)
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
    server = ThreadingHTTPServer(("0.0.0.0", port), AnniversaryTimesHandler)
    print(f"ANNIVERSARY TIMES server running:")
    print(f"  Public Magazine : http://localhost:{port}/")
    print(f"  Admin Studio    : http://localhost:{port}/admin")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    run(port)
