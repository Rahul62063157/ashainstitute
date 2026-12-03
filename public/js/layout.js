import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import {
  fetchPublishedCollection,
  fetchSiteSettings,
  getCachedPublishedCollection,
  getCachedSiteSettings
} from "./firebase-service.js";
import { optimizeCloudinaryUrl } from "./cloudinary.js";
import { buildWhatsAppUrl, escapeHtml, openFirebaseSetupModal, renderIconOrCustom, sanitizeUrl } from "./ui.js";

function navHref(sectionId) {
  const isHome =
    window.location.pathname === "/" ||
    window.location.pathname.endsWith("/index.html") ||
    window.location.pathname.endsWith("/");
  return isHome ? `#${sectionId}` : `index.html#${sectionId}`;
}

export async function initSharedLayout(activePage = "home", onSettingsUpdated = null) {
  const cachedSettings = getCachedSiteSettings();
  const cachedSocial = getCachedPublishedCollection("socialLinks");

  const initialSettings = cachedSettings || { ...INSTITUTE_DEFAULTS, _configured: isFirebaseConfigured() };
  const initialSocial = Array.isArray(cachedSocial) ? cachedSocial : [];

  // Instant paint using defaults or cached settings (0ms)
  const applyLayout = (settings, socialLinks) => {
    renderSetupBannerIfNeeded(settings);
    updateDynamicFavicon(settings);
    renderTopBarAndHeader(settings, activePage);
    renderFooter(settings, socialLinks);
    renderFloatingWhatsApp(settings);
  };

  applyLayout(initialSettings, initialSocial);

  if (!isFirebaseConfigured()) {
    return initialSettings;
  }

  try {
    const [fetchedSettings, fetchedSocial] = await Promise.all([
      fetchSiteSettings(),
      fetchPublishedCollection("socialLinks", { maxItems: 20 }).catch(() => initialSocial)
    ]);

    const prevSig = JSON.stringify({ s: initialSettings, l: initialSocial });
    const nextSig = JSON.stringify({ s: fetchedSettings, l: fetchedSocial });

    if (prevSig !== nextSig || !cachedSettings) {
      applyLayout(fetchedSettings, fetchedSocial);
      if (typeof onSettingsUpdated === "function") {
        onSettingsUpdated(fetchedSettings);
      }
    }
    return fetchedSettings;
  } catch (err) {
    console.warn("Unable to load remote settings/socialLinks:", err);
    return initialSettings;
  }
}

function updateDynamicFavicon(settings) {
  if (!settings?.faviconUrl) return;
  const safeFav = sanitizeUrl(optimizeCloudinaryUrl(settings.faviconUrl, { width: 128 }), "");
  if (!safeFav) return;
  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = safeFav;
}

function renderSetupBannerIfNeeded(settings) {
  const mount = document.getElementById("setup-banner-mount");
  if (!mount) return;

  if (isFirebaseConfigured()) {
    mount.innerHTML = "";
    return;
  }

  mount.innerHTML = `
    <div class="setup-banner" role="region" aria-label="Firebase configuration notice">
      <div class="container setup-banner-inner">
        <div>
          <strong>Setup Required:</strong> Firebase is not configured yet. Dynamic courses, banners, gallery, admissions, and verification require Firebase credentials in <code>public/js/firebase-config.js</code>.
        </div>
        <button type="button" id="open-setup-guide-btn" class="btn btn-sm btn-primary">
          Setup Instructions
        </button>
      </div>
    </div>
  `;

  document
    .getElementById("open-setup-guide-btn")
    ?.addEventListener("click", openFirebaseSetupModal);
}

function renderTopBarAndHeader(settings, activePage) {
  const mount = document.getElementById("site-header-mount");
  if (!mount) return;

  const logoSrc = settings.logoUrl
    ? optimizeCloudinaryUrl(settings.logoUrl, { width: 160 })
    : "assets/favicon.svg";
  const safeName = escapeHtml(settings.instituteName || INSTITUTE_DEFAULTS.instituteName);
  const safeCert = escapeHtml(settings.certification || INSTITUTE_DEFAULTS.certification);
  const safeNiti = escapeHtml(settings.nitiAayogId || INSTITUTE_DEFAULTS.nitiAayogId);
  const safePhone = escapeHtml(settings.phone || INSTITUTE_DEFAULTS.phone);

  const navItems = [
    { label: "Home", href: navHref("home"), key: "home" },
    { label: "About", href: navHref("about"), key: "about" },
    { label: "Founder", href: "director.html", key: "director" },
    { label: "Courses", href: navHref("courses"), key: "courses" },
    { label: "Facilities", href: navHref("facilities"), key: "facilities" },
    { label: "Gallery", href: navHref("gallery"), key: "gallery" },
    { label: "Verify Cert", href: "verify.html", key: "verify" },
    { label: "Contact", href: navHref("contact"), key: "contact" }
  ];

  mount.innerHTML = `
    <div class="top-bar">
      <div class="container top-bar-inner">
        <div class="top-bar-left">
          <span class="top-bar-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
            ${safeCert}
          </span>
          <span class="top-bar-sep" aria-hidden="true"></span>
          <span class="top-bar-niti">NITI Aayog ID: <strong>${safeNiti}</strong></span>
        </div>
        <div class="top-bar-right">
          <a class="top-bar-link top-bar-phone" href="tel:+91${safePhone.replace(/\D/g, "")}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span>${safePhone}</span>
          </a>
          <a class="top-bar-link" href="status.html">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <span>Track Application</span>
          </a>
          <a class="top-bar-link top-bar-portal" href="student.html">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <span>Student Portal</span>
          </a>
        </div>
      </div>
    </div>
    <header class="site-header" id="site-header">
      <div class="container header-inner">
        <a href="index.html" class="brand" aria-label="${safeName} Home">
          <span class="brand-logo-wrap">
            <img src="${sanitizeUrl(logoSrc, "assets/favicon.svg")}" alt="${safeName} Logo" class="brand-logo" />
          </span>
          <span class="brand-text">
            <span class="brand-name">${safeName}</span>
            <span class="brand-sub">${escapeHtml(settings.additionalTagline || INSTITUTE_DEFAULTS.additionalTagline)}</span>
          </span>
        </a>

        <nav class="nav-desktop" aria-label="Primary navigation">
          ${navItems
            .map(
              (item) =>
                `<a href="${item.href}" class="nav-link ${activePage === item.key ? "active" : ""}">${item.label}</a>`
            )
            .join("")}
        </nav>

        <div class="header-actions">
          <a href="status.html" class="btn btn-sm btn-nav-status ${activePage === "status" ? "active" : ""}">${escapeHtml(
            settings.buttonLabels?.navStatus || "Check Status"
          )}</a>
          <a href="admission.html" class="btn btn-sm btn-nav-cta">
            ${
              settings.customIcons?.applyBtnIconUrl
                ? renderIconOrCustom(settings.customIcons.applyBtnIconUrl, "", "Apply", 15)
                : ""
            }
            <span>${escapeHtml(settings.buttonLabels?.navApply || "Apply Now")}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </a>
        </div>

        <button
          type="button"
          class="mobile-menu-btn"
          id="mobile-menu-toggle"
          aria-expanded="false"
          aria-controls="mobile-nav-drawer"
          aria-label="Toggle navigation menu"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>

      <div id="mobile-nav-drawer" class="mobile-drawer">
        <div class="mobile-nav-list">
          ${navItems
            .map(
              (item) =>
                `<a href="${item.href}" class="mobile-nav-link ${activePage === item.key ? "active" : ""}">${item.label}</a>`
            )
            .join("")}
          <a href="status.html" class="mobile-nav-link ${activePage === "status" ? "active" : ""}">Application Status</a>
          <a href="student.html" class="mobile-nav-link ${activePage === "student" ? "active" : ""}">Student Login</a>
        </div>
        <div class="mobile-actions">
          <a href="${navHref("contact")}" class="btn btn-outline-red">Contact Us</a>
          <a href="admission.html" class="btn btn-nav-cta">Apply Now</a>
        </div>
      </div>
    </header>
  `;

  const headerEl = document.getElementById("site-header");
  if (headerEl && !window.__ashaHeaderScrollBound) {
    window.__ashaHeaderScrollBound = true;
    const syncScroll = () => {
      document.getElementById("site-header")?.classList.toggle("scrolled", window.scrollY > 18);
    };
    window.addEventListener("scroll", syncScroll, { passive: true });
    syncScroll();
  }

  const toggleBtn = document.getElementById("mobile-menu-toggle");
  const drawer = document.getElementById("mobile-nav-drawer");
  if (toggleBtn && drawer) {
    toggleBtn.addEventListener("click", () => {
      const isOpen = drawer.classList.toggle("open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
    });
    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        drawer.classList.remove("open");
        toggleBtn.setAttribute("aria-expanded", "false");
      });
    });
  }
}

function renderFooter(settings, socialLinks) {
  const mount = document.getElementById("site-footer-mount");
  if (!mount) return;

  const logoSrc = settings.logoUrl
    ? optimizeCloudinaryUrl(settings.logoUrl, { width: 160 })
    : "assets/favicon.svg";
  const safeName = escapeHtml(settings.instituteName || INSTITUTE_DEFAULTS.instituteName);
  const safeTagline = escapeHtml(settings.tagline || INSTITUTE_DEFAULTS.tagline);
  const safeAddress = escapeHtml(settings.address || INSTITUTE_DEFAULTS.address);
  const safePhone = escapeHtml(settings.phone || INSTITUTE_DEFAULTS.phone);
  const safeNiti = escapeHtml(settings.nitiAayogId || INSTITUTE_DEFAULTS.nitiAayogId);
  const safeCert = escapeHtml(settings.certification || INSTITUTE_DEFAULTS.certification);

  const copyrightHtml = settings.copyrightText
    ? escapeHtml(settings.copyrightText)
    : `Copyright information managed via institute settings. ${safeName}.`;

  const socialHtml = socialLinks.length
    ? `<div class="social-row">
        ${socialLinks
          .map((s) => {
            const iconImg = s.iconUrl
              ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(s.iconUrl, { width: 64 }))}" alt="" style="width:15px;height:15px;object-fit:contain;border-radius:3px;" />`
              : "";
            return `<a href="${sanitizeUrl(s.url)}" target="_blank" rel="noopener noreferrer" class="social-pill" style="display:inline-flex;align-items:center;gap:0.35rem;">${iconImg}<span>${escapeHtml(
              s.label || s.platform || "Social"
            )}</span></a>`;
          })
          .join("")}
      </div>`
    : "";

  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand" style="margin-bottom:0.85rem;">
              <span class="brand-logo-wrap">
                <img src="${sanitizeUrl(logoSrc, "assets/favicon.svg")}" alt="${safeName} Logo" class="brand-logo" loading="lazy" />
              </span>
              <span class="brand-text">
                <span class="brand-name" style="color:var(--color-bright-gold);">${safeName}</span>
                <span class="brand-sub" style="color:#E6DCCE;">${safeCert}</span>
              </span>
            </div>
            <p style="font-size:0.9rem;color:#D8CFC2;margin-bottom:0.65rem;">${safeTagline}</p>
            <p style="font-size:0.84rem;color:var(--color-bright-gold);margin-bottom:0;">NITI Aayog Unique ID: ${safeNiti}</p>
            ${socialHtml}
          </div>

          <div>
            <h3 class="footer-title">Quick Links</h3>
            <ul class="footer-links">
              <li><a href="${navHref("home")}">Home</a></li>
              <li><a href="${navHref("about")}">About Us</a></li>
              <li><a href="director.html">Founder &amp; Director</a></li>
              <li><a href="${navHref("facilities")}">Facilities</a></li>
              <li><a href="${navHref("gallery")}">Photo Gallery</a></li>
              <li><a href="admission.html">Online Admission</a></li>
              <li><a href="${navHref("contact")}">Contact Us</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Courses & Portals</h3>
            <ul class="footer-links">
              <li><a href="${navHref("courses")}">All Computer Courses</a></li>
              <li><a href="${navHref("programming")}">Programming Languages</a></li>
              <li><a href="status.html">Application Status Check</a></li>
              <li><a href="verify.html">Certificate Verification</a></li>
              <li><a href="student.html">Student Login Portal</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Contact Institute</h3>
            <ul class="footer-links">
              <li>${safeAddress}</li>
              <li>Phone: <a href="tel:+91${safePhone.replace(/\D/g, "")}">${safePhone}</a></li>
              <li><a href="${buildWhatsAppUrl(settings.whatsappNumber || safePhone, settings.whatsappDefaultMessage)}" target="_blank" rel="noopener noreferrer">WhatsApp Enquiry</a></li>
              <li>Director: ${escapeHtml(settings.directorName || INSTITUTE_DEFAULTS.directorName)}</li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>${copyrightHtml}</span>
          <span>${escapeHtml(settings.promotionalText || INSTITUTE_DEFAULTS.promotionalText)}</span>
        </div>
      </div>
    </footer>
  `;
}

function renderFloatingWhatsApp(settings) {
  const existing = document.getElementById("floating-whatsapp-btn");
  if (existing) existing.remove();

  const phone = settings.whatsappNumber || settings.phone || INSTITUTE_DEFAULTS.whatsappNumber;
  const msg = settings.whatsappDefaultMessage || INSTITUTE_DEFAULTS.whatsappDefaultMessage;
  const href = buildWhatsAppUrl(phone, msg);

  const link = document.createElement("a");
  link.id = "floating-whatsapp-btn";
  link.className = "floating-whatsapp";
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", "Chat on WhatsApp with ASHA Computer Education Center");
  const defaultWaSvg = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.26-1.38a9.9 9.9 0 004.78 1.22h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.77 14.08c-.24.68-1.42 1.3-1.97 1.38-.5.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37h.58c.19 0 .44-.07.69.52.25.6.86 2.1.94 2.25.08.15.13.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.01 2.1 1.33 2.4 1.48.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.75.83 2.05.98.3.15.5.22.58.35.07.12.07.73-.17 1.41z"/>
    </svg>
  `;
  const waLabel = escapeHtml(settings.buttonLabels?.whatsapp || "WhatsApp");
  link.innerHTML = `${renderIconOrCustom(settings.customIcons?.whatsappIconUrl, defaultWaSvg, waLabel, 20)}<span>${waLabel}</span>`;
  document.body.appendChild(link);
}
