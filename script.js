/* ==========================================================================
   BIRTHDAY TIMES — Public Magazine Runtime & CMS Live Hydration
   ========================================================================== */

(() => {
  /* ------------------------------------------------------------------------
     1. Deep Path Getter
     ------------------------------------------------------------------------ */
  function getByPath(obj, path) {
    if (!obj || !path) return undefined;
    return path.split(".").reduce((acc, part) => {
      if (acc == null) return undefined;
      return acc[part];
    }, obj);
  }

  /* ------------------------------------------------------------------------
     2. Split Text Nodes into Blur-Reveal Characters / Words
        (Wraps words to prevent mid-word line breaks)
     ------------------------------------------------------------------------ */
  function splitTextToSpans(element, mode = "chars", stepMs = 32) {
    let index = 0;

    function processNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        if (!text || !text.trim()) return;
        const frag = document.createDocumentFragment();

        if (mode === "chars") {
          const tokens = text.split(/(\s+)/);
          for (const token of tokens) {
            if (!token) continue;
            if (/^\s+$/.test(token)) {
              const space = document.createElement("span");
              space.className = "blur-char is-space";
              space.textContent = "\u00A0";
              space.style.transitionDelay = `${index * stepMs}ms`;
              frag.appendChild(space);
              index += 1;
            } else {
              const wordWrap = document.createElement("span");
              wordWrap.style.display = "inline-block";
              wordWrap.style.whiteSpace = "nowrap";
              for (const ch of token) {
                if (ch === "\n" || ch === "\r") continue;
                const span = document.createElement("span");
                span.className = "blur-char";
                span.textContent = ch;
                span.style.transitionDelay = `${index * stepMs}ms`;
                wordWrap.appendChild(span);
                index += 1;
              }
              frag.appendChild(wordWrap);
            }
          }
        } else {
          const parts = text.split(/(\s+)/);
          for (const part of parts) {
            if (!part) continue;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(" "));
            } else {
              const span = document.createElement("span");
              span.className = "blur-word";
              span.textContent = part;
              span.style.transitionDelay = `${index * stepMs}ms`;
              frag.appendChild(span);
              index += 1;
            }
          }
        }
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        Array.from(node.childNodes).forEach(processNode);
      }
    }

    processNode(element);
  }

  function applyTextEffects(instantVisible = false) {
    document.querySelectorAll(".blur-chars").forEach((el) => {
      splitTextToSpans(el, "chars", 30);
      if (instantVisible) el.classList.add("is-visible");
    });

    document.querySelectorAll(".blur-words").forEach((el) => {
      splitTextToSpans(el, "words", 22);
      if (instantVisible) el.classList.add("is-visible");
    });
  }

  /* ------------------------------------------------------------------------
     3. Hydrate Entire Magazine From CMS Config Object
     ------------------------------------------------------------------------ */
  function hydrateConfig(cfg, isLivePreviewUpdate = false) {
    if (!cfg || typeof cfg !== "object") return;

    // 3a. Theme CSS custom properties
    if (cfg.theme) {
      const root = document.documentElement;
      if (cfg.theme.tocBg) root.style.setProperty("--color-sage", cfg.theme.tocBg);
      if (cfg.theme.bombshellBg) root.style.setProperty("--color-pink", cfg.theme.bombshellBg);
      if (cfg.theme.bombshellText) root.style.setProperty("--color-cream", cfg.theme.bombshellText);
      if (cfg.theme.cakeTitleColor) root.style.setProperty("--color-gold", cfg.theme.cakeTitleColor);
      if (cfg.theme.calendarCircleColor) root.style.setProperty("--color-red-ink", cfg.theme.calendarCircleColor);
      if (cfg.theme.tickerColor) {
        document.querySelectorAll(".marquee-track span").forEach((sp) => {
          sp.style.color = cfg.theme.tickerColor;
        });
      }
    }

    // 3b. Page title
    if (cfg.meta && cfg.meta.pageTitle) {
      document.title = cfg.meta.pageTitle;
    }

    // 3c. Simple text bindings
    document.querySelectorAll("[data-cfg-text]").forEach((el) => {
      const val = getByPath(cfg, el.getAttribute("data-cfg-text"));
      if (val !== undefined && val !== null) {
        el.textContent = String(val);
      }
    });

    // 3d. Array index bindings (calendar days, numbers, 10-things cover lines)
    document.querySelectorAll("[data-cfg-arr]").forEach((el) => {
      const val = getByPath(cfg, el.getAttribute("data-cfg-arr"));
      if (val !== undefined && val !== null) {
        el.textContent = String(val);
      }
    });

    // 3e. Envelope circular SVG text
    const circleTextPath = document.getElementById("envelopeCircleTextPath");
    if (circleTextPath && cfg.texts && cfg.texts.envelopeCircleText) {
      circleTextPath.textContent = cfg.texts.envelopeCircleText;
    }

    // 3f. Table of Contents items
    const tocGrid = document.getElementById("tocGrid");
    if (tocGrid && cfg.texts && Array.isArray(cfg.texts.tocItems)) {
      tocGrid.innerHTML = "";
      cfg.texts.tocItems.forEach((item) => {
        const a = document.createElement("a");
        a.href = item.href || "#top";
        a.className = isLivePreviewUpdate ? "toc-item reveal-stagger is-visible" : "toc-item reveal-stagger";

        const num = document.createElement("span");
        num.className = "toc-num";
        num.textContent = item.num || "";

        const label = document.createElement("span");
        label.className = "toc-label";
        label.textContent = item.label || "";

        a.appendChild(num);
        a.appendChild(label);
        tocGrid.appendChild(a);
      });
      bindSmoothLinks(tocGrid);
    }

    // 3g. Birthday Reflections lines
    const reflBody = document.getElementById("reflectionsBody");
    if (reflBody && cfg.texts && Array.isArray(cfg.texts.reflectionsLines)) {
      reflBody.innerHTML = "";
      cfg.texts.reflectionsLines.forEach((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        reflBody.appendChild(p);
      });
    }

    // 3h. Marquee ticker repeated text
    const marqueeTrack = document.getElementById("marqueeTrack");
    if (marqueeTrack && cfg.texts && cfg.texts.tickerText) {
      marqueeTrack.innerHTML = "";
      for (let i = 0; i < 6; i += 1) {
        const span = document.createElement("span");
        span.textContent = cfg.texts.tickerText;
        if (cfg.theme && cfg.theme.tickerColor) {
          span.style.color = cfg.theme.tickerColor;
        }
        marqueeTrack.appendChild(span);
      }
    }

    // 3i. Slide 12 Love Letter paragraphs + signoff
    const letterCol = document.getElementById("letterColumn");
    if (letterCol && cfg.texts && Array.isArray(cfg.texts.letterParagraphs)) {
      letterCol.innerHTML = "";
      cfg.texts.letterParagraphs.forEach((para) => {
        const trimmed = String(para);
        if (!trimmed.trim()) {
          letterCol.appendChild(document.createElement("br"));
        } else {
          const p = document.createElement("p");
          p.textContent = trimmed;
          letterCol.appendChild(p);
        }
      });
      if (cfg.texts.letterSignoff) {
        letterCol.appendChild(document.createElement("br"));
        const sign = document.createElement("p");
        sign.className = "letter-signoff";
        sign.textContent = cfg.texts.letterSignoff;
        letterCol.appendChild(sign);
      }
      if (isLivePreviewUpdate) letterCol.classList.add("is-visible");
    }

    // 3j. Slide 14 "10 Things I Love" list
    const tenList = document.getElementById("tenThingsList");
    if (tenList && cfg.texts && Array.isArray(cfg.texts.tenThings)) {
      tenList.innerHTML = "";
      cfg.texts.tenThings.forEach((item) => {
        const li = document.createElement("li");
        li.className = isLivePreviewUpdate ? "reveal-fade-up is-visible" : "reveal-fade-up";
        li.textContent = String(item);
        tenList.appendChild(li);
      });
    }

    // 3k. Images across all 16 slides + focal positions (supports deleted/hidden assets when src === "")
    if (cfg.images) {
      document.querySelectorAll("[data-cfg-img]").forEach((img) => {
        const key = img.getAttribute("data-cfg-img");
        const src = cfg.images[key];
        const isDeleted = src === "" || src === null;

        const worldItem = img.closest(".world-item, .envelope-rainbow, .envelope-star");
        const rollStrip = img.closest(".photoroll-strip, .photoroll-full, .photoroll-half");
        const filmSlot = img.closest(".film-photo");

        if (isDeleted) {
          img.style.display = "none";
          img.removeAttribute("src");
          if (worldItem) worldItem.style.display = "none";
          if (rollStrip) rollStrip.style.display = "none";
          if (filmSlot) filmSlot.style.background = "#111";
        } else if (src) {
          img.style.display = "";
          img.setAttribute("src", src);
          if (worldItem) worldItem.style.display = "";
          if (rollStrip) rollStrip.style.display = "";
        }

        const pos = cfg.imagePositions && cfg.imagePositions[key];
        if (pos) {
          img.style.objectPosition = pos;
        }
      });

      // Hide Slide 15 split row if both halves were deleted
      document.querySelectorAll(".photoroll-split").forEach((split) => {
        const visibleHalves = Array.from(split.querySelectorAll(".photoroll-half")).filter(
          (h) => h.style.display !== "none"
        );
        split.style.display = visibleHalves.length === 0 ? "none" : "";
      });
    }

    // 3l. Background music config
    if (cfg.audio) {
      const player = document.getElementById("musicPlayer");
      const audioEl = document.getElementById("bgMusic");
      const titleEl = document.getElementById("musicTitle");
      if (player) {
        player.classList.toggle("is-hidden", cfg.audio.enabled === false);
      }
      if (titleEl && cfg.audio.title) {
        titleEl.textContent = cfg.audio.title;
      }
      if (audioEl) {
        audioEl.dataset.startTime = String(Number(cfg.audio.startTime) || 0);
        if (cfg.audio.src && audioEl.getAttribute("src") !== cfg.audio.src) {
          audioEl.setAttribute("src", cfg.audio.src);
          audioEl.load();
        }
      }
    }

    // Re-apply character/word spans cleanly
    if (isLivePreviewUpdate) {
      applyTextEffects(true);
    }
  }

  /* ------------------------------------------------------------------------
     4. IndexedDB Fallback Helper (for Vercel static mode without Blob yet)
     ------------------------------------------------------------------------ */
  function readBrowserConfig() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      try {
        const req = indexedDB.open("AnniversaryTimesDB", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("kv", "readonly");
          const getReq = tx.objectStore("kv").get("activeConfig");
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4b. Load Config (Backend/Vercel Blob API -> Browser IDB -> Static JSON)
     ------------------------------------------------------------------------ */
  async function loadConfigFromSource() {
    const params = new URLSearchParams(window.location.search);
    const edition = params.get("edition");
    const isPreviewMode = params.get("preview") === "1";

    if (window.location.protocol.startsWith("http")) {
      const apiUrl = edition
        ? `/api/config?edition=${encodeURIComponent(edition)}`
        : "/api/config";
      try {
        const res = await fetch(apiUrl, { cache: "no-store" });
        if (res.ok) {
          const storageMode = res.headers.get("X-Storage-Mode");
          const cfg = await res.json();
          if (storageMode === "static") {
            const localOverride = await readBrowserConfig();
            if (localOverride && localOverride.texts) {
              return { cfg: localOverride, isPreviewMode };
            }
          }
          if (cfg && cfg.texts) return { cfg, isPreviewMode };
        }
      } catch {
        // fallback below
      }

      // Static host fallback (GitHub Pages, etc.)
      try {
        const localOverride = await readBrowserConfig();
        if (localOverride && localOverride.texts) {
          return { cfg: localOverride, isPreviewMode };
        }
        const res = await fetch("./data/config.json", { cache: "no-store" });
        if (res.ok) {
          const cfg = await res.json();
          if (cfg && cfg.texts) return { cfg, isPreviewMode };
        }
      } catch {
        // fallback below
      }
    }

    const localOverride = await readBrowserConfig();
    if (localOverride && localOverride.texts) {
      return { cfg: localOverride, isPreviewMode };
    }

    return { cfg: null, isPreviewMode };
  }

  /* ------------------------------------------------------------------------
     5. Smooth Anchor Scroll Helper
     ------------------------------------------------------------------------ */
  function bindSmoothLinks(root = document) {
    root.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const target = document.querySelector(link.getAttribute("href"));
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          if (window.parent === window) {
            window.history.pushState(null, "", link.getAttribute("href"));
          }
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Scroll Reveal Choreography (IntersectionObserver)
     ------------------------------------------------------------------------ */
  function initScrollReveals(revealAllImmediately = false) {
    requestAnimationFrame(() => {
      const heroFrame = document.querySelector(".hero-image-frame");
      if (heroFrame) heroFrame.classList.add("is-visible");
      document.querySelectorAll('[data-reveal-immediate="true"]').forEach((el) => {
        el.classList.add("is-visible");
      });
    });

    if (revealAllImmediately) {
      document
        .querySelectorAll(".blur-chars, .blur-words, .reveal-fade-up, .reveal-stagger, .reveal-zoom-out")
        .forEach((el) => el.classList.add("is-visible"));
      const envSlide = document.querySelector(".slide-envelope");
      if (envSlide) envSlide.classList.add("envelope-opened");
      const calCircle = document.getElementById("calendarCircle");
      if (calCircle) calCircle.classList.add("is-drawn");
      return;
    }

    const revealTargets = document.querySelectorAll(
      ".blur-chars:not([data-reveal-immediate]), .blur-words, .reveal-fade-up, .reveal-zoom-out"
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -36px 0px" }
    );

    revealTargets.forEach((el) => observer.observe(el));

    const tocSection = document.querySelector(".slide-toc");
    if (tocSection) {
      const tocObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              tocSection.querySelectorAll(".reveal-stagger").forEach((item, i) => {
                item.style.transitionDelay = `${i * 95}ms`;
                item.classList.add("is-visible");
              });
              tocObserver.unobserve(tocSection);
            }
          });
        },
        { threshold: 0.22 }
      );
      tocObserver.observe(tocSection);
    }

    const envSlide = document.querySelector(".slide-envelope");
    if (envSlide) {
      const envObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              envSlide.classList.add("envelope-opened");
            }
          });
        },
        { threshold: 0.3 }
      );
      envObserver.observe(envSlide);
    }

    const calCircle = document.getElementById("calendarCircle");
    if (calCircle) {
      const calObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              calCircle.classList.add("is-drawn");
              calObserver.unobserve(calCircle);
            }
          });
        },
        { threshold: 0.3 }
      );
      calObserver.observe(calCircle);
    }
  }

  /* ------------------------------------------------------------------------
     7. Interactive 3D Flip Card in Slide 2
     ------------------------------------------------------------------------ */
  function initEnvelopeFlipCard() {
    const card = document.getElementById("envelopeCard");
    if (!card) return;
    const toggleFlip = () => card.classList.toggle("is-flipped");
    card.addEventListener("click", toggleFlip);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleFlip();
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Draggable Cutouts in Slide 11 ("Inside Her World")
     ------------------------------------------------------------------------ */
  function initDraggableItems() {
    const items = document.querySelectorAll("[data-draggable]");
    let topZ = 10;

    items.forEach((el) => {
      const initRot = parseFloat(el.dataset.initRot || "0");
      let offsetX = 0;
      let offsetY = 0;
      let startX = 0;
      let startY = 0;
      let dragging = false;

      const applyTransform = (scale = 1) => {
        el.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) rotate(${initRot}deg) scale(${scale})`;
      };

      applyTransform(1);

      el.addEventListener("pointerdown", (e) => {
        dragging = true;
        topZ += 1;
        el.style.zIndex = String(topZ);
        el.classList.add("is-dragging");
        startX = e.clientX - offsetX;
        startY = e.clientY - offsetY;
        el.setPointerCapture(e.pointerId);
        applyTransform(1.04);
      });

      el.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        offsetX = e.clientX - startX;
        offsetY = e.clientY - startY;
        applyTransform(1.04);
      });

      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        el.classList.remove("is-dragging");
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
        applyTransform(1);
      };

      el.addEventListener("pointerup", endDrag);
      el.addEventListener("pointercancel", endDrag);
    });
  }

  /* ------------------------------------------------------------------------
     8b. Background Music Player (Auto-starts on load or first interaction)
     ------------------------------------------------------------------------ */
  function initMusicPlayer(isPreviewMode = false) {
    const player = document.getElementById("musicPlayer");
    const audio = document.getElementById("bgMusic");
    const btn = document.getElementById("musicToggleBtn");
    const stateEl = document.getElementById("musicState");
    if (!player || !audio || !btn) return;

    // Keep preview iframe inside Admin Studio quiet
    if (isPreviewMode) {
      player.classList.add("is-hidden");
      return;
    }

    let userManuallyPaused = false;
    let appliedInitialSeek = false;

    const applyStartTime = () => {
      const startSec = Number(audio.dataset.startTime || 0);
      if (!appliedInitialSeek && startSec > 0 && audio.duration && startSec < audio.duration - 1) {
        audio.currentTime = startSec;
        appliedInitialSeek = true;
      }
    };

    const syncUI = (playing) => {
      player.classList.toggle("is-playing", playing);
      player.classList.toggle("is-waiting", !playing && !userManuallyPaused);
      btn.setAttribute("aria-pressed", String(playing));
      if (stateEl) {
        stateEl.textContent = playing
          ? "Now playing"
          : userManuallyPaused
            ? "Paused • Tap to play"
            : "Tap anywhere to play ♪";
      }
    };

    const tryPlay = () => {
      if (player.classList.contains("is-hidden") || userManuallyPaused) return;
      applyStartTime();
      audio.muted = false;
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          syncUI(true);
          cleanupUnlockListeners();
        }).catch(() => syncUI(false));
      }
    };

    const unlock = () => {
      if (audio.paused && !userManuallyPaused) {
        tryPlay();
      }
    };

    const unlockEvents = [
      "pointerdown",
      "pointerup",
      "touchstart",
      "touchend",
      "mousedown",
      "click",
      "keydown",
    ];
    function cleanupUnlockListeners() {
      unlockEvents.forEach((ev) => document.removeEventListener(ev, unlock));
    }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (audio.paused) {
        userManuallyPaused = false;
        applyStartTime();
        audio.muted = false;
        audio.play().then(() => {
          syncUI(true);
          cleanupUnlockListeners();
        }).catch(() => syncUI(false));
      } else {
        userManuallyPaused = true;
        audio.pause();
        syncUI(false);
      }
    });

    audio.addEventListener("loadedmetadata", applyStartTime);
    audio.addEventListener("loadeddata", tryPlay, { once: true });
    audio.addEventListener("play", () => syncUI(true));
    audio.addEventListener("pause", () => syncUI(false));
    audio.addEventListener("canplay", tryPlay, { once: true });
    audio.addEventListener("canplaythrough", tryPlay, { once: true });
    window.addEventListener("load", tryPlay, { once: true });

    // Immediate autoplay attempt; if browser blocks unmuted autoplay before gesture,
    // start seamlessly on the very first touch, click, or key press anywhere.
    tryPlay();
    unlockEvents.forEach((ev) => document.addEventListener(ev, unlock, { passive: true }));
  }

  /* ------------------------------------------------------------------------
     9. Live Preview Bridge (postMessage from Admin CMS iframe)
     ------------------------------------------------------------------------ */
  function initAdminPreviewBridge() {
    window.addEventListener("message", (event) => {
      if (event.origin !== window.location.origin && window.location.protocol !== "file:") {
        return;
      }
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "BT_LIVE_CONFIG" && msg.config) {
        hydrateConfig(msg.config, true);
      }

      if (msg.type === "BT_SCROLL_TO" && msg.selector) {
        const el = document.querySelector(msg.selector);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", async () => {
    const { cfg, isPreviewMode } = await loadConfigFromSource();
    if (cfg) {
      hydrateConfig(cfg, false);
    }
    applyTextEffects(isPreviewMode);
    initScrollReveals(isPreviewMode);
    initEnvelopeFlipCard();
    initDraggableItems();
    initMusicPlayer(isPreviewMode);
    bindSmoothLinks(document);
    initAdminPreviewBridge();
  });
})();
