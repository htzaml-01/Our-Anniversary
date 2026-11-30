const { getStorageMode, loadConfig, saveConfig } = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const mode = getStorageMode();
  res.setHeader("X-Storage-Mode", mode);

  try {
    if (req.method === "GET") {
      const edition = req.query?.edition || null;
      const cfg = await loadConfig(edition);
      return res.status(200).json(cfg);
    }

    if (req.method === "PUT") {
      if (mode === "static") {
        return res.status(501).json({
          error: "Supabase / Vercel Blob belum dihubungkan.",
          needsCloud: true,
        });
      }
      const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const edition = req.query?.edition || null;
      const savedSlug = await saveConfig(edition, data);
      return res.status(200).json({ ok: true, storageMode: mode, edition: savedSlug });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
