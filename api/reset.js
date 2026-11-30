const { resetConfig } = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const result = await resetConfig(data.edition || null);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
