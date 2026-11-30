const { hasBlobStorage, readPureDefault, saveConfig } = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const defaultCfg = readPureDefault();
    if (!hasBlobStorage()) {
      return res.status(200).json({ ok: true, storageMode: "static", config: defaultCfg });
    }
    const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    await saveConfig(data.edition || null, defaultCfg);
    return res.status(200).json({ ok: true, config: defaultCfg });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
