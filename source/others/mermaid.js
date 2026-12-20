(() => {
  if (window.__KR_MERMAID_LOADED__) return;
  window.__KR_MERMAID_LOADED__ = true;

  const MERMAID_VERSION = "11.12.3";
  const CDN_URLS = [
    `https://cdn.jsdmirror.com/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`,
    `https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`,
    `https://unpkg.com/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`,
  ];

  const FONT_FAMILY =
    '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';

  const THEME_CONFIGS = {
    light: {
      theme: "base",
      look: "classic",
      themeVariables: {
        darkMode: false,
        background: "transparent",
        fontFamily: FONT_FAMILY,
        fontSize: "14px",
        primaryColor: "#eef6fd",
        primaryTextColor: "#17324d",
        primaryBorderColor: "#4da3e8",
        lineColor: "#64748b",
        secondaryColor: "#f4f8fc",
        secondaryTextColor: "#334155",
        secondaryBorderColor: "#94a3b8",
        tertiaryColor: "#f8fafc",
        tertiaryTextColor: "#334155",
        tertiaryBorderColor: "#cbd5e1",
        clusterBkg: "rgba(238, 245, 252, 0.56)",
        clusterBorder: "#94b8d8",
        edgeLabelBackground: "rgba(255, 255, 255, 0.92)",
        actorBkg: "#eef6fd",
        actorBorder: "#4da3e8",
        actorTextColor: "#17324d",
        signalColor: "#475569",
        signalTextColor: "#1e293b",
        noteBkgColor: "#fef5e4",
        noteBorderColor: "#e5a93c",
        noteTextColor: "#78350f",
      },
    },
    dark: {
      theme: "base",
      look: "classic",
      themeVariables: {
        darkMode: true,
        background: "transparent",
        fontFamily: FONT_FAMILY,
        fontSize: "14px",
        primaryColor: "#182c46",
        primaryTextColor: "#e6edf6",
        primaryBorderColor: "#58a8f0",
        lineColor: "#8ea4bf",
        secondaryColor: "#182336",
        secondaryTextColor: "#cbd5e1",
        secondaryBorderColor: "#475569",
        tertiaryColor: "#131c2e",
        tertiaryTextColor: "#cbd5e1",
        tertiaryBorderColor: "#334155",
        clusterBkg: "rgba(24, 36, 56, 0.58)",
        clusterBorder: "#476282",
        edgeLabelBackground: "rgba(20, 29, 46, 0.92)",
        actorBkg: "#182c46",
        actorBorder: "#58a8f0",
        actorTextColor: "#e6edf6",
        signalColor: "#94a3b8",
        signalTextColor: "#e6edf6",
        noteBkgColor: "#3b2c15",
        noteBorderColor: "#fbbf24",
        noteTextColor: "#fef3c7",
      },
    },
  };

  // 将历史文章内联的 Material 浅色系 style 语义化重映射为当前主题调色盘
  const FILL_FAMILY = {
    "#e3f2fd": "blue",
    "#bbdefb": "blue",
    "#e1f5ff": "blue",
    "#e1f5fe": "blue",
    "#d1ecf1": "blue",
    "#c8e6c9": "green",
    "#e8f5e9": "green",
    "#a5d6a7": "green",
    "#d4edda": "green",
    "#ffcdd2": "red",
    "#ffebee": "red",
    "#ef9a9a": "red",
    "#ffccbc": "red",
    "#f8d7da": "red",
    "#fff3e0": "amber",
    "#fff9c4": "amber",
    "#ffe0b2": "amber",
    "#fff3cd": "amber",
    "#f3e5f5": "purple",
    "#e1bee7": "purple",
    "#d1c4e9": "purple",
    "#e0f2f1": "teal",
    "#b2dfdb": "teal",
  };

  const SEMANTIC_PALETTE = {
    light: {
      blue: "fill:#eaf5ff,stroke:#3b96e8,stroke-width:1.5px,color:#134670",
      green: "fill:#e7f7ef,stroke:#34a873,stroke-width:1.5px,color:#145235",
      red: "fill:#fff0eb,stroke:#e27358,stroke-width:1.5px,color:#7c2614",
      amber: "fill:#fef6e4,stroke:#e09f2d,stroke-width:1.5px,color:#78420c",
      purple: "fill:#f3effe,stroke:#8b6ce8,stroke-width:1.5px,color:#44238a",
      teal: "fill:#e6f7f5,stroke:#28b5a6,stroke-width:1.5px,color:#114b46",
    },
    dark: {
      blue: "fill:#193252,stroke:#5cb0f8,stroke-width:1.5px,color:#dceeff",
      green: "fill:#143628,stroke:#43cf8b,stroke-width:1.5px,color:#d9fbe8",
      red: "fill:#3e211f,stroke:#f2896b,stroke-width:1.5px,color:#ffe4dc",
      amber: "fill:#3a2b14,stroke:#f5bb44,stroke-width:1.5px,color:#fef3c7",
      purple: "fill:#2a1f45,stroke:#b192fc,stroke-width:1.5px,color:#f1e8ff",
      teal: "fill:#123636,stroke:#34d1c2,stroke-width:1.5px,color:#ccf9f4",
    },
  };

  let loadPromise = null;
  let lastInitializedTheme = null;
  let renderQueue = Promise.resolve();
  let renderSeq = 0;
  let observer = null;

  const getActiveTheme = () => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  };

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const preprocessMermaidSource = (raw, theme) => {
    const palette = SEMANTIC_PALETTE[theme] || SEMANTIC_PALETTE.light;
    return raw
      .split(/\r?\n/)
      .map((line) => {
        const m = line.match(/^(\s*(?:style|classDef)\s+\S+\s+)(.+)$/i);
        if (!m) {
          // Mermaid v11 不把 \" 当作引号转义，需转为官方实体 #quot;
          return line.replace(/\\"/g, "#quot;");
        }
        const prefix = m[1];
        const specs = m[2];
        const fillMatch = specs.match(/fill\s*:\s*(#[0-9a-fA-F]{6})\b/i);
        if (!fillMatch) return line;
        const family = FILL_FAMILY[fillMatch[1].toLowerCase()];
        if (!family || !palette[family]) return line;

        const preserved = specs
          .split(",")
          .map((part) => part.trim())
          .filter(
            (part) =>
              part && !/^(?:fill|stroke|stroke-width|color)\s*:/i.test(part),
          );

        return prefix + [palette[family], ...preserved].join(",");
      })
      .join("\n");
  };

  const injectScript = (url, timeoutMs) =>
    new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = true;

      let settled = false;
      const cleanup = () => {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        script.remove();
        reject(new Error(`Timeout loading ${url}`));
      }, timeoutMs);

      script.onload = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (window.mermaid && typeof window.mermaid.render === "function") {
          resolve(window.mermaid);
        } else {
          script.remove();
          reject(new Error(`Mermaid global missing from ${url}`));
        }
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        script.remove();
        reject(new Error(`Failed to load ${url}`));
      };

      document.head.appendChild(script);
    });

  const loadMermaid = () => {
    if (window.mermaid && typeof window.mermaid.render === "function") {
      return Promise.resolve(window.mermaid);
    }
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      let lastErr = null;
      for (const url of CDN_URLS) {
        try {
          return await injectScript(url, 8000);
        } catch (err) {
          lastErr = err;
        }
      }
      loadPromise = null;
      throw lastErr || new Error("Unable to load Mermaid from CDN");
    })();

    return loadPromise;
  };

  const initMermaidForTheme = (mermaidApi, theme) => {
    const preset = THEME_CONFIGS[theme] || THEME_CONFIGS.light;
    mermaidApi.initialize({
      startOnLoad: false,
      securityLevel: "loose",
      theme: preset.theme,
      look: preset.look,
      themeVariables: preset.themeVariables,
      themeCSS: [
        ".node rect { rx: 10px; ry: 10px; }",
        ".cluster rect { rx: 14px; ry: 14px; stroke-dasharray: 5 4; stroke-width: 1.25px; }",
        ".edgeLabel .labelBkg { border-radius: 999px; padding: 2px 8px; }",
        ".flowchart-link { stroke-width: 1.75px; stroke-linecap: round; }",
      ].join("\n"),
      flowchart: {
        htmlLabels: true,
        useMaxWidth: false,
        curve: "basis",
        padding: window.innerWidth < 480 ? 10 : 16,
        nodeSpacing: window.innerWidth < 480 ? 18 : 36,
        rankSpacing: 48,
        subGraphTitleMargin: { top: 10, bottom: 10 },
      },
      sequence: {
        useMaxWidth: false,
        actorMargin: 40,
        messageMargin: 32,
        boxMargin: 8,
        noteMargin: 8,
      },
    });
    lastInitializedTheme = theme;
  };

  const readSvgIntrinsicSize = (svg) => {
    const vbAttr = svg.getAttribute("viewBox");
    if (vbAttr) {
      const parts = vbAttr.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        return { vbWidth: parts[2], vbHeight: parts[3] };
      }
    }
    const wAttr = parseFloat(svg.getAttribute("width") || "");
    const hAttr = parseFloat(svg.getAttribute("height") || "");
    if (Number.isFinite(wAttr) && Number.isFinite(hAttr) && wAttr > 0 && hAttr > 0) {
      return { vbWidth: wAttr, vbHeight: hAttr };
    }
    try {
      const box = svg.getBBox();
      if (box && box.width > 0 && box.height > 0) {
        return { vbWidth: box.width, vbHeight: box.height };
      }
    } catch (_) {
      // ignore getBBox failure on hidden elements
    }
    return null;
  };

  // 智能缩放：避免小图被放在大画布里太小，也避免宽图被强行压成蚂蚁字
  const normalizeMermaidSvg = (svg, host) => {
    if (!svg || !host) return;
    const size = readSvgIntrinsicSize(svg);
    if (!size) return;

    const { vbWidth, vbHeight } = size;
    const containerWidth = (host.clientWidth || 640) - 12;
    // 手机竖屏上尽量放下双分支图，复杂宽图仍允许横向滚动和放大。
    const minScale = containerWidth < 420 ? 0.7 : 0.82;

    let scale = 1;
    if (vbWidth < containerWidth && vbHeight < 340) {
      scale = Math.min(1.15, (containerWidth * 0.92) / vbWidth, 340 / vbHeight);
    } else if (vbWidth > containerWidth) {
      scale = Math.max(minScale, containerWidth / vbWidth);
    }
    if (vbHeight * scale > 440) {
      scale = Math.max(minScale, Math.min(scale, 440 / vbHeight));
    }

    const targetW = Math.round(vbWidth * scale);
    const targetH = Math.round(vbHeight * scale);

    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.style.width = `${targetW}px`;
    svg.style.height = `${targetH}px`;
    svg.style.maxWidth = "none";
    svg.style.backgroundColor = "transparent";
    svg.dataset.vbWidth = String(vbWidth);
    svg.dataset.vbHeight = String(vbHeight);
  };

  const renderHost = (host) => {
    if (!host || !host.isConnected) return Promise.resolve();
    const raw = host.getAttribute("data-mermaid-src");
    if (!raw) return Promise.resolve();

    const targetTheme = getActiveTheme();
    if (host.dataset.renderedTheme === targetTheme && host.querySelector("svg")) {
      return Promise.resolve();
    }

    if (!host.querySelector("svg")) {
      host.innerHTML = '<div class="kr-mermaid-status">流程图渲染中...</div>';
    }

    renderQueue = renderQueue
      .catch(() => {})
      .then(async () => {
        if (!host.isConnected) return;
        const activeTheme = getActiveTheme();
        if (
          host.dataset.renderedTheme === activeTheme &&
          host.querySelector("svg")
        ) {
          return;
        }

        host.dataset.rendering = "1";
        const uid = `kr-mermaid-${++renderSeq}`;
        try {
          const mermaidApi = await loadMermaid();
          if (lastInitializedTheme !== activeTheme) {
            initMermaidForTheme(mermaidApi, activeTheme);
          }

          const processed = preprocessMermaidSource(raw, activeTheme);
          const result = await mermaidApi.render(uid, processed);
          if (!host.isConnected) return;

          host.innerHTML = result.svg;
          const svg = host.querySelector("svg");
          if (svg) {
            normalizeMermaidSvg(svg, host);
          }
          if (typeof result.bindFunctions === "function") {
            result.bindFunctions(host);
          }
          host.dataset.renderedTheme = activeTheme;
        } catch (err) {
          const stray = document.getElementById(`d${uid}`);
          if (stray) stray.remove();
          if (host.isConnected) {
            const msg = err && err.message ? err.message : String(err);
            host.innerHTML = [
              '<div class="kr-mermaid-error">',
              `  <div class="kr-mermaid-error-title">⚠️ 流程图渲染失败：${escapeHtml(msg)}</div>`,
              '  <details class="kr-mermaid-error-raw">',
              "    <summary>查看 Mermaid 源码</summary>",
              `    <pre>${escapeHtml(raw)}</pre>`,
              "  </details>",
              "</div>",
            ].join("\n");
            delete host.dataset.renderedTheme;
          }
        } finally {
          delete host.dataset.rendering;
        }
      });

    return renderQueue;
  };

  // ==================== 轻量级 Mermaid 放大弹窗 ====================
  const modalState = {
    root: null,
    titleEl: null,
    scaleEl: null,
    stageEl: null,
    svgEl: null,
    vbWidth: 0,
    vbHeight: 0,
    scale: 1,
    fitScale: 1,
    prevOverflow: "",
  };

  const applyModalScale = (nextScale) => {
    if (!modalState.svgEl || !modalState.vbWidth || !modalState.vbHeight) return;
    const clamped = Math.min(3.0, Math.max(0.4, Math.round(nextScale * 100) / 100));
    modalState.scale = clamped;
    modalState.svgEl.style.width = `${Math.round(modalState.vbWidth * clamped)}px`;
    modalState.svgEl.style.height = `${Math.round(modalState.vbHeight * clamped)}px`;
    if (modalState.scaleEl) {
      modalState.scaleEl.textContent = `${Math.round(clamped * 100)}%`;
    }
  };

  const closeZoomModal = () => {
    if (!modalState.root || modalState.root.hidden) return;
    modalState.root.hidden = true;
    if (modalState.stageEl) {
      modalState.stageEl.innerHTML = "";
    }
    modalState.svgEl = null;
    document.documentElement.style.overflow = modalState.prevOverflow;
  };

  const ensureModal = () => {
    if (modalState.root) return modalState.root;
    const root = document.createElement("div");
    root.className = "kr-mermaid-modal";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "流程图放大查看");
    root.hidden = true;
    root.innerHTML = [
      '<div class="kr-mermaid-modal-backdrop" data-modal-action="close"></div>',
      '<div class="kr-mermaid-modal-dialog">',
      '  <div class="kr-mermaid-modal-header">',
      '    <span class="kr-mermaid-modal-title">流程图预览</span>',
      '    <div class="kr-mermaid-modal-tools">',
      '      <button type="button" class="kr-mermaid-modal-btn" data-modal-action="zoom-out" title="缩小">−</button>',
      '      <span class="kr-mermaid-modal-scale">100%</span>',
      '      <button type="button" class="kr-mermaid-modal-btn" data-modal-action="zoom-in" title="放大">+</button>',
      '      <button type="button" class="kr-mermaid-modal-btn" data-modal-action="reset" title="适应窗口">重置</button>',
      '      <button type="button" class="kr-mermaid-modal-btn is-close" data-modal-action="close" title="关闭 (Esc)">✕</button>',
      "    </div>",
      "  </div>",
      '  <div class="kr-mermaid-modal-stage"></div>',
      "</div>",
    ].join("\n");

    document.body.appendChild(root);
    modalState.root = root;
    modalState.titleEl = root.querySelector(".kr-mermaid-modal-title");
    modalState.scaleEl = root.querySelector(".kr-mermaid-modal-scale");
    modalState.stageEl = root.querySelector(".kr-mermaid-modal-stage");

    // 按钮交互
    root.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-modal-action]");
      if (!actionEl) return;
      const action = actionEl.getAttribute("data-modal-action");
      if (action === "close") closeZoomModal();
      else if (action === "zoom-in") applyModalScale(modalState.scale + 0.2);
      else if (action === "zoom-out") applyModalScale(modalState.scale - 0.2);
      else if (action === "reset") applyModalScale(modalState.fitScale);
    });

    // Ctrl/Cmd + 滚轮缩放
    modalState.stageEl.addEventListener(
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        applyModalScale(modalState.scale + delta);
      },
      { passive: false },
    );

    // 拖拽平移（内容超出舞台时）
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    modalState.stageEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const stage = modalState.stageEl;
      if (
        stage.scrollWidth <= stage.clientWidth &&
        stage.scrollHeight <= stage.clientHeight
      ) {
        return;
      }
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startLeft = stage.scrollLeft;
      startTop = stage.scrollTop;
      stage.classList.add("is-dragging");
      stage.setPointerCapture(e.pointerId);
    });

    modalState.stageEl.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      modalState.stageEl.scrollLeft = startLeft - (e.clientX - startX);
      modalState.stageEl.scrollTop = startTop - (e.clientY - startY);
    });

    const stopDrag = () => {
      dragging = false;
      modalState.stageEl.classList.remove("is-dragging");
    };
    modalState.stageEl.addEventListener("pointerup", stopDrag);
    modalState.stageEl.addEventListener("pointercancel", stopDrag);

    return root;
  };

  const openZoomModal = async (container) => {
    if (!container) return;
    const host = container.querySelector(".kr-mermaid-host");
    if (!host) return;
    if (!host.querySelector("svg")) {
      await renderHost(host);
    }
    const sourceSvg = host.querySelector("svg");
    if (!sourceSvg) return;

    const root = ensureModal();
    const imgAlt = (
      container.querySelector(".kr-diagram-figure img")?.getAttribute("alt") || ""
    ).trim();
    const shortAlt = imgAlt.split(/[：:]/)[0].trim();
    modalState.titleEl.textContent =
      shortAlt && shortAlt.length <= 24 ? shortAlt : "流程图预览";

    const clone = sourceSvg.cloneNode(true);
    clone.style.maxWidth = "none";
    clone.style.backgroundColor = "transparent";
    clone.style.cursor = "inherit";

    modalState.stageEl.innerHTML = "";
    modalState.stageEl.appendChild(clone);
    modalState.svgEl = clone;

    const vbWidth =
      parseFloat(sourceSvg.dataset.vbWidth || "") ||
      sourceSvg.getBoundingClientRect().width ||
      600;
    const vbHeight =
      parseFloat(sourceSvg.dataset.vbHeight || "") ||
      sourceSvg.getBoundingClientRect().height ||
      400;
    modalState.vbWidth = vbWidth;
    modalState.vbHeight = vbHeight;

    modalState.prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    root.hidden = false;

    const stageW = modalState.stageEl.clientWidth || window.innerWidth * 0.85;
    const stageH = modalState.stageEl.clientHeight || window.innerHeight * 0.72;
    const fit = Math.min(
      (stageW - 48) / vbWidth,
      (stageH - 48) / vbHeight,
      2.2,
    );
    modalState.fitScale = Math.min(3.0, Math.max(0.5, fit));
    applyModalScale(modalState.fitScale);

    const closeBtn = root.querySelector(".kr-mermaid-modal-btn.is-close");
    if (closeBtn) closeBtn.focus();
  };

  const switchTab = (tabsRoot, targetTab) => {
    if (!tabsRoot) return;
    tabsRoot.querySelectorAll(".kr-diagram-tab").forEach((btn) => {
      const active = btn.getAttribute("data-tab") === targetTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    tabsRoot.querySelectorAll(".kr-diagram-panel").forEach((panel) => {
      const active = panel.getAttribute("data-panel") === targetTab;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });

    const isMermaid = targetTab === "mermaid";
    const copyBtn = tabsRoot.querySelector(".kr-diagram-copy");
    if (copyBtn) copyBtn.hidden = !isMermaid;
    const zoomBtn = tabsRoot.querySelector(".kr-diagram-zoom");
    if (zoomBtn) zoomBtn.hidden = !isMermaid;

    if (isMermaid) {
      const host = tabsRoot.querySelector(".kr-mermaid-host");
      if (host) {
        renderHost(host);
      }
    }
  };

  const copySourceText = async (btn) => {
    const container = btn.closest(".kr-diagram-tabs, .kr-diagram-card");
    if (!container) return;
    const host = container.querySelector(".kr-mermaid-host");
    const raw = host ? host.getAttribute("data-mermaid-src") : "";
    if (!raw) return;

    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(raw);
        ok = true;
      }
    } catch (_) {
      ok = false;
    }

    if (!ok) {
      const textarea = document.createElement("textarea");
      textarea.value = raw;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand("copy");
      } catch (_) {
        ok = false;
      }
      textarea.remove();
    }

    if (ok) {
      const orig = btn.textContent;
      btn.textContent = "已复制 ✓";
      btn.classList.add("is-copied");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("is-copied");
      }, 1800);
    }
  };

  const scanStandaloneHosts = () => {
    if (observer) {
      observer.disconnect();
    }

    const hosts = document.querySelectorAll(
      '.kr-mermaid-host[data-auto-render="true"]',
    );
    if (!hosts.length) return;

    if (typeof IntersectionObserver === "undefined") {
      hosts.forEach((host) => renderHost(host));
      return;
    }

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            observer.unobserve(entry.target);
            renderHost(entry.target);
          }
        });
      },
      { rootMargin: "200px 0px" },
    );

    hosts.forEach((host) => {
      if (!host.dataset.renderedTheme) {
        observer.observe(host);
      }
    });
  };

  // 事件委托：Tab 切换、放大弹窗、复制源码、点击 SVG 放大
  document.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".kr-diagram-tab");
    if (tabBtn) {
      const tabsRoot = tabBtn.closest("[data-diagram-tabs]");
      const targetTab = tabBtn.getAttribute("data-tab");
      if (tabsRoot && targetTab) {
        switchTab(tabsRoot, targetTab);
      }
      return;
    }

    const zoomBtn = e.target.closest(".kr-diagram-zoom");
    if (zoomBtn) {
      const container = zoomBtn.closest(".kr-diagram-tabs, .kr-diagram-card");
      if (container) openZoomModal(container);
      return;
    }

    const copyBtn = e.target.closest(".kr-diagram-copy");
    if (copyBtn) {
      copySourceText(copyBtn);
      return;
    }

    const svgEl = e.target.closest(".kr-mermaid-host svg");
    if (svgEl && !e.target.closest("a")) {
      const container = svgEl.closest(".kr-diagram-tabs, .kr-diagram-card");
      if (container) openZoomModal(container);
    }
  });

  // 键盘支持：Esc 关闭弹窗 + 左右方向键切换 Tab
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalState.root && !modalState.root.hidden) {
      e.preventDefault();
      closeZoomModal();
      return;
    }

    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const tabBtn = e.target.closest(".kr-diagram-tab");
    if (!tabBtn) return;
    const tabsRoot = tabBtn.closest("[data-diagram-tabs]");
    if (!tabsRoot) return;
    const tabs = Array.from(tabsRoot.querySelectorAll(".kr-diagram-tab"));
    const idx = tabs.indexOf(tabBtn);
    if (idx === -1 || tabs.length < 2) return;
    const nextIdx =
      e.key === "ArrowRight"
        ? (idx + 1) % tabs.length
        : (idx - 1 + tabs.length) % tabs.length;
    const nextBtn = tabs[nextIdx];
    e.preventDefault();
    nextBtn.focus();
    switchTab(tabsRoot, nextBtn.getAttribute("data-tab"));
  });

  // 窗口尺寸变化时自动重算可见 SVG 比例
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      document
        .querySelectorAll(".kr-mermaid-host[data-rendered-theme]")
        .forEach((host) => {
          if (host.closest("[hidden]")) return;
          const svg = host.querySelector("svg");
          if (svg) normalizeMermaidSvg(svg, host);
        });
    }, 150);
  });

  // 监听亮/暗色切换，仅重绘当前可见的已渲染图表
  const themeObserver = new MutationObserver(() => {
    const currentTheme = getActiveTheme();
    document
      .querySelectorAll(".kr-mermaid-host[data-rendered-theme]")
      .forEach((host) => {
        if (host.dataset.renderedTheme === currentTheme) return;
        const hiddenPanel = host.closest("[hidden]");
        if (hiddenPanel) {
          delete host.dataset.renderedTheme;
        } else {
          renderHost(host);
        }
      });
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scanStandaloneHosts);
  } else {
    scanStandaloneHosts();
  }

  window.addEventListener("pjax:complete", scanStandaloneHosts);
})();
