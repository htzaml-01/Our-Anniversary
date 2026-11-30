const {
  hasBlobStorage,
  slugify,
  loadMeta,
  saveMeta,
  loadConfig,
  writeBlobJson,
  editionBlobPath,
  deleteEdition,
} = require("./_storage");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      if (!hasBlobStorage()) {
        const cfg = await loadConfig("default");
        return res.status(200).json({
          storageMode: "static",
          activeEdition: "default",
          editions: [
            {
              slug: "default",
              title: cfg?.meta?.recipientName || "Azzam & Renra",
              age: cfg?.meta?.age || 1,
              isDefault: true,
            },
          ],
        });
      }

      const meta = await loadMeta();
      const defaultCfg = await loadConfig("default");
      const items = [
        {
          slug: "default",
          title: defaultCfg?.meta?.recipientName || "Azzam & Renra",
          age: defaultCfg?.meta?.age || 1,
          isDefault: true,
        },
      ];

      for (const entry of meta.editions) {
        const c = await loadConfig(entry.slug);
        items.push({
          slug: entry.slug,
          title: entry.title || c?.meta?.recipientName || entry.slug,
          age: c?.meta?.age || 1,
          isDefault: false,
        });
      }

      return res.status(200).json({
        storageMode: "vercel-blob",
        activeEdition: meta.activeEdition || "default",
        editions: items,
      });
    }

    if (req.method === "POST") {
      if (!hasBlobStorage()) {
        return res.status(501).json({ error: "Aktifkan Vercel Blob untuk multi-edisi.", needsBlob: true });
      }
      const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const action = data.action || "create";
      const meta = await loadMeta();

      if (action === "create") {
        const title = String(data.title || "").trim() || "New Edition";
        let slug = slugify(data.slug || title);
        if (slug === "default") slug = `${slug}-${Date.now()}`;
        const sourceCfg = await loadConfig(data.fromEdition);
        sourceCfg.meta = sourceCfg.meta || {};
        sourceCfg.meta.recipientName = title;
        sourceCfg.meta.recipientNameUpper = title.toUpperCase();

        await writeBlobJson(editionBlobPath(slug), sourceCfg);
        meta.editions = meta.editions.filter((e) => e.slug !== slug);
        meta.editions.push({ slug, title });
        meta.activeEdition = slug;
        await saveMeta(meta);

        return res.status(200).json({ ok: true, slug, config: sourceCfg });
      }

      if (action === "activate") {
        const slug = String(data.slug || "default");
        meta.activeEdition = slug;
        await saveMeta(meta);
        const cfg = await loadConfig(slug);
        return res.status(200).json({ ok: true, activeEdition: slug, config: cfg });
      }

      return res.status(400).json({ error: "Unknown action" });
    }

    if (req.method === "DELETE") {
      if (!hasBlobStorage()) {
        return res.status(501).json({ error: "Vercel Blob belum aktif.", needsBlob: true });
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
