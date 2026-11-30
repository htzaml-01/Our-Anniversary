const fs = require("fs");
const path = require("path");
const { put, list, del } = require("@vercel/blob");

const ROOT_DIR = process.cwd();
const DEFAULT_CONFIG_PATH = path.join(ROOT_DIR, "data", "default-config.json");
const LOCAL_CONFIG_PATH = path.join(ROOT_DIR, "data", "config.json");

const BLOB_PREFIX = "anniversary-cms/";
const META_KEY = `${BLOB_PREFIX}meta.json`;
const UPLOAD_PREFIX = `${BLOB_PREFIX}uploads/`;

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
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

async function fetchBlobJson(pathname) {
  if (!hasBlobStorage()) return null;
  const { blobs } = await list({ prefix: pathname, limit: 10 });
  const exact = blobs.find((b) => b.pathname === pathname);
  if (!exact) return null;
  const res = await fetch(exact.url, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

async function writeBlobJson(pathname, data) {
  const blob = await put(pathname, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
    cacheControlMaxAge: 0,
  });
  return blob;
}

function editionBlobPath(slug) {
  if (!slug || slug === "default") return `${BLOB_PREFIX}config.json`;
  return `${BLOB_PREFIX}editions/${slugify(slug)}.json`;
}

async function loadMeta() {
  const meta = await fetchBlobJson(META_KEY);
  if (meta && typeof meta === "object") {
    return {
      activeEdition: meta.activeEdition || "default",
      editions: Array.isArray(meta.editions) ? meta.editions : [],
    };
  }
  return { activeEdition: "default", editions: [] };
}

async function saveMeta(meta) {
  await writeBlobJson(META_KEY, meta);
}

async function loadConfig(edition) {
  if (!hasBlobStorage()) {
    return readBundledDefault();
  }
  if (edition) {
    const cfg = await fetchBlobJson(editionBlobPath(edition));
    if (cfg) return cfg;
  }
  const meta = await loadMeta();
  const active = meta.activeEdition || "default";
  const cfg = await fetchBlobJson(editionBlobPath(active));
  if (cfg) return cfg;
  return readBundledDefault();
}

async function saveConfig(edition, data) {
  const targetSlug = edition || (await loadMeta()).activeEdition || "default";
  await writeBlobJson(editionBlobPath(targetSlug), data);
  if (targetSlug !== "default") {
    const meta = await loadMeta();
    for (const entry of meta.editions) {
      if (entry.slug === targetSlug) {
        entry.title = data?.meta?.recipientName || targetSlug;
      }
    }
    await saveMeta(meta);
  }
  return targetSlug;
}

async function listUploads() {
  if (!hasBlobStorage()) return [];
  const { blobs } = await list({ prefix: UPLOAD_PREFIX, limit: 200 });
  return blobs
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
    .map((b) => ({
      name: b.pathname.replace(UPLOAD_PREFIX, ""),
      url: b.url,
      size: b.size || 0,
    }));
}

async function deleteBlobByUrlOrName(urlOrName) {
  if (!hasBlobStorage()) return false;
  if (String(urlOrName).startsWith("http")) {
    await del(urlOrName);
    return true;
  }
  const safeName = path.basename(String(urlOrName));
  const { blobs } = await list({ prefix: `${UPLOAD_PREFIX}${safeName}`, limit: 5 });
  const match = blobs.find((b) => b.pathname === `${UPLOAD_PREFIX}${safeName}`);
  if (!match) return false;
  await del(match.url);
  return true;
}

async function deleteEdition(slug) {
  const safe = slugify(slug);
  if (safe === "default") throw new Error("Edisi default tidak bisa dihapus.");
  const targetPath = editionBlobPath(safe);
  const { blobs } = await list({ prefix: targetPath, limit: 5 });
  const match = blobs.find((b) => b.pathname === targetPath);
  if (match) await del(match.url);

  const meta = await loadMeta();
  meta.editions = meta.editions.filter((e) => e.slug !== safe);
  if (meta.activeEdition === safe) meta.activeEdition = "default";
  await saveMeta(meta);
  return meta.activeEdition;
}

module.exports = {
  BLOB_PREFIX,
  UPLOAD_PREFIX,
  hasBlobStorage,
  slugify,
  readBundledDefault,
  readPureDefault,
  fetchBlobJson,
  writeBlobJson,
  editionBlobPath,
  loadMeta,
  saveMeta,
  loadConfig,
  saveConfig,
  listUploads,
  deleteBlobByUrlOrName,
  deleteEdition,
  put,
};
