const { hasBlobStorage, loadConfig, saveConfig } = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const edition = req.query?.edition || null;
      const cfg = await loadConfig(edition);
      res.setHeader("X-Storage-Mode", hasBlobStorage() ? "vercel-blob" : "static");
      return res.status(200).json(cfg);
    }

    if (req.method === "PUT") {
      if (!hasBlobStorage()) {
        return res.status(501).json({
          error: "Vercel Blob belum dihubungkan.",
          needsBlob: true,
        });
      }
      const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const edition = req.query?.edition || null;
      const savedSlug = await saveConfig(edition, data);
      return res.status(200).json({ ok: true, edition: savedSlug });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
