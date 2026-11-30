const { hasBlobStorage, listUploads, deleteBlobByUrlOrName } = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const uploads = await listUploads();
      return res.status(200).json({
        storageMode: hasBlobStorage() ? "vercel-blob" : "static",
        uploads,
      });
    }

    if (req.method === "DELETE") {
      if (!hasBlobStorage()) {
        return res.status(501).json({ error: "Vercel Blob belum aktif.", needsBlob: true });
      }
      const target = req.query?.url || req.query?.name;
      if (!target) return res.status(400).json({ error: "Missing url or name" });
      const deleted = await deleteBlobByUrlOrName(target);
      if (!deleted) return res.status(404).json({ error: "File tidak ditemukan" });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
