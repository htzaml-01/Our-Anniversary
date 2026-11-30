const path = require("path");
const { hasBlobStorage, UPLOAD_PREFIX, put } = require("./_storage");

const ALLOWED_EXTS = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!hasBlobStorage()) {
    return res.status(501).json({
      error: "Vercel Blob belum dihubungkan.",
      needsBlob: true,
    });
  }

  try {
    const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const dataUrl = String(data.dataUrl || "");
    const origName = String(data.filename || "photo");
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    if (!match) {
      return res.status(400).json({ error: "Format gambar tidak valid." });
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_EXTS[mime];
    if (!ext) {
      return res.status(400).json({ error: `Tipe gambar ${mime} tidak didukung.` });
    }

    const buffer = Buffer.from(match[2], "base64");
    const stem = path
      .basename(origName, path.extname(origName))
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32) || "img";
    const filename = `${Date.now()}_${stem}${ext}`;

    const blob = await put(`${UPLOAD_PREFIX}${filename}`, buffer, {
      access: "public",
      addRandomSuffix: false,
      contentType: mime,
    });

    return res.status(200).json({
      ok: true,
      name: filename,
      url: blob.url,
      size: buffer.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Gagal mengupload gambar." });
  }
};
