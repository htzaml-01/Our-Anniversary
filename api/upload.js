const path = require("path");
const { getStorageMode, uploadImage } = require("./_storage");

const ALLOWED_EXTS = {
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
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const mode = getStorageMode();
  if (mode === "static") {
    return res.status(501).json({
      error: "Supabase Storage belum dihubungkan.",
      needsCloud: true,
    });
  }

  try {
    const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const dataUrl = String(data.dataUrl || "");
    const origName = String(data.filename || "media");
    const match = dataUrl.match(/^data:((?:image|audio)\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    if (!match) {
      return res.status(400).json({ error: "Format file tidak valid (harus gambar atau audio)." });
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_EXTS[mime];
    if (!ext) {
      return res.status(400).json({ error: `Tipe file ${mime} tidak didukung.` });
    }

    const buffer = Buffer.from(match[2], "base64");
    const stem =
      path
        .basename(origName, path.extname(origName))
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 32) || "img";
    const filename = `${Date.now()}_${stem}${ext}`;

    const uploaded = await uploadImage({ filename, mime, buffer });
    return res.status(200).json({ ...uploaded, storageMode: mode });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Gagal mengupload gambar." });
  }
};
