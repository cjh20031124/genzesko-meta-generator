(() => {
  "use strict";

  const DEFAULT_PREVIEW_IMAGE = "assets/og-preview.svg";
  const MAX_VISIBLE_RECOMMENDATIONS = 6;
  const GENERATION_COUNT_KEY = "genzesko-meta-generation-count";

  const form = document.querySelector("#meta-form");
  const resultDialog = document.querySelector("#result-dialog");
  const dialogPreview = document.querySelector("#dialog-preview");
  const generatedCodeElement = document.querySelector("#generated-code");
  const copyStatus = document.querySelector("#copy-status");
  const toast = document.querySelector("#toast");
  const tipPopover = document.querySelector("#tip-popover");
  const generationCount = document.querySelector("#meta-generation-count");

  const elements = {
    title: document.querySelector("#page-title"),
    description: document.querySelector("#page-description"),
    url: document.querySelector("#page-url"),
    image: document.querySelector("#image-url"),
    siteName: document.querySelector("#site-name"),
    type: document.querySelector("#content-type"),
    imageAlt: document.querySelector("#image-alt"),
    locale: document.querySelector("#locale"),
    twitterHandle: document.querySelector("#twitter-handle"),
    themeColor: document.querySelector("#theme-color"),
    robots: document.querySelector("#robots"),
    previewImage: document.querySelector("#preview-image"),
    previewImageFallback: document.querySelector("#preview-image-fallback"),
    fallbackTitle: document.querySelector("#fallback-title"),
    previewDomain: document.querySelector("#preview-domain"),
    previewTitle: document.querySelector("#preview-card-title"),
    previewDescription: document.querySelector("#preview-card-description"),
    previewSiteName: document.querySelector("#preview-site-name"),
    slackMessageUrl: document.querySelector("#slack-message-url"),
    socialPreview: document.querySelector("#social-preview"),
    qualityScore: document.querySelector("#quality-score"),
    scoreRing: document.querySelector("#score-ring"),
    scoreRingValue: document.querySelector("#score-ring-value"),
    qualityList: document.querySelector("#quality-list"),
    themeColorValue: document.querySelector("#theme-color-value")
  };

  const fieldMessageIds = {
    title: "page-title-message",
    description: "page-description-message",
    url: "page-url-message",
    image: "image-url-message",
    siteName: "site-name-message"
  };

  const state = {
    platform: "linkedin",
    imageLoadFailed: false,
    toastTimer: null,
    tipTimer: null
  };

  function cleanText(value) {
    return String(value || "").trim().replace(/\s+/g, " ");
  }

  function getGenerationCount() {
    try {
      return Math.max(0, Number.parseInt(window.localStorage.getItem(GENERATION_COUNT_KEY), 10) || 0);
    } catch {
      return 0;
    }
  }

  function renderGenerationCount() {
    generationCount.textContent = getGenerationCount().toLocaleString();
  }

  function incrementGenerationCount() {
    const nextCount = getGenerationCount() + 1;
    try {
      window.localStorage.setItem(GENERATION_COUNT_KEY, String(nextCount));
    } catch {
      // The visible counter still updates when browser storage is unavailable.
    }
    generationCount.textContent = nextCount.toLocaleString();
  }

  function getValues() {
    return {
      title: cleanText(elements.title.value),
      description: cleanText(elements.description.value),
      url: cleanText(elements.url.value),
      image: cleanText(elements.image.value),
      siteName: cleanText(elements.siteName.value),
      type: elements.type.value || "website",
      imageAlt: cleanText(elements.imageAlt.value),
      locale: cleanText(elements.locale.value) || "en_US",
      twitterHandle: normalizeTwitterHandle(elements.twitterHandle.value),
      themeColor: elements.themeColor.value || "#91d7f2",
      robots: elements.robots.value || "index, follow"
    };
  }

  function normalizeTwitterHandle(value) {
    const handle = cleanText(value);
    if (!handle) return "";
    return handle.startsWith("@") ? handle : `@${handle}`;
  }

  function isValidAbsoluteUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  function safeDomain(url) {
    if (!isValidAbsoluteUrl(url)) return "example.com";
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "example.com";
    }
  }

  function escapeAttribute(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function analyze(values) {
    const issues = [];
    let score = 0;

    const requiredChecks = [
      ["title", values.title, "Add a page title."],
      ["description", values.description, "Add a page description."],
      ["url", values.url, "Add the canonical page URL."],
      ["image", values.image, "Add a public preview image URL."],
      ["siteName", values.siteName, "Add the site or brand name."]
    ];

    requiredChecks.forEach(([field, value, message]) => {
      if (value) {
        score += 12;
      } else {
        issues.push({ field, type: "error", message });
      }
    });

    if (values.title) {
      if (values.title.length >= 35 && values.title.length <= 70) {
        score += 8;
        issues.push({ type: "good", message: "Title length is well balanced." });
      } else if (values.title.length < 20) {
        issues.push({ field: "title", type: "warning", message: "Title is quite short; add a clear benefit or context." });
      } else if (values.title.length > 70) {
        issues.push({ field: "title", type: "warning", message: "Title may be truncated on some platforms." });
      } else {
        score += 5;
      }
    }

    if (values.description) {
      if (values.description.length >= 80 && values.description.length <= 160) {
        score += 8;
        issues.push({ type: "good", message: "Description length is ready for social sharing." });
      } else if (values.description.length < 50) {
        issues.push({ field: "description", type: "warning", message: "Description is short; explain the page benefit more clearly." });
      } else if (values.description.length > 160) {
        issues.push({ field: "description", type: "warning", message: "Description may be shortened by social platforms." });
      } else {
        score += 5;
      }
    }

    if (values.url) {
      if (!isValidAbsoluteUrl(values.url)) {
        issues.push({ field: "url", type: "error", message: "Use a complete URL such as https://example.com/page." });
      } else if (!values.url.startsWith("https://")) {
        score += 2;
        issues.push({ field: "url", type: "warning", message: "HTTPS is strongly recommended for the canonical URL." });
      } else {
        score += 7;
      }

      if (/[?&](utm_|fbclid|gclid)/i.test(values.url)) {
        issues.push({ field: "url", type: "warning", message: "Remove tracking parameters from the canonical URL." });
      }
    }

    if (values.image) {
      if (!isValidAbsoluteUrl(values.image)) {
        issues.push({ field: "image", type: "error", message: "The preview image must use a complete public URL." });
      } else if (!values.image.startsWith("https://")) {
        score += 2;
        issues.push({ field: "image", type: "warning", message: "Use an HTTPS image URL for better crawler compatibility." });
      } else {
        score += 7;
      }
    }

    if (values.imageAlt) {
      score += 4;
      issues.push({ type: "good", message: "Image alt text improves accessibility." });
    } else {
      issues.push({ type: "warning", message: "Add image alt text for accessibility." });
    }

    if (values.locale) score += 2;
    if (values.twitterHandle) score += 2;
    if (values.themeColor) score += 2;

    const hasBlockingErrors = issues.some((issue) => issue.type === "error");
    return {
      score: Math.min(100, score),
      issues,
      hasBlockingErrors
    };
  }

  function setFieldState(fieldName, issue) {
    const wrapper = document.querySelector(`[data-field-wrapper="${fieldName}"]`);
    const messageElement = document.querySelector(`#${fieldMessageIds[fieldName]}`);
    if (!wrapper || !messageElement) return;

    wrapper.classList.remove("has-error", "has-warning", "is-valid");
    messageElement.textContent = "";

    if (!issue) {
      const value = getValues()[fieldName];
      if (value) wrapper.classList.add("is-valid");
      return;
    }

    wrapper.classList.add(issue.type === "error" ? "has-error" : "has-warning");
    messageElement.textContent = issue.message;
  }

  function renderValidation({ focusFirstError = false, shakeForm = false } = {}) {
    const values = getValues();
    const analysis = analyze(values);

    Object.keys(fieldMessageIds).forEach((fieldName) => {
      const fieldIssue = analysis.issues.find(
        (issue) => issue.field === fieldName && (issue.type === "error" || issue.type === "warning")
      );
      setFieldState(fieldName, fieldIssue);
    });

    elements.qualityScore.textContent = String(analysis.score);
    elements.scoreRingValue.textContent = `${analysis.score}%`;
    elements.scoreRing.style.setProperty("--score", `${analysis.score * 3.6}deg`);

    const prioritized = [...analysis.issues].sort((a, b) => {
      const order = { error: 0, warning: 1, good: 2 };
      return order[a.type] - order[b.type];
    });

    elements.qualityList.innerHTML = "";
    if (prioritized.length === 0) {
      const item = document.createElement("li");
      item.className = "neutral";
      item.textContent = "Complete the form to see recommendations.";
      elements.qualityList.append(item);
    } else {
      prioritized.slice(0, MAX_VISIBLE_RECOMMENDATIONS).forEach((issue) => {
        const item = document.createElement("li");
        item.className = issue.type;
        item.textContent = issue.message;
        elements.qualityList.append(item);
      });
    }

    if (focusFirstError && analysis.hasBlockingErrors) {
      const firstError = analysis.issues.find((issue) => issue.type === "error" && issue.field);
      const inputMap = {
        title: elements.title,
        description: elements.description,
        url: elements.url,
        image: elements.image,
        siteName: elements.siteName
      };
      inputMap[firstError?.field]?.focus();
    }

    if (shakeForm && analysis.hasBlockingErrors) {
      form.classList.remove("shake");
      void form.offsetWidth;
      form.classList.add("shake");
    }

    return analysis;
  }

  function updateCharacterCounts() {
    document.querySelectorAll("[data-count-for]").forEach((counter) => {
      const input = document.querySelector(`#${counter.dataset.countFor}`);
      if (!input) return;
      const recommended = input.id === "page-title" ? 70 : 160;
      counter.textContent = `${input.value.length}/${recommended}`;
    });
  }

  function updateLivePreview() {
    const values = getValues();
    elements.previewTitle.textContent = values.title || "Your page title will appear here";
    elements.previewDescription.textContent =
      values.description ||
      "Add a clear description so people understand what they will find before opening your link.";
    elements.previewDomain.textContent = safeDomain(values.url);
    elements.slackMessageUrl.textContent = `↗ ${safeDomain(values.url)}/…`;
    elements.previewSiteName.textContent = values.siteName || "Your site name";
    elements.fallbackTitle.textContent = values.title || "Your preview image";

    if (values.image && isValidAbsoluteUrl(values.image)) {
      if (elements.previewImage.dataset.currentUrl !== values.image) {
        state.imageLoadFailed = false;
        elements.previewImage.dataset.currentUrl = values.image;
        elements.previewImage.src = values.image;
      }
    } else {
      state.imageLoadFailed = false;
      elements.previewImage.dataset.currentUrl = DEFAULT_PREVIEW_IMAGE;
      elements.previewImage.src = DEFAULT_PREVIEW_IMAGE;
    }

    elements.previewImage.alt = values.imageAlt || "Social preview image";
    elements.previewImage.hidden = state.imageLoadFailed;
    elements.previewImageFallback.hidden = !state.imageLoadFailed;

    elements.themeColorValue.textContent = values.themeColor;
    updateCharacterCounts();
    renderValidation();
  }

  function generateMetaCode(values) {
    const title = escapeAttribute(values.title);
    const description = escapeAttribute(values.description);
    const url = escapeAttribute(values.url);
    const image = escapeAttribute(values.image);
    const siteName = escapeAttribute(values.siteName);
    const imageAlt = escapeAttribute(values.imageAlt || `${values.siteName} social preview image`);
    const locale = escapeAttribute(values.locale);
    const twitterHandle = escapeAttribute(values.twitterHandle);
    const themeColor = escapeAttribute(values.themeColor);
    const robots = escapeAttribute(values.robots);
    const type = escapeAttribute(values.type);

    const lines = [
      "<!-- Primary metadata -->",
      `<title>${title}</title>`,
      `<meta name="description" content="${description}" />`,
      `<meta name="robots" content="${robots}" />`,
      `<meta name="theme-color" content="${themeColor}" />`,
      `<link rel="canonical" href="${url}" />`,
      "",
      "<!-- Open Graph / Facebook / LinkedIn -->",
      `<meta property="og:type" content="${type}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:image" content="${image}" />`,
      `<meta property="og:image:alt" content="${imageAlt}" />`,
      `<meta property="og:site_name" content="${siteName}" />`,
      `<meta property="og:locale" content="${locale}" />`,
      "",
      "<!-- X / Twitter -->",
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:url" content="${url}" />`,
      `<meta name="twitter:title" content="${title}" />`,
      `<meta name="twitter:description" content="${description}" />`,
      `<meta name="twitter:image" content="${image}" />`,
      `<meta name="twitter:image:alt" content="${imageAlt}" />`
    ];

    if (twitterHandle) {
      lines.push(`<meta name="twitter:site" content="${twitterHandle}" />`);
      lines.push(`<meta name="twitter:creator" content="${twitterHandle}" />`);
    }

    return lines.join("\n");
  }

  function clonePreviewIntoDialog() {
    dialogPreview.innerHTML = elements.socialPreview.innerHTML;
    dialogPreview.className = elements.socialPreview.className;
    dialogPreview.classList.add("dialog-preview-card");
    dialogPreview.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
  }

  function openResultDialog() {
    const values = getValues();
    generatedCodeElement.textContent = generateMetaCode(values);
    copyStatus.textContent = "";
    clonePreviewIntoDialog();

    if (typeof resultDialog.showModal === "function") {
      resultDialog.showModal();
    } else {
      resultDialog.setAttribute("open", "");
    }
  }

  async function copyGeneratedCode() {
    const code = generatedCodeElement.textContent;
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }

    copyStatus.textContent = "Copied! Paste this block inside your page’s <head> element.";
    const button = document.querySelector("#copy-code-button");
    button.textContent = "Copied!";
    setTimeout(() => {
      button.textContent = "Copy code";
    }, 1600);
  }

  function showToast(message) {
    clearTimeout(state.toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    state.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  }

  function showTip(button) {
    clearTimeout(state.tipTimer);
    const text = button.dataset.tip;
    const rect = button.getBoundingClientRect();
    tipPopover.textContent = text;
    tipPopover.hidden = false;

    const desiredLeft = rect.right - 300;
    const left = Math.max(16, Math.min(desiredLeft, window.innerWidth - 336));
    let top = rect.bottom + 10;
    if (top + 120 > window.innerHeight) top = rect.top - 112;

    tipPopover.style.left = `${left}px`;
    tipPopover.style.top = `${Math.max(12, top)}px`;
    state.tipTimer = setTimeout(() => {
      tipPopover.hidden = true;
    }, 5200);
  }

  function applyPlatform(platform) {
    state.platform = platform;
    elements.socialPreview.classList.remove("platform-linkedin", "platform-x", "platform-slack");
    elements.socialPreview.classList.add(`platform-${platform}`);

    document.querySelectorAll(".preview-tab").forEach((tab) => {
      const isActive = tab.dataset.platform === platform;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
  }

  function loadExample() {
    elements.title.value = "Taskly — Plan projects without the chaos";
    elements.description.value =
      "A calm project workspace for small teams to plan tasks, track deadlines, and ship work together.";
    elements.url.value = "https://example.com/taskly";
    elements.image.value = new URL(DEFAULT_PREVIEW_IMAGE, window.location.href).href;
    elements.siteName.value = "Taskly";
    elements.type.value = "website";
    elements.imageAlt.value = "Taskly project dashboard with cards, deadlines, and team progress";
    elements.locale.value = "en_US";
    elements.twitterHandle.value = "@tasklyapp";
    updateLivePreview();
    showToast("Example content loaded. Replace it with your own details.");
  }

  function renderContacts() {
    const config = window.SITE_CONFIG || {};
    const ownerName = config.ownerName || "Your Name";
    const contacts = Array.isArray(config.contacts) ? config.contacts : [];
    const repositoryUrl = config.repositoryUrl || "#contact";
    const contactContainer = document.querySelector("#contact-links");

    document.querySelector("#footer-owner").textContent = ownerName;
    document.querySelector("#header-github-link").href = repositoryUrl;

    const icons = {
      "Portfolio website": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2m6.9 6h-3a15.6 15.6 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8M12 4c.8 1.2 1.5 2.5 1.8 4h-3.6c.3-1.5 1-2.8 1.8-4M4.3 14a8.1 8.1 0 0 1 0-4h3.4a16.4 16.4 0 0 0 0 4H4.3m.8 2h3a15.6 15.6 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16m3-8h-3A8 8 0 0 1 9.5 4.4 15.6 15.6 0 0 0 8.1 8m3.9 12c-.8-1.2-1.5-2.5-1.8-4h3.6c-.3 1.5-1 2.8-1.8 4m2.2-6h-4.4a14.2 14.2 0 0 1 0-4h4.4a14.2 14.2 0 0 1 0 4m.3 5.6a15.6 15.6 0 0 0 1.4-3.6h3a8 8 0 0 1-4.4 3.6M16.3 14a16.4 16.4 0 0 0 0-4h3.4a8.1 8.1 0 0 1 0 4h-3.4Z"></path></svg>',
      Email: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 8 12 13 4 8V6l8 5 8-5m0-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z"></path></svg>',
      GitHub: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2A10 10 0 0 0 2 12c0 4.4 2.9 8.2 6.8 9.5.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-4.9 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.7 9.7 0 0 1 5 0c2-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.6-4.6 4.9.4.3.7 1 .7 2v3c0 .3.2.6.7.5A10 10 0 0 0 22 12 10 10 0 0 0 12 2Z"></path></svg>',
      LinkedIn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3c0-1.6-1.3-2.8-2.8-2.8-.8 0-1.5.3-2 .8V9.6H11v8.9h2.7v-5.2c0-.7.6-1.3 1.3-1.3s1.3.6 1.3 1.3v5.2h2.2M8.1 8A1.6 1.6 0 1 0 8.1 4.9 1.6 1.6 0 0 0 8.1 8m1.3 10.5V9.6H6.8v8.9h2.6Z"></path></svg>',
      Instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7m11.3 1.7a1.2 1.2 0 1 1-1.2 1.2 1.2 1.2 0 0 1 1.2-1.2M12 7a5 5 0 1 1-5 5 5 5 0 0 1 5-5m0 2a3 3 0 1 0 3 3 3 3 0 0 0-3-3Z"></path></svg>'
    };

    contactContainer.innerHTML = "";
    contacts.forEach((contact) => {
      const link = document.createElement("a");
      link.className = "contact-link";
      link.href = contact.href;
      link.target = contact.href?.startsWith("http") ? "_blank" : "_self";
      link.rel = contact.href?.startsWith("http") ? "noreferrer" : "";

      link.setAttribute("aria-label", `${contact.label}: ${contact.value}`);
      const icon = document.createElement("span");
      icon.className = "contact-icon";
      icon.innerHTML = icons[contact.label] || icons["Portfolio website"];
      const label = document.createElement("span");
      label.className = "contact-label";
      label.textContent = contact.label;
      link.append(icon, label);
      contactContainer.append(link);
    });
  }

  form.addEventListener("input", updateLivePreview);
  form.addEventListener("change", updateLivePreview);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const analysis = renderValidation({ focusFirstError: true, shakeForm: true });
    if (analysis.hasBlockingErrors) {
      showToast("Complete the required fields before generating your code.");
      return;
    }
    incrementGenerationCount();
    openResultDialog();
  });

  elements.previewImage.addEventListener("load", () => {
    state.imageLoadFailed = false;
    elements.previewImage.hidden = false;
    elements.previewImageFallback.hidden = true;
  });

  elements.previewImage.addEventListener("error", () => {
    state.imageLoadFailed = true;
    elements.previewImage.hidden = true;
    elements.previewImageFallback.hidden = false;
  });

  document.querySelector("#check-button").addEventListener("click", () => {
    const analysis = renderValidation({ focusFirstError: true, shakeForm: true });
    showToast(
      analysis.hasBlockingErrors
        ? "Quality check complete. Fix the highlighted required fields."
        : `Quality check complete: ${analysis.score}/100.`
    );
  });

  document.querySelector("#load-example-button").addEventListener("click", loadExample);
  document.querySelector("#copy-code-button").addEventListener("click", copyGeneratedCode);
  document.querySelector("#close-dialog-button").addEventListener("click", () => resultDialog.close());

  resultDialog.addEventListener("click", (event) => {
    const bounds = resultDialog.getBoundingClientRect();
    const outside =
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom;
    if (outside) resultDialog.close();
  });

  document.querySelectorAll(".preview-tab").forEach((tab) => {
    tab.addEventListener("click", () => applyPlatform(tab.dataset.platform));
  });

  document.querySelectorAll(".tip-button").forEach((button) => {
    button.addEventListener("click", () => showTip(button));
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".tip-button") && !event.target.closest("#tip-popover")) {
      tipPopover.hidden = true;
    }
  });

  window.addEventListener("resize", () => {
    tipPopover.hidden = true;
  });

  document.querySelector("#current-year").textContent = String(new Date().getFullYear());
  renderContacts();
  renderGenerationCount();
  updateLivePreview();
})();
