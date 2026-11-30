const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");
const { put, list, del } = require("@vercel/blob");

const ROOT_DIR = process.cwd();
const DEFAULT_CONFIG_PATH = path.join(ROOT_DIR, "data", "default-config.json");
const LOCAL_CONFIG_PATH = path.join(ROOT_DIR, "data", "config.json");

const SUPABASE_TABLE = "magazine_editions";
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "anniversary-media";
const SUPABASE_UPLOAD_FOLDER = "uploads";

const BLOB_PREFIX = "anniversary-cms/";
const BLOB_META_KEY = `${BLOB_PREFIX}meta.json`;
const BLOB_UPLOAD_PREFIX = `${BLOB_PREFIX}uploads/`;

let cachedSupabase = null;

function getSupabaseCreds() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    "";
  return { url: url.trim(), key: key.trim() };
}

function hasSupabase() {
  const { url, key } = getSupabaseCreds();
  return Boolean(url && key);
}

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function getStorageMode() {
  if (hasSupabase()) return "supabase";
  if (hasBlobStorage()) return "vercel-blob";
  return "static";
}

function getSupabase() {
  if (!cachedSupabase) {
    const { url, key } = getSupabaseCreds();
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabase;
}

function slugify(value) {
  const s = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s.slice(0, 48) || `edition-${Date.now()}`;
}

function readBundledDefault() {
  const p = fs.existsSync(LOCAL_CONFIG_PATH) ? LOCAL_CONFIG_PATH : DEFAULT_CONFIG_PATH;
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

function readPureDefault() {
  return JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, "utf-8"));
}

/* ==========================================================================
   SUPABASE BACKEND (Postgres `magazine_editions` + Storage `anniversary-media`)
   ========================================================================== */

async function sbEnsureDefaultRow() {
  const sb = getSupabase();
  const { data, error } = await sb
    .from(SUPABASE_TABLE)
    .select("slug, title, is_active, config")
    .eq("slug", "default")
    .maybeSingle();

  if (error) throw new Error(`Supabase error (${SUPABASE_TABLE}): ${error.message}`);
  if (data) return data;

  const def = readBundledDefault();
  const { count } = await sb
    .from(SUPABASE_TABLE)
    .select("slug", { count: "exact", head: true })
    .eq("is_active", true);

  const row = {
    slug: "default",
    title: def?.meta?.recipientName || "Azzam & Renra",
    is_active: !count,
    config: def,
    updated_at: new Date().toISOString(),
  };

  const { error: insErr } = await sb.from(SUPABASE_TABLE).upsert(row, { onConflict: "slug" });
  if (insErr) throw new Error(`Supabase seed error: ${insErr.message}`);
  return row;
}

async function sbLoadConfig(edition) {
  const sb = getSupabase();
  if (edition) {
    const safe = edition === "default" ? "default" : slugify(edition);
    const { data, error } = await sb
      .from(SUPABASE_TABLE)
      .select("config")
      .eq("slug", safe)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data?.config) return data.config;
  }

  // Otherwise load the currently active edition
  const { data: activeRow, error: actErr } = await sb
    .from(SUPABASE_TABLE)
    .select("config")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (actErr) throw new Error(actErr.message);
  if (activeRow?.config) return activeRow.config;

  const seeded = await sbEnsureDefaultRow();
  return seeded.config;
}

async function sbSaveConfig(edition, data) {
  const sb = getSupabase();
  await sbEnsureDefaultRow();

  let targetSlug = edition ? (edition === "default" ? "default" : slugify(edition)) : null;
  if (!targetSlug) {
    const { data: activeRow } = await sb
      .from(SUPABASE_TABLE)
      .select("slug")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    targetSlug = activeRow?.slug || "default";
  }

  const { data: existing } = await sb
    .from(SUPABASE_TABLE)
    .select("is_active")
    .eq("slug", targetSlug)
    .maybeSingle();

  const payload = {
    slug: targetSlug,
    title: data?.meta?.recipientName || targetSlug,
    is_active: existing ? Boolean(existing.is_active) : targetSlug === "default",
    config: data,
    updated_at: new Date().toISOString(),
  };

  const { error } = await sb.from(SUPABASE_TABLE).upsert(payload, { onConflict: "slug" });
  if (error) throw new Error(`Supabase save error: ${error.message}`);
  return targetSlug;
}

async function sbListEditions() {
  const sb = getSupabase();
  await sbEnsureDefaultRow();
  const { data, error } = await sb
    .from(SUPABASE_TABLE)
    .select("slug, title, is_active, config")
    .order("updated_at", { ascending: true });
  if (error) throw new Error(error.message);

  let activeEdition = "default";
  const editions = (data || []).map((row) => {
    if (row.is_active) activeEdition = row.slug;
    return {
      slug: row.slug,
      title: row.title || row.config?.meta?.recipientName || row.slug,
      age: row.config?.meta?.age || 1,
      isDefault: row.slug === "default",
    };
  });

  // Put default first
  editions.sort((a, b) => (a.isDefault ? -1 : b.isDefault ? 1 : 0));

  return {
    storageMode: "supabase",
    activeEdition,
    editions,
  };
}

async function sbCreateEdition({ title, slug, fromEdition }) {
  const sb = getSupabase();
  const cleanTitle = String(title || "").trim() || "New Edition";
  let cleanSlug = slugify(slug || cleanTitle);
  if (cleanSlug === "default") cleanSlug = `${cleanSlug}-${Date.now()}`;

  const sourceCfg = await sbLoadConfig(fromEdition || null);
  sourceCfg.meta = sourceCfg.meta || {};
  sourceCfg.meta.recipientName = cleanTitle;
  sourceCfg.meta.recipientNameUpper = cleanTitle.toUpperCase();

  // Deactivate previous active editions
  await sb.from(SUPABASE_TABLE).update({ is_active: false }).neq("slug", cleanSlug);

  const { error } = await sb.from(SUPABASE_TABLE).upsert(
    {
      slug: cleanSlug,
      title: cleanTitle,
      is_active: true,
      config: sourceCfg,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" }
  );
  if (error) throw new Error(error.message);

  return { ok: true, slug: cleanSlug, config: sourceCfg };
}

async function sbActivateEdition(slug) {
  const sb = getSupabase();
  const safe = slug === "default" ? "default" : slugify(slug);
  await sb.from(SUPABASE_TABLE).update({ is_active: false }).neq("slug", safe);
  const { error } = await sb
    .from(SUPABASE_TABLE)
    .update({ is_active: true, updated_at: new Date().toISOString() })
    .eq("slug", safe);
  if (error) throw new Error(error.message);
  const cfg = await sbLoadConfig(safe);
  return { ok: true, activeEdition: safe, config: cfg };
}

async function sbDeleteEdition(slug) {
  const sb = getSupabase();
  const safe = slugify(slug);
  if (safe === "default") throw new Error("Edisi default tidak bisa dihapus.");

  const { data: row } = await sb
    .from(SUPABASE_TABLE)
    .select("is_active")
    .eq("slug", safe)
    .maybeSingle();

  const { error } = await sb.from(SUPABASE_TABLE).delete().eq("slug", safe);
  if (error) throw new Error(error.message);

  if (row?.is_active) {
    await sb.from(SUPABASE_TABLE).update({ is_active: true }).eq("slug", "default");
  }
  const listRes = await sbListEditions();
  return listRes.activeEdition;
}

async function sbUploadImage({ filename, mime, buffer }) {
  const sb = getSupabase();
  const storagePath = `${SUPABASE_UPLOAD_FOLDER}/${filename}`;
  const { error } = await sb.storage.from(SUPABASE_BUCKET).upload(storagePath, buffer, {
    contentType: mime,
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Supabase Storage upload error: ${error.message}`);

  const { data } = sb.storage.from(SUPABASE_BUCKET).getPublicUrl(storagePath);
  return {
    ok: true,
    name: filename,
    url: data.publicUrl,
    size: buffer.length,
  };
}

async function sbListUploads() {
  const sb = getSupabase();
  const { data, error } = await sb.storage.from(SUPABASE_BUCKET).list(SUPABASE_UPLOAD_FOLDER, {
    limit: 200,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error) throw new Error(`Supabase Storage list error: ${error.message}`);

  return (data || [])
    .filter((f) => f.name && !f.name.startsWith("."))
    .map((f) => {
      const storagePath = `${SUPABASE_UPLOAD_FOLDER}/${f.name}`;
      const { data: pub } = sb.storage.from(SUPABASE_BUCKET).getPublicUrl(storagePath);
      return {
        name: f.name,
        url: pub.publicUrl,
        size: f.metadata?.size || 0,
      };
    });
}

async function sbDeleteUpload(urlOrName) {
  const sb = getSupabase();
  const safeName = path.basename(String(urlOrName).split("?")[0]);
  const storagePath = `${SUPABASE_UPLOAD_FOLDER}/${safeName}`;
  const { error } = await sb.storage.from(SUPABASE_BUCKET).remove([storagePath]);
  if (error) throw new Error(`Supabase Storage delete error: ${error.message}`);
  return true;
}

/* ==========================================================================
   VERCEL BLOB FALLBACK BACKEND
   ========================================================================== */

async function fetchBlobJson(pathname) {
  const { blobs } = await list({ prefix: pathname, limit: 10 });
  const exact = blobs.find((b) => b.pathname === pathname);
  if (!exact) return null;
  const res = await fetch(exact.url, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

async function writeBlobJson(pathname, data) {
  return put(pathname, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
    cacheControlMaxAge: 0,
  });
}

function blobEditionPath(slug) {
  if (!slug || slug === "default") return `${BLOB_PREFIX}config.json`;
  return `${BLOB_PREFIX}editions/${slugify(slug)}.json`;
}

async function blobLoadMeta() {
  const meta = await fetchBlobJson(BLOB_META_KEY);
  return {
    activeEdition: meta?.activeEdition || "default",
    editions: Array.isArray(meta?.editions) ? meta.editions : [],
  };
}

/* ==========================================================================
   UNIFIED PUBLIC INTERFACE
   ========================================================================== */

async function loadConfig(edition) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbLoadConfig(edition);
  if (mode === "vercel-blob") {
    if (edition) {
      const c = await fetchBlobJson(blobEditionPath(edition));
      if (c) return c;
    }
    const meta = await blobLoadMeta();
    const c = await fetchBlobJson(blobEditionPath(meta.activeEdition));
    return c || readBundledDefault();
  }
  return readBundledDefault();
}

async function saveConfig(edition, data) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbSaveConfig(edition, data);
  if (mode === "vercel-blob") {
    const meta = await blobLoadMeta();
    const target = edition || meta.activeEdition || "default";
    await writeBlobJson(blobEditionPath(target), data);
    if (target !== "default") {
      for (const e of meta.editions) {
        if (e.slug === target) e.title = data?.meta?.recipientName || target;
      }
      await writeBlobJson(BLOB_META_KEY, meta);
    }
    return target;
  }
  throw new Error("Cloud storage belum dikonfigurasi.");
}

async function listEditions() {
  const mode = getStorageMode();
  if (mode === "supabase") return sbListEditions();
  if (mode === "vercel-blob") {
    const meta = await blobLoadMeta();
    const def = await loadConfig("default");
    const items = [
      {
        slug: "default",
        title: def?.meta?.recipientName || "Azzam & Renra",
        age: def?.meta?.age || 1,
        isDefault: true,
      },
    ];
    for (const e of meta.editions) {
      const c = await loadConfig(e.slug);
      items.push({
        slug: e.slug,
        title: e.title || c?.meta?.recipientName || e.slug,
        age: c?.meta?.age || 1,
        isDefault: false,
      });
    }
    return { storageMode: "vercel-blob", activeEdition: meta.activeEdition, editions: items };
  }
  const def = readBundledDefault();
  return {
    storageMode: "static",
    activeEdition: "default",
    editions: [
      {
        slug: "default",
        title: def?.meta?.recipientName || "Azzam & Renra",
        age: def?.meta?.age || 1,
        isDefault: true,
      },
    ],
  };
}

async function createEdition(opts) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbCreateEdition(opts);
  if (mode === "vercel-blob") {
    const meta = await blobLoadMeta();
    const cleanTitle = String(opts.title || "").trim() || "New Edition";
    let cleanSlug = slugify(opts.slug || cleanTitle);
    if (cleanSlug === "default") cleanSlug = `${cleanSlug}-${Date.now()}`;
    const sourceCfg = await loadConfig(opts.fromEdition);
    sourceCfg.meta = sourceCfg.meta || {};
    sourceCfg.meta.recipientName = cleanTitle;
    sourceCfg.meta.recipientNameUpper = cleanTitle.toUpperCase();
    await writeBlobJson(blobEditionPath(cleanSlug), sourceCfg);
    meta.editions = meta.editions.filter((e) => e.slug !== cleanSlug);
    meta.editions.push({ slug: cleanSlug, title: cleanTitle });
    meta.activeEdition = cleanSlug;
    await writeBlobJson(BLOB_META_KEY, meta);
    return { ok: true, slug: cleanSlug, config: sourceCfg };
  }
  throw new Error("Hubungkan Supabase atau Vercel Blob untuk multi-edisi.");
}

async function activateEdition(slug) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbActivateEdition(slug);
  if (mode === "vercel-blob") {
    const meta = await blobLoadMeta();
    meta.activeEdition = slug;
    await writeBlobJson(BLOB_META_KEY, meta);
    return { ok: true, activeEdition: slug, config: await loadConfig(slug) };
  }
  throw new Error("Cloud storage belum aktif.");
}

async function deleteEdition(slug) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbDeleteEdition(slug);
  if (mode === "vercel-blob") {
    const safe = slugify(slug);
    if (safe === "default") throw new Error("Edisi default tidak bisa dihapus.");
    const targetPath = blobEditionPath(safe);
    const { blobs } = await list({ prefix: targetPath, limit: 5 });
    const match = blobs.find((b) => b.pathname === targetPath);
    if (match) await del(match.url);
    const meta = await blobLoadMeta();
    meta.editions = meta.editions.filter((e) => e.slug !== safe);
    if (meta.activeEdition === safe) meta.activeEdition = "default";
    await writeBlobJson(BLOB_META_KEY, meta);
    return meta.activeEdition;
  }
  throw new Error("Cloud storage belum aktif.");
}

async function uploadImage({ filename, mime, buffer }) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbUploadImage({ filename, mime, buffer });
  if (mode === "vercel-blob") {
    const blob = await put(`${BLOB_UPLOAD_PREFIX}${filename}`, buffer, {
      access: "public",
      addRandomSuffix: false,
      contentType: mime,
    });
    return { ok: true, name: filename, url: blob.url, size: buffer.length };
  }
  throw new Error("Cloud storage belum dikonfigurasi.");
}

async function listUploads() {
  const mode = getStorageMode();
  if (mode === "supabase") return sbListUploads();
  if (mode === "vercel-blob") {
    const { blobs } = await list({ prefix: BLOB_UPLOAD_PREFIX, limit: 200 });
    return blobs
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
      .map((b) => ({
        name: b.pathname.replace(BLOB_UPLOAD_PREFIX, ""),
        url: b.url,
        size: b.size || 0,
      }));
  }
  return [];
}

async function deleteUpload(urlOrName) {
  const mode = getStorageMode();
  if (mode === "supabase") return sbDeleteUpload(urlOrName);
  if (mode === "vercel-blob") {
    if (String(urlOrName).startsWith("http")) {
      await del(urlOrName);
      return true;
    }
    const safeName = path.basename(String(urlOrName));
    const { blobs } = await list({ prefix: `${BLOB_UPLOAD_PREFIX}${safeName}`, limit: 5 });
    const match = blobs.find((b) => b.pathname === `${BLOB_UPLOAD_PREFIX}${safeName}`);
    if (!match) return false;
    await del(match.url);
    return true;
  }
  throw new Error("Cloud storage belum aktif.");
}

async function resetConfig(edition) {
  const def = readPureDefault();
  if (getStorageMode() === "static") {
    return { ok: true, storageMode: "static", config: def };
  }
  await saveConfig(edition || null, def);
  return { ok: true, storageMode: getStorageMode(), config: def };
}

module.exports = {
  getStorageMode,
  loadConfig,
  saveConfig,
  listEditions,
  createEdition,
  activateEdition,
  deleteEdition,
  uploadImage,
  listUploads,
  deleteUpload,
  resetConfig,
};
