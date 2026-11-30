const {
  getStorageMode,
  listEditions,
  createEdition,
  activateEdition,
  deleteEdition,
} = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const mode = getStorageMode();

  try {
    if (req.method === "GET") {
      const payload = await listEditions();
      return res.status(200).json(payload);
    }

    if (req.method === "POST") {
      if (mode === "static") {
        return res.status(501).json({
          error: "Hubungkan Supabase untuk menggunakan multi-edisi.",
          needsCloud: true,
        });
      }
      const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const action = data.action || "create";

      if (action === "create") {
        const result = await createEdition({
          title: data.title,
          slug: data.slug,
          fromEdition: data.fromEdition,
        });
        return res.status(200).json(result);
      }

      if (action === "activate") {
        const result = await activateEdition(String(data.slug || "default"));
        return res.status(200).json(result);
      }

      return res.status(400).json({ error: "Unknown action" });
    }

    if (req.method === "DELETE") {
      if (mode === "static") {
        return res.status(501).json({ error: "Cloud storage belum aktif.", needsCloud: true });
      }
      const slug = req.query?.slug;
      if (!slug) return res.status(400).json({ error: "Missing slug" });
      const activeEdition = await deleteEdition(slug);
      return res.status(200).json({ ok: true, activeEdition });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
