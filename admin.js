/* ==========================================================================
   BIRTHDAY TIMES — Admin Studio Controller (Photo-First Drag & Drop CMS)
   ========================================================================== */

(() => {
  const PHOTO_SLOTS = [
    { key: "heroCover", group: "main", label: "Cover Majalah (Hero)", slide: "Slide 1", scroll: "#top", defaultUrl: "assets/images/hero-cover.jpg", defaultPos: "center center" },
    { key: "envelopePhoto", group: "main", label: "Kartu Foto 3D Amplop", slide: "Slide 2", scroll: "#envelope", defaultUrl: "assets/images/envelope-photo.jpg", defaultPos: "center top" },
    { key: "cakePhoto", group: "main", label: "Foto Kue Ulang Tahun", slide: "Slide 4", scroll: "#cake", defaultUrl: "assets/images/cake-photo.jpg", defaultPos: "center center" },
    { key: "reflectionsBg", group: "main", label: "Background Reflections", slide: "Slide 7", scroll: "#reflections", defaultUrl: "assets/images/reflections-bg.jpg", defaultPos: "center center" },
    { key: "coupleBanner", group: "main", label: "Foto Banner Marquee", slide: "Slide 10", scroll: "#ticker", defaultUrl: "assets/images/couple-banner.jpg", defaultPos: "center center" },

    { key: "envRainbow", group: "stickers", label: "Stiker Amplop — Pelangi", slide: "Slide 2", scroll: "#envelope", sticker: true, defaultUrl: "assets/images/rainbow-sticker.png" },
    { key: "envStar", group: "stickers", label: "Stiker Amplop — Bintang", slide: "Slide 2", scroll: "#envelope", sticker: true, defaultUrl: "assets/images/star-sticker.png" },
    { key: "item1", group: "stickers", label: "Stiker 1 (Parfum)", slide: "Slide 11", scroll: "#insideherworld", sticker: true, defaultUrl: "assets/images/item-perfume.png" },
    { key: "item2", group: "stickers", label: "Stiker 2 (Tas)", slide: "Slide 11", scroll: "#insideherworld", sticker: true, defaultUrl: "assets/images/item-bag.png" },
    { key: "item3", group: "stickers", label: "Stiker 3 (Kamera)", slide: "Slide 11", scroll: "#insideherworld", sticker: true, defaultUrl: "assets/images/item-camera.png" },
    { key: "item4", group: "stickers", label: "Stiker 4 (Tiket)", slide: "Slide 11", scroll: "#insideherworld", sticker: true, defaultUrl: "assets/images/item-tickets.png" },
    { key: "item5", group: "stickers", label: "Stiker 5 (Buket Bunga)", slide: "Slide 11", scroll: "#insideherworld", sticker: true, defaultUrl: "assets/images/item-tulips.png" },

    { key: "roll1", group: "film", label: "Strip Film 35mm — Foto 1", slide: "Slide 12", scroll: "#cameraroll", defaultUrl: "assets/images/roll-1.jpg", defaultPos: "center center" },
    { key: "roll2", group: "film", label: "Strip Film 35mm — Foto 2", slide: "Slide 12", scroll: "#cameraroll", defaultUrl: "assets/images/roll-2.jpg", defaultPos: "center center" },
    { key: "roll3", group: "film", label: "Strip Film 35mm — Foto 3", slide: "Slide 12", scroll: "#cameraroll", defaultUrl: "assets/images/roll-3.jpg", defaultPos: "center center" },
    { key: "roll4", group: "film", label: "Strip Film 35mm — Foto 4", slide: "Slide 12", scroll: "#cameraroll", defaultUrl: "assets/images/roll-4.jpg", defaultPos: "center center" },

    { key: "photoroll1", group: "roll", label: "Photo Roll — Strip 1", slide: "Slide 15", scroll: "#happybirthday", defaultUrl: "assets/images/photoroll-1.jpg", defaultPos: "center top" },
    { key: "photoroll2", group: "roll", label: "Photo Roll — Strip 2", slide: "Slide 15", scroll: "#happybirthday", defaultUrl: "assets/images/photoroll-2.jpg", defaultPos: "center center" },
    { key: "photoroll3", group: "roll", label: "Photo Roll — Kiri Bawah", slide: "Slide 15", scroll: "#happybirthday", defaultUrl: "assets/images/envelope-photo.jpg", defaultPos: "center center" },
    { key: "photoroll4", group: "roll", label: "Photo Roll — Kanan Bawah", slide: "Slide 15", scroll: "#happybirthday", defaultUrl: "assets/images/photoroll-4.jpg", defaultPos: "center center" },
    { key: "photorollFull", group: "roll", label: "Photo Roll — Foto Penuh", slide: "Slide 15", scroll: "#happybirthday", defaultUrl: "assets/images/photoroll-bg.jpg", defaultPos: "center center" },
    { key: "footerOuter", group: "roll", label: "Footer — Foto Luar (Paris)", slide: "Slide 16", scroll: "#footer", defaultUrl: "assets/images/footer-outer.jpg", defaultPos: "center center" },
    { key: "footerInner", group: "roll", label: "Footer — Foto Dalam", slide: "Slide 16", scroll: "#footer", defaultUrl: "assets/images/footer-inner.jpg", defaultPos: "center center" },
  ];

  const FOCAL_OPTIONS = [
    { label: "Atas", value: "center top" },
    { label: "Tengah", value: "center center" },
    { label: "Bawah", value: "center bottom" },
  ];

  let config = null;
  let storageMode = "local"; // "local" | "vercel-blob" | "static"
  let currentEdition = "default";
  let activeDefaultEdition = "default";
  let editionsList = [];
  let uploadedMedia = [];
  let activePhotoFilter = "all";
  let pickerTargetSlot = null;
  let isDirty = false;
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     IndexedDB Fallback (used only when deployed statically without Blob)
     ------------------------------------------------------------------------ */
  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("AnniversaryTimesDB", 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await idbOpen();
      return await new Promise((resolve) => {
        const tx = db.transaction("kv", "readonly");
        const r = tx.objectStore("kv").get(key);
        r.onsuccess = () => resolve(r.result || null);
        r.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(key, val) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbDelete(key) {
    const db = await idbOpen();
    return new Promise((resolve) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function showToast(msg) {
    const el = $("#adminToast");
    el.textContent = msg;
    el.classList.add("is-shown");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-shown"), 2800);
  }

  function setDirty(dirty) {
    isDirty = dirty;
    const badge = $("#saveStatus");
    if (!badge) return;
    badge.textContent = dirty ? "Belum disimpan" : "Tersimpan";
    badge.classList.toggle("is-dirty", dirty);
  }

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, key) => (acc ? acc[key] : undefined), obj);
  }

  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (cur[parts[i]] == null || typeof cur[parts[i]] !== "object") {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function toOrdinal(num) {
    const n = parseInt(num, 10);
    if (Number.isNaN(n)) return `${num}th`;
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    if (n % 10 === 1) return `${n}st`;
    if (n % 10 === 2) return `${n}nd`;
    if (n % 10 === 3) return `${n}rd`;
    return `${n}th`;
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function pushLivePreview() {
    const frame = $("#previewFrame");
    if (frame && frame.contentWindow && config) {
      frame.contentWindow.postMessage({ type: "BT_LIVE_CONFIG", config }, "*");
    }
  }

  function scrollPreviewTo(selector) {
    const frame = $("#previewFrame");
    if (frame && frame.contentWindow && selector) {
      frame.contentWindow.postMessage({ type: "BT_SCROLL_TO", selector }, "*");
    }
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca file"));
      reader.readAsDataURL(file);
    });
  }

  function prepareImageDataUrl(file, keepTransparency = false) {
    return new Promise((resolve, reject) => {
      if (file.type === "image/gif") {
        return readFileAsDataUrl(file).then(resolve, reject);
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File gambar rusak atau tidak didukung."));
        img.onload = () => {
          const maxDim = keepTransparency ? 1200 : 1800;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = keepTransparency || file.type === "image/png" ? "image/png" : "image/jpeg";
          const dataUrl = outMime === "image/png"
            ? canvas.toDataURL("image/png")
            : canvas.toDataURL("image/jpeg", 0.88);
          resolve(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(file, isSticker = false) {
    if (!file.type.startsWith("image/")) {
      throw new Error("File harus berupa gambar (JPG, PNG, WEBP, atau GIF).");
    }
    const dataUrl = await prepareImageDataUrl(file, isSticker);

    if (storageMode === "static") {
      // Save directly in browser gallery (IndexedDB) when Vercel Blob is not connected yet
      const item = {
        name: `${Date.now()}_${file.name}`,
        url: dataUrl,
        size: Math.round((dataUrl.length * 3) / 4),
      };
      const existing = (await idbGet("browserUploads")) || [];
      existing.unshift(item);
      await idbSet("browserUploads", existing.slice(0, 60));
      return item;
    }

    return api("/api/upload", {
      method: "POST",
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
  }

  /* ------------------------------------------------------------------------
     Direct Studio Boot (No Password Gate)
     ------------------------------------------------------------------------ */
  async function bootStudio() {
    if (window.location.protocol === "file:") {
      showToast("Buka lewat http://localhost:8080/admin agar upload & simpan foto berjalan.");
      return;
    }
    try {
      await loadAllStudioData();
    } catch (err) {
      showToast(`Gagal memuat data dari server: ${err.message}`);
    }
  }

  /* ------------------------------------------------------------------------
     Load Editions, Media Gallery & Active Config
     ------------------------------------------------------------------------ */
  let lastStorageError = "";

  function updateStorageBanner() {
    const banner = $("#storageBanner");
    const pill = $("#storagePill");

    if (pill) {
      pill.classList.remove("is-supabase", "is-local", "is-static");
      if (storageMode === "supabase") {
        pill.textContent = "● Supabase";
        pill.classList.add("is-supabase");
      } else if (storageMode === "vercel-blob") {
        pill.textContent = "● Blob";
        pill.classList.add("is-supabase");
      } else if (storageMode === "local") {
        pill.textContent = "● Local";
        pill.classList.add("is-local");
      } else {
        pill.textContent = "● Browser";
        pill.classList.add("is-static");
      }
    }

    if (!banner) return;
    if (lastStorageError) {
      banner.innerHTML =
        `<strong>Supabase Error:</strong> <code>${lastStorageError}</code><br/>Pastikan sudah menjalankan <code>supabase/schema.sql</code> di Supabase SQL Editor dan mengisi <code>SUPABASE_URL</code> + <code>SUPABASE_SERVICE_ROLE_KEY</code> di Vercel Environment Variables lalu <strong>Redeploy</strong>.`;
      banner.classList.remove("hidden");
    } else if (storageMode === "static") {
      banner.innerHTML =
        "<strong>Mode Browser Lokal (Supabase belum terhubung):</strong> Foto &amp; perubahan saat ini hanya tersimpan di HP/browser ini saja. Agar tersimpan ke <strong>Supabase</strong> dan tampil ke semua HP: jalankan <code>supabase/schema.sql</code> di Supabase SQL Editor, lalu isi <code>SUPABASE_URL</code> &amp; <code>SUPABASE_SERVICE_ROLE_KEY</code> di Vercel &rarr; Settings &rarr; Environment Variables &rarr; lalu klik <strong>Redeploy</strong>.";
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
  }

  async function loadAllStudioData() {
    lastStorageError = "";
    try {
      const edRes = await fetch("/api/editions", { cache: "no-store" });
      const edData = await edRes.json().catch(() => ({}));
      if (!edRes.ok) {
        lastStorageError = edData.error || `HTTP ${edRes.status}`;
        throw new Error(lastStorageError);
      }

      const uploadsData = await api("/api/uploads").catch(() => ({ uploads: [] }));
      storageMode = edData.storageMode || "local";
      editionsList = edData.editions || [];
      activeDefaultEdition = edData.activeEdition || "default";
      currentEdition = activeDefaultEdition;
      uploadedMedia =
        storageMode === "static"
          ? (await idbGet("browserUploads")) || []
          : uploadsData.uploads || [];
    } catch {
      storageMode = "static";
      editionsList = [{ slug: "default", title: "Azzam & Renra", age: 1, isDefault: true }];
      activeDefaultEdition = "default";
      currentEdition = "default";
      uploadedMedia = (await idbGet("browserUploads")) || [];
    }

    updateStorageBanner();
    renderEditionSelector();
    renderGalleryGrid();
    await loadEditionConfig(currentEdition);
  }

  async function refreshUploads() {
    if (storageMode === "static") {
      uploadedMedia = (await idbGet("browserUploads")) || [];
      renderGalleryGrid();
      return;
    }
    try {
      const data = await api("/api/uploads");
      uploadedMedia = data.uploads || [];
      renderGalleryGrid();
    } catch {
      // ignore
    }
  }

  async function loadEditionConfig(slug) {
    currentEdition = slug;
    if (storageMode === "static") {
      const savedLocal = await idbGet("activeConfig");
      if (savedLocal && savedLocal.texts) {
        config = savedLocal;
      } else {
        try {
          config = await api("/api/config");
        } catch {
          const res = await fetch("./data/config.json", { cache: "no-store" });
          config = await res.json();
        }
      }
    } else {
      config = await api(`/api/config?edition=${encodeURIComponent(slug)}`);
    }
    if (!config.imagePositions) config.imagePositions = {};
    renderEditionSelector();
    populateAllFields();
    setDirty(false);
    updatePublicLinks();

    const frame = $("#previewFrame");
    const url = slug === "default" ? "/?preview=1" : `/?preview=1&edition=${encodeURIComponent(slug)}`;
    frame.src = url;
  }

  function updatePublicLinks() {
    const publicPath =
      currentEdition === activeDefaultEdition
        ? "/"
        : `/?edition=${encodeURIComponent(currentEdition)}`;
    $("#openLiveSiteBtn").href = publicPath;
  }

  function renderEditionSelector() {
    const select = $("#editionSelect");
    select.innerHTML = "";
    editionsList.forEach((ed) => {
      const opt = document.createElement("option");
      opt.value = ed.slug;
      const star = ed.slug === activeDefaultEdition ? " ★ (Utama)" : "";
      opt.textContent = `${ed.title || ed.slug} — ${ed.age || 24}${star}`;
      if (ed.slug === currentEdition) opt.selected = true;
      select.appendChild(opt);
    });

    $("#deleteEditionBtn").classList.toggle("hidden", currentEdition === "default");
    $("#setDefaultEditionBtn").classList.toggle("hidden", currentEdition === activeDefaultEdition);
  }

  $("#editionSelect").addEventListener("change", async (e) => {
    if (isDirty && !window.confirm("Ada perubahan belum disimpan. Pindah edisi tanpa menyimpan?")) {
      e.target.value = currentEdition;
      return;
    }
    await loadEditionConfig(e.target.value);
    showToast(`Membuka edisi: ${e.target.value}`);
  });

  /* ------------------------------------------------------------------------
     Populate All Form Fields From Config
     ------------------------------------------------------------------------ */
  function populateAllFields() {
    if (!config) return;

    $("#quickName").value =
      config.meta?.recipientName === "(name)" ? "" : config.meta?.recipientName || "";
    $("#quickAge").value = config.meta?.age || 24;
    $("#quickDay").value = parseInt(config.texts?.calendarNumbers?.[0] || "7", 10) || 7;

    $$("[data-path]").forEach((el) => {
      const val = getByPath(config, el.getAttribute("data-path"));
      el.value = val !== undefined && val !== null ? String(val) : "";
    });

    $$("[data-arr]").forEach((el) => {
      const arr = getByPath(config, el.getAttribute("data-arr"));
      const idx = parseInt(el.getAttribute("data-idx"), 10);
      el.value = Array.isArray(arr) && arr[idx] !== undefined ? String(arr[idx]) : "";
    });

    $$("[data-color]").forEach((el) => {
      const val = getByPath(config, el.getAttribute("data-color"));
      if (val && /^#[0-9a-fA-F]{6}$/.test(val)) {
        el.value = val;
      }
    });

    $("#reflectionsTextarea").value = (config.texts?.reflectionsLines || []).join("\n");
    $("#letterTextarea").value = (config.texts?.letterParagraphs || []).join("\n\n");
    const audioSel = $("#audioEnabledSelect");
    if (audioSel) {
      audioSel.value = config.audio?.enabled === false ? "false" : "true";
    }
    const audioSrcEl = $("#currentAudioSrc");
    if (audioSrcEl) {
      audioSrcEl.textContent = config.audio?.src || "assets/audio/every-breath-you-take.mp3";
    }

    renderTocEditor();
    renderTenThingsEditor();
    renderPhotosGrid();
    updateStats();
  }

  function updateStats() {
    $("#statPhotoCount").textContent = String(PHOTO_SLOTS.length);
    $("#statTenCount").textContent = String((config.texts?.tenThings || []).length);
  }

  /* ------------------------------------------------------------------------
     Auto-Save Helper (Used after photo upload/replace/crop)
     ------------------------------------------------------------------------ */
  async function saveCurrentConfig(silent = false) {
    const btn = $("#savePublishBtn");
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
    try {
      if (storageMode === "static") {
        await idbSet("activeConfig", config);
        setDirty(false);
        if (!silent) showToast("Tersimpan di browser ini! Hubungkan Supabase di Vercel agar sync ke semua HP.");
        return;
      }

      await api(`/api/config?edition=${encodeURIComponent(currentEdition)}`, {
        method: "PUT",
        body: JSON.stringify(config),
      });
      const edData = await api("/api/editions");
      editionsList = edData.editions || [];
      activeDefaultEdition = edData.activeEdition || "default";
      renderEditionSelector();
      setDirty(false);
      if (!silent) showToast("Berhasil disimpan & dipublikasikan!");
    } catch (err) {
      showToast(`Gagal menyimpan: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "Simpan & Publish";
    }
  }

  /* ------------------------------------------------------------------------
     PHOTO MANAGER (Drag & Drop, Focal Point, Gallery Picker, Bulk Upload)
     ------------------------------------------------------------------------ */
  function getFilteredSlots() {
    if (activePhotoFilter === "all") return PHOTO_SLOTS;
    return PHOTO_SLOTS.filter((s) => s.group === activePhotoFilter);
  }

  function renderPhotosGrid() {
    const grid = $("#photosGrid");
    if (!grid || !config) return;
    grid.innerHTML = "";

    const slots = getFilteredSlots();
    slots.forEach((slot) => {
      const rawVal = config.images ? config.images[slot.key] : undefined;
      const isRemoved = rawVal === "" || rawVal === null;
      const currentUrl = isRemoved ? "" : rawVal || slot.defaultUrl;
      const currentPos = config.imagePositions?.[slot.key] || slot.defaultPos || "center center";
      const isCustom = !isRemoved && currentUrl !== slot.defaultUrl;

      const card = document.createElement("div");
      card.className = `photo-card${isRemoved ? " is-removed" : ""}`;

      // Thumbnail + Drag & Drop Zone
      const thumbWrap = document.createElement("div");
      thumbWrap.className = `photo-thumb-wrap${slot.sticker ? " is-sticker" : ""}`;
      thumbWrap.style.cursor = "pointer";
      thumbWrap.title = "Klik untuk lihat di Live Preview, atau seret foto ke sini";
      thumbWrap.addEventListener("click", () => scrollPreviewTo(slot.scroll));

      const img = document.createElement("img");
      if (isRemoved) {
        const placeholder = document.createElement("div");
        placeholder.className = "photo-removed-placeholder";
        placeholder.innerHTML = `<span>&#128683;</span>${slot.sticker ? "Stiker dihapus" : "Foto dihapus"}`;
        thumbWrap.appendChild(placeholder);
      } else {
        img.src = currentUrl;
        img.alt = slot.label;
        if (!slot.sticker) img.style.objectPosition = currentPos;
        thumbWrap.appendChild(img);
      }

      const tag = document.createElement("span");
      tag.className = "photo-slide-tag";
      tag.textContent = slot.slide;

      const dropOverlay = document.createElement("div");
      dropOverlay.className = "photo-drop-overlay";
      dropOverlay.textContent = "Lepas foto di sini!";

      thumbWrap.append(tag, dropOverlay);

      if (isRemoved) {
        const badge = document.createElement("span");
        badge.className = "photo-custom-badge is-deleted";
        badge.textContent = "Dihapus";
        thumbWrap.appendChild(badge);
      } else if (isCustom) {
        const badge = document.createElement("span");
        badge.className = "photo-custom-badge";
        badge.textContent = "Foto Custom";
        thumbWrap.appendChild(badge);
      }

      // Card Body
      const body = document.createElement("div");
      body.className = "photo-card-body";

      const title = document.createElement("div");
      title.className = "photo-card-title";
      title.textContent = slot.label;

      const actions = document.createElement("div");
      actions.className = "photo-card-actions";

      const uploadLabel = document.createElement("label");
      uploadLabel.className = "btn btn-sage btn-sm file-btn";
      uploadLabel.textContent = isRemoved ? "Pasang Foto" : "Ganti Foto";

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png,image/webp,image/gif";
      fileInput.hidden = true;

      async function handleFileForSlot(file) {
        if (!file) return;
        uploadLabel.textContent = "Uploading...";
        try {
          const uploaded = await uploadImageFile(file, Boolean(slot.sticker));
          config.images[slot.key] = uploaded.url;
          pushLivePreview();
          scrollPreviewTo(slot.scroll);
          await saveCurrentConfig(true);
          await refreshUploads();
          renderPhotosGrid();
          showToast(`"${slot.label}" diganti & langsung tersimpan!`);
        } catch (err) {
          showToast(`Gagal upload: ${err.message}`);
          uploadLabel.textContent = isRemoved ? "Pasang Foto" : "Ganti Foto";
        }
      }

      fileInput.addEventListener("change", () => {
        const f = fileInput.files?.[0];
        fileInput.value = "";
        handleFileForSlot(f);
      });
      uploadLabel.appendChild(fileInput);

      // Drag & Drop handlers on the whole card
      ["dragenter", "dragover"].forEach((evName) => {
        card.addEventListener(evName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          card.classList.add("is-dragover");
        });
      });
      ["dragleave", "drop"].forEach((evName) => {
        card.addEventListener(evName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          card.classList.remove("is-dragover");
        });
      });
      card.addEventListener("drop", (e) => {
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFileForSlot(file);
      });

      const galleryBtn = document.createElement("button");
      galleryBtn.type = "button";
      galleryBtn.className = "btn btn-outline btn-sm";
      galleryBtn.textContent = "Galeri";
      galleryBtn.addEventListener("click", () => openGalleryPicker(slot));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-danger-outline btn-sm";
      deleteBtn.textContent = "Hapus";
      deleteBtn.disabled = isRemoved;
      deleteBtn.title = slot.sticker ? "Hapus stiker dari halaman majalah" : "Hapus gambar dari slot ini";
      deleteBtn.addEventListener("click", async () => {
        if (!config.images) config.images = {};
        config.images[slot.key] = "";
        pushLivePreview();
        scrollPreviewTo(slot.scroll);
        await saveCurrentConfig(true);
        renderPhotosGrid();
        showToast(`"${slot.label}" dihapus dari majalah!`);
      });

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "btn btn-ghost btn-sm";
      resetBtn.textContent = isRemoved ? "Pulihkan" : "Default";
      resetBtn.disabled = !isCustom && !isRemoved;
      resetBtn.addEventListener("click", async () => {
        config.images[slot.key] = slot.defaultUrl;
        if (config.imagePositions) delete config.imagePositions[slot.key];
        pushLivePreview();
        scrollPreviewTo(slot.scroll);
        await saveCurrentConfig(true);
        renderPhotosGrid();
        showToast(`"${slot.label}" dikembalikan ke default.`);
      });

      actions.append(uploadLabel, galleryBtn, deleteBtn, resetBtn);
      body.append(title, actions);

      // Focal Point Position selector (for non-sticker visible photos)
      if (!slot.sticker && !isRemoved) {
        const focalRow = document.createElement("div");
        focalRow.className = "focal-row";

        const focalLbl = document.createElement("span");
        focalLbl.className = "focal-label";
        focalLbl.textContent = "Posisi Crop";

        const focalGroup = document.createElement("div");
        focalGroup.className = "focal-group";

        FOCAL_OPTIONS.forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `focal-btn${currentPos === opt.value ? " active" : ""}`;
          btn.textContent = opt.label;
          btn.addEventListener("click", async () => {
            if (!config.imagePositions) config.imagePositions = {};
            config.imagePositions[slot.key] = opt.value;
            img.style.objectPosition = opt.value;
            focalGroup.querySelectorAll(".focal-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            pushLivePreview();
            scrollPreviewTo(slot.scroll);
            await saveCurrentConfig(true);
          });
          focalGroup.appendChild(btn);
        });

        focalRow.append(focalLbl, focalGroup);
        body.appendChild(focalRow);
      }

      // Direct URL input
      const urlInput = document.createElement("input");
      urlInput.type = "text";
      urlInput.className = "photo-url-input";
      urlInput.value = currentUrl;
      urlInput.placeholder = isRemoved ? "Slot kosong (dihapus) — tempel URL atau klik Pulihkan" : "Atau tempel link URL gambar...";
      urlInput.addEventListener("change", async () => {
        const val = urlInput.value.trim();
        config.images[slot.key] = val;
        if (val) img.src = val;
        pushLivePreview();
        scrollPreviewTo(slot.scroll);
        await saveCurrentConfig(true);
        renderPhotosGrid();
        showToast(val ? `URL "${slot.label}" diperbarui & disimpan!` : `"${slot.label}" dihapus dari majalah!`);
      });
      body.appendChild(urlInput);

      card.append(thumbWrap, body);
      grid.appendChild(card);
    });
  }

  // Filter chips
  $$("#photoFilterBar .filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      activePhotoFilter = chip.getAttribute("data-group") || "all";
      $$("#photoFilterBar .filter-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      renderPhotosGrid();
    });
  });

  // Bulk Upload into currently filtered slots
  $("#bulkUploadInput").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const targetSlots = getFilteredSlots();
    const count = Math.min(files.length, targetSlots.length);
    showToast(`Mengupload ${count} foto...`);

    let success = 0;
    for (let i = 0; i < count; i += 1) {
      try {
        const uploaded = await uploadImageFile(files[i], Boolean(targetSlots[i].sticker));
        config.images[targetSlots[i].key] = uploaded.url;
        success += 1;
      } catch (err) {
        showToast(`Gagal pada file ${files[i].name}: ${err.message}`);
      }
    }

    if (success > 0) {
      pushLivePreview();
      await saveCurrentConfig(true);
      await refreshUploads();
      renderPhotosGrid();
      showToast(`${success} foto berhasil dipasang & otomatis tersimpan!`);
    }
  });

  /* ------------------------------------------------------------------------
     MEDIA GALLERY TAB & PICKER MODAL
     ------------------------------------------------------------------------ */
  function renderGalleryGrid() {
    const grid = $("#galleryGrid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!uploadedMedia.length) {
      grid.innerHTML =
        '<div class="gallery-empty">Belum ada foto yang di-upload. Upload foto lewat tab <strong>Ganti Foto</strong> atau klik tombol <strong>+ Upload ke Galeri</strong> di atas.</div>';
      return;
    }

    uploadedMedia.forEach((item) => {
      const card = document.createElement("div");
      card.className = "gallery-item";

      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.name;
      img.title = "Klik untuk salin path gambar";
      img.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(item.url);
          showToast(`Path disalin: ${item.url}`);
        } catch {
          showToast(item.url);
        }
      });

      const bar = document.createElement("div");
      bar.className = "gallery-item-bar";

      const name = document.createElement("span");
      name.className = "gallery-item-name";
      name.textContent = `${item.name} (${formatBytes(item.size)})`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "tiny-icon-btn danger";
      delBtn.title = "Hapus file dari server";
      delBtn.innerHTML = "&times;";
      delBtn.addEventListener("click", async () => {
        if (!window.confirm(`Hapus permanen file "${item.name}"?`)) return;
        try {
          if (storageMode === "static") {
            const list = ((await idbGet("browserUploads")) || []).filter((u) => u.name !== item.name);
            await idbSet("browserUploads", list);
          } else {
            await api(
              `/api/uploads?name=${encodeURIComponent(item.name)}&url=${encodeURIComponent(item.url)}`,
              { method: "DELETE" }
            );
          }
          await refreshUploads();
          showToast("File berhasil dihapus.");
        } catch (err) {
          showToast(`Gagal hapus: ${err.message}`);
        }
      });

      bar.append(name, delBtn);
      card.append(img, bar);
      grid.appendChild(card);
    });
  }

  $("#galleryUploadInput").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    showToast(`Mengupload ${files.length} foto ke galeri...`);
    let count = 0;
    for (const f of files) {
      try {
        await uploadImageFile(f);
        count += 1;
      } catch (err) {
        showToast(`Gagal: ${err.message}`);
      }
    }
    await refreshUploads();
    showToast(`${count} foto ditambahkan ke Galeri!`);
  });

  async function openGalleryPicker(slot) {
    pickerTargetSlot = slot;
    $("#galleryPickerTitle").textContent = `Pilih Foto untuk: ${slot.label}`;
    await refreshUploads();

    const grid = $("#galleryPickerGrid");
    grid.innerHTML = "";

    if (!uploadedMedia.length) {
      grid.innerHTML =
        '<div class="gallery-empty">Galeri upload masih kosong. Upload foto terlebih dahulu menggunakan tombol <strong>Ganti Foto</strong>.</div>';
    } else {
      uploadedMedia.forEach((item) => {
        const card = document.createElement("div");
        card.className = "gallery-item";

        const img = document.createElement("img");
        img.src = item.url;
        img.alt = item.name;
        img.addEventListener("click", async () => {
          if (!pickerTargetSlot) return;
          config.images[pickerTargetSlot.key] = item.url;
          $("#galleryPickerModal").classList.add("hidden");
          pushLivePreview();
          scrollPreviewTo(pickerTargetSlot.scroll);
          await saveCurrentConfig(true);
          renderPhotosGrid();
          showToast(`Foto dipasang ke "${pickerTargetSlot.label}" & disimpan!`);
        });

        const bar = document.createElement("div");
        bar.className = "gallery-item-bar";
        bar.innerHTML = `<span class="gallery-item-name">${item.name}</span>`;

        card.append(img, bar);
        grid.appendChild(card);
      });
    }

    $("#galleryPickerModal").classList.remove("hidden");
  }

  $("#closeGalleryPicker").addEventListener("click", () => {
    $("#galleryPickerModal").classList.add("hidden");
  });

  /* ------------------------------------------------------------------------
     Dynamic Editors: TOC & 10 Things
     ------------------------------------------------------------------------ */
  function renderTocEditor() {
    const host = $("#tocEditorList");
    host.innerHTML = "";
    const items = config.texts?.tocItems || [];
    items.forEach((item, i) => {
      const row = document.createElement("div");
      row.className = "toc-row";

      const numIn = document.createElement("input");
      numIn.type = "text";
      numIn.value = item.num || "";
      numIn.placeholder = "Hal";
      numIn.addEventListener("input", () => {
        config.texts.tocItems[i].num = numIn.value;
        onConfigMutated();
      });

      const lblIn = document.createElement("input");
      lblIn.type = "text";
      lblIn.value = item.label || "";
      lblIn.placeholder = "Judul Bab";
      lblIn.addEventListener("input", () => {
        config.texts.tocItems[i].label = lblIn.value;
        onConfigMutated();
      });

      row.appendChild(numIn);
      row.appendChild(lblIn);
      host.appendChild(row);
    });
  }

  function renderTenThingsEditor() {
    const host = $("#tenEditorList");
    host.innerHTML = "";
    const list = config.texts?.tenThings || [];

    list.forEach((text, i) => {
      const row = document.createElement("div");
      row.className = "ten-row";

      const badge = document.createElement("div");
      badge.className = "ten-num";
      badge.textContent = String(i + 1);

      const ta = document.createElement("textarea");
      ta.value = text;
      ta.addEventListener("input", () => {
        config.texts.tenThings[i] = ta.value;
        onConfigMutated();
      });

      const actions = document.createElement("div");
      actions.className = "ten-row-actions";

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "tiny-icon-btn";
      upBtn.title = "Geser naik";
      upBtn.innerHTML = "&#8593;";
      upBtn.disabled = i === 0;
      upBtn.addEventListener("click", () => {
        [list[i - 1], list[i]] = [list[i], list[i - 1]];
        renderTenThingsEditor();
        onConfigMutated();
      });

      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "tiny-icon-btn";
      downBtn.title = "Geser turun";
      downBtn.innerHTML = "&#8595;";
      downBtn.disabled = i === list.length - 1;
      downBtn.addEventListener("click", () => {
        [list[i + 1], list[i]] = [list[i], list[i + 1]];
        renderTenThingsEditor();
        onConfigMutated();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "tiny-icon-btn danger";
      delBtn.title = "Hapus poin";
      delBtn.innerHTML = "&times;";
      delBtn.addEventListener("click", () => {
        list.splice(i, 1);
        renderTenThingsEditor();
        updateStats();
        onConfigMutated();
      });

      actions.append(upBtn, downBtn, delBtn);
      row.append(badge, ta, actions);
      host.appendChild(row);
    });
  }

  $("#addTenThingBtn").addEventListener("click", () => {
    config.texts.tenThings.push("Alasan baru yang membuatmu begitu spesial...");
    renderTenThingsEditor();
    updateStats();
    onConfigMutated();
  });

  /* ------------------------------------------------------------------------
     Live Input Bindings
     ------------------------------------------------------------------------ */
  function onConfigMutated() {
    setDirty(true);
    pushLivePreview();
  }

  $$("[data-path]").forEach((el) => {
    el.addEventListener("input", () => {
      const path = el.getAttribute("data-path");
      setByPath(config, path, el.value);
      const picker = document.querySelector(`[data-color="${path}"]`);
      if (picker && /^#[0-9a-fA-F]{6}$/.test(el.value)) {
        picker.value = el.value;
      }
      onConfigMutated();
    });
  });

  $$("[data-arr]").forEach((el) => {
    el.addEventListener("input", () => {
      const arrPath = el.getAttribute("data-arr");
      const idx = parseInt(el.getAttribute("data-idx"), 10);
      const arr = getByPath(config, arrPath);
      if (Array.isArray(arr)) {
        arr[idx] = el.value;
        onConfigMutated();
      }
    });
  });

  $$("[data-color]").forEach((picker) => {
    picker.addEventListener("input", () => {
      const path = picker.getAttribute("data-color");
      setByPath(config, path, picker.value);
      const textInput = document.querySelector(`[data-path="${path}"]`);
      if (textInput) textInput.value = picker.value;
      onConfigMutated();
    });
  });

  $("#reflectionsTextarea").addEventListener("input", (e) => {
    config.texts.reflectionsLines = e.target.value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    onConfigMutated();
  });

  $("#letterTextarea").addEventListener("input", (e) => {
    config.texts.letterParagraphs = e.target.value.split("\n");
    onConfigMutated();
  });

  const audioSelEl = $("#audioEnabledSelect");
  if (audioSelEl) {
    audioSelEl.addEventListener("change", (e) => {
      if (!config.audio) config.audio = { src: "assets/audio/every-breath-you-take.mp3", title: "Every Breath You Take — The Police", startTime: 0 };
      config.audio.enabled = e.target.value === "true";
      onConfigMutated();
    });
  }

  const uploadAudioInput = $("#uploadAudioInput");
  if (uploadAudioInput) {
    uploadAudioInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      uploadAudioInput.value = "";
      if (!file) return;
      const lbl = $("#uploadAudioBtnLabel");
      const origText = lbl.childNodes[0].textContent;
      lbl.childNodes[0].textContent = "Uploading lagu... ";
      try {
        const dataUrl = await readFileAsDataUrl(file);
        let url = dataUrl;
        if (storageMode !== "static") {
          const uploaded = await api("/api/upload", {
            method: "POST",
            body: JSON.stringify({ filename: file.name, dataUrl }),
          });
          url = uploaded.url;
        }
        if (!config.audio) config.audio = { enabled: true, startTime: 0 };
        config.audio.src = url;
        config.audio.title = file.name.replace(/\.[^.]+$/, "");
        populateAllFields();
        pushLivePreview();
        await saveCurrentConfig(true);
        showToast("Lagu berhasil diganti & langsung tersimpan!");
      } catch (err) {
        showToast(`Gagal upload lagu: ${err.message}`);
      } finally {
        lbl.childNodes[0].textContent = origText;
      }
    });
  }

  /* ------------------------------------------------------------------------
     Quick Fill Button
     ------------------------------------------------------------------------ */
  $("#applyQuickFillBtn").addEventListener("click", async () => {
    const rawName = $("#quickName").value.trim();
    const displayName = rawName || "Azzam & Renra";
    const displayUpper = displayName.toUpperCase();
    const yearNum = Math.max(1, Math.min(100, parseInt($("#quickAge").value, 10) || 1));
    const day = Math.max(1, Math.min(31, parseInt($("#quickDay").value, 10) || 22));
    const ordinalYear = toOrdinal(yearNum);
    const totalDays = yearNum * 365;

    config.meta.recipientName = displayName;
    config.meta.recipientNameUpper = displayUpper;
    config.meta.age = yearNum;
    config.meta.nextAge = yearNum + 1;
    config.meta.editionLabel = `${ordinalYear} Anniversary`;
    config.meta.pageTitle = `ANNIVERSARY TIMES — ${displayName}`;

    config.texts.heroLine1 = `${totalDays} days of love - ${day} November Edition`;
    config.texts.heroLine2 = `featuring ${displayName} filled with memories, love notes and more !`;
    config.texts.envelopeCircleText = `✦  SCROLL DOWN  ✦  ${displayUpper} • ${day} NOV  `;
    config.texts.ownershipHeadline = `THIS WEBSITE BELONGS TO ${displayUpper}`;
    config.texts.cakeTitle = `Happy ${ordinalYear} Anniversary`;
    config.texts.calendarNumbers = [
      String(day),
      String((day % 30) + 1),
      String(((day + 6) % 30) + 1),
      String(((day + 7) % 30) + 1),
    ];
    config.texts.calendarNote = `${day} November — ${displayName}'s Day`;
    config.texts.tickerText = `${displayUpper} • ${day} NOVEMBER • ${ordinalYear.toUpperCase()} ANNIVERSARY •`;
    config.texts.notebookFooter = `HAPPY ${ordinalYear.toUpperCase()} ANNIVERSARY, ${displayUpper}`;
    config.texts.photoRollCaption1 = `Happy ${ordinalYear} Anniversary`;
    config.texts.photoRollCaption2Top = `${day} November`;
    config.texts.photoRollCaption3 = `${yearNum} year${yearNum > 1 ? "s" : ""} together has never looked better`;
    config.texts.footerBrand = `${displayUpper}  E-MAGAZINE`;

    populateAllFields();
    pushLivePreview();
    await saveCurrentConfig(true);
    showToast(`Semua 16 slide diperbarui & tersimpan untuk ${displayName}!`);
  });

  $("#savePublishBtn").addEventListener("click", () => saveCurrentConfig(false));

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      if (!$("#studioShell").classList.contains("hidden")) {
        e.preventDefault();
        saveCurrentConfig(false);
      }
    }
  });

  /* ------------------------------------------------------------------------
     Multi-Edition Actions
     ------------------------------------------------------------------------ */
  $("#newEditionBtn").addEventListener("click", () => {
    $("#newEditionModal").classList.remove("hidden");
    $("#newEditionTitle").value = "";
    $("#newEditionTitle").focus();
  });

  $("#cancelNewEdition").addEventListener("click", () => {
    $("#newEditionModal").classList.add("hidden");
  });

  $("#newEditionForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = $("#newEditionTitle").value.trim();
    if (!title) return;
    try {
      const res = await api("/api/editions", {
        method: "POST",
        body: JSON.stringify({ action: "create", title, fromEdition: currentEdition }),
      });
      $("#newEditionModal").classList.add("hidden");
      const edData = await api("/api/editions");
      editionsList = edData.editions || [];
      activeDefaultEdition = edData.activeEdition || res.slug;
      await loadEditionConfig(res.slug);
      showToast(`Edisi baru "${title}" berhasil dibuat!`);
    } catch (err) {
      showToast(`Gagal membuat edisi: ${err.message}`);
    }
  });

  $("#setDefaultEditionBtn").addEventListener("click", async () => {
    try {
      await api("/api/editions", {
        method: "POST",
        body: JSON.stringify({ action: "activate", slug: currentEdition }),
      });
      activeDefaultEdition = currentEdition;
      renderEditionSelector();
      updatePublicLinks();
      showToast("Edisi ini sekarang menjadi halaman utama (/)!");
    } catch (err) {
      showToast(`Gagal: ${err.message}`);
    }
  });

  $("#deleteEditionBtn").addEventListener("click", async () => {
    if (currentEdition === "default") return;
    if (!window.confirm(`Yakin ingin menghapus edisi "${currentEdition}"?`)) return;
    try {
      await api(`/api/editions?slug=${encodeURIComponent(currentEdition)}`, { method: "DELETE" });
      await loadAllStudioData();
      showToast("Edisi berhasil dihapus.");
    } catch (err) {
      showToast(`Gagal menghapus: ${err.message}`);
    }
  });

  $("#copyEditionLinkBtn").addEventListener("click", async () => {
    const url = new URL(window.location.origin);
    if (currentEdition !== activeDefaultEdition) {
      url.searchParams.set("edition", currentEdition);
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast(`Link disalin: ${url.toString()}`);
    } catch {
      showToast(url.toString());
    }
  });

  /* ------------------------------------------------------------------------
     Sidebar Navigation, Mobile Drawer & Live Preview Controls
     ------------------------------------------------------------------------ */
  function setSidebarOpen(open) {
    $("#studioSidebar").classList.toggle("is-open", open);
    const backdrop = $("#sidebarBackdrop");
    if (backdrop) backdrop.classList.toggle("hidden", !open);
  }

  function setMobilePreviewOpen(open) {
    const preview = $("#studioPreview");
    preview.classList.toggle("is-mobile-overlay", open);
    if (open) {
      pushLivePreview();
      setSidebarOpen(false);
    }
    $$(".mbar-btn").forEach((b) => {
      if (b.getAttribute("data-mbar") === "preview") {
        b.classList.toggle("active", open);
      }
    });
  }

  function activateTab(tab, scrollTarget) {
    $$(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    $$(".editor-panel").forEach((p) => {
      p.classList.toggle("active", p.getAttribute("data-panel") === tab);
    });

    setSidebarOpen(false);
    setMobilePreviewOpen(false);

    // Highlight mobile bottom bar state
    $$(".mbar-btn").forEach((b) => {
      const m = b.getAttribute("data-mbar");
      if (m === "photos") b.classList.toggle("active", tab === "photos" || tab === "gallery");
      else if (m === "menu") b.classList.toggle("active", tab !== "photos" && tab !== "gallery");
    });

    if (tab === "gallery") refreshUploads();
    if (scrollTarget) scrollPreviewTo(scrollTarget);
    $("#studioEditor").scrollTo({ top: 0, behavior: "smooth" });
  }

  $$(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      activateTab(btn.getAttribute("data-tab"), btn.getAttribute("data-scroll"));
    });
  });

  $("#mobileMenuBtn").addEventListener("click", () => {
    setSidebarOpen(!$("#studioSidebar").classList.contains("is-open"));
  });

  const closeSidebarBtn = $("#closeSidebarBtn");
  if (closeSidebarBtn) closeSidebarBtn.addEventListener("click", () => setSidebarOpen(false));
  const sidebarBackdrop = $("#sidebarBackdrop");
  if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

  const mobileClosePreviewBtn = $("#mobileClosePreviewBtn");
  if (mobileClosePreviewBtn) {
    mobileClosePreviewBtn.addEventListener("click", () => setMobilePreviewOpen(false));
  }

  $$(".mbar-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.getAttribute("data-mbar");
      if (action === "photos") {
        activateTab("photos", "#top");
      } else if (action === "menu") {
        setMobilePreviewOpen(false);
        setSidebarOpen(true);
      } else if (action === "preview") {
        const isOpen = $("#studioPreview").classList.contains("is-mobile-overlay");
        setMobilePreviewOpen(!isOpen);
      } else if (action === "save") {
        saveCurrentConfig(false);
      }
    });
  });

  $$(".device-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-device");
      $$(".device-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const body = $("#studioBody");
      const preview = $("#studioPreview");
      body.classList.toggle("preview-hidden", mode === "hidden");
      preview.classList.toggle("is-mobile", mode === "mobile");
    });
  });

  $("#reloadPreviewBtn").addEventListener("click", () => {
    const frame = $("#previewFrame");
    frame.src = frame.src;
  });

  $("#previewFrame").addEventListener("load", () => {
    pushLivePreview();
  });

  /* ------------------------------------------------------------------------
     Settings: Export, Import, Reset
     ------------------------------------------------------------------------ */
  $("#exportJsonBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `birthday-times-${currentEdition}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON berhasil diunduh!");
  });

  $("#importJsonInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed.texts || !parsed.images) {
        throw new Error("Struktur file JSON tidak valid.");
      }
      config = parsed;
      populateAllFields();
      pushLivePreview();
      await saveCurrentConfig(true);
      showToast("JSON berhasil diimpor & disimpan!");
    } catch (err) {
      showToast(`Gagal impor: ${err.message}`);
    } finally {
      e.target.value = "";
    }
  });

  $("#resetDefaultBtn").addEventListener("click", async () => {
    if (!window.confirm("Reset edisi ini kembali ke template default ANNIVERSARY TIMES?")) return;
    try {
      if (storageMode === "static") {
        await idbDelete("activeConfig");
        const res = await fetch("./data/default-config.json", { cache: "no-store" });
        config = await res.json();
      } else {
        const res = await api("/api/reset", {
          method: "POST",
          body: JSON.stringify({ edition: currentEdition }),
        });
        config = res.config;
      }
      populateAllFields();
      pushLivePreview();
      setDirty(false);
      showToast("Edisi dikembalikan ke template default!");
    } catch (err) {
      showToast(`Gagal reset: ${err.message}`);
    }
  });

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  bootStudio();
})();
