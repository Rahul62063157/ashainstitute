import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import {
  fetchPublishedCollection,
  getCachedPublishedCollection,
  getCachedSiteSettings,
  getFriendlyErrorMessage,
  submitContactMessage
} from "./firebase-service.js";
import { optimizeCloudinaryUrl } from "./cloudinary.js";
import { initSharedLayout } from "./layout.js";
import {
  buildWhatsAppUrl,
  clearAlert,
  escapeHtml,
  formatDate,
  openFirebaseSetupModal,
  openModal,
  renderIconOrCustom,
  sanitizeUrl,
  setButtonLoading,
  showAlert
} from "./ui.js";

const DEFAULT_GALLERY_CATEGORIES = [
  "Institute",
  "Computer Lab",
  "Classroom",
  "Students",
  "Events",
  "Training",
  "Other"
];

let appSettings = { ...INSTITUTE_DEFAULTS };
let allCourses = [];
let activeCourseCategory = "All";
let allGallery = [];
let activeGalleryCategory = "All";
let filteredGallery = [];
let lightboxIndex = 0;
let bannerIntervalId = null;

document.addEventListener("DOMContentLoaded", async () => {
  const cachedSettings = getCachedSiteSettings();
  if (cachedSettings) {
    appSettings = cachedSettings;
  }

  hydrateHeroStaticIdentity(appSettings);
  renderAboutSection(appSettings);
  renderContactSection(appSettings);
  bindContactForm();
  setupLightboxEvents();
  setupScrollBehaviors();

  if (!isFirebaseConfigured()) {
    await initSharedLayout("home");
    renderUnconfiguredStates();
    return;
  }

  // Run layout + all data sections in parallel (with instant SWR cache paint inside each loader)
  await Promise.all([
    initSharedLayout("home", (freshSettings) => {
      appSettings = freshSettings;
      hydrateHeroStaticIdentity(appSettings);
      renderAboutSection(appSettings);
      renderContactSection(appSettings);
      if (allGallery.length) {
        renderGalleryFilterBar();
        renderGalleryGrid(activeGalleryCategory);
      }
    }).then((settings) => {
      appSettings = settings;
      hydrateHeroStaticIdentity(appSettings);
      renderAboutSection(appSettings);
      renderContactSection(appSettings);
      if (allGallery.length) {
        renderGalleryFilterBar();
        renderGalleryGrid(activeGalleryCategory);
      }
    }),
    loadBanners(),
    loadAnnouncements(),
    loadCourses(),
    loadProgrammingLanguages(),
    loadFacilities(),
    loadGallery()
  ]);
});

function renderUnconfiguredStates() {
  const setupHtml = (label) => `
    <div class="empty-state">
      <h3>Firebase Configuration Required</h3>
      <p>${escapeHtml(label)} will load dynamically once Firebase is configured in <code>public/js/firebase-config.js</code>.</p>
      <button type="button" class="btn btn-sm btn-outline-red setup-trigger-btn">View Setup Guide</button>
    </div>
  `;

  const targets = [
    ["announcements-container", "Published announcements"],
    ["courses-container", "Courses"],
    ["programming-container", "Programming languages"],
    ["facilities-container", "Institute facilities"],
    ["gallery-container", "Photo gallery"]
  ];

  for (const [id, label] of targets) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = setupHtml(label);
  }

  document.querySelectorAll(".setup-trigger-btn").forEach((btn) => {
    btn.addEventListener("click", openFirebaseSetupModal);
  });

  const bannerStatus = document.getElementById("hero-banner-status");
  if (bannerStatus) {
    bannerStatus.textContent = "Connect Firebase to load published banners";
  }

  const courseSelect = document.getElementById("admission-course");
  if (courseSelect) {
    courseSelect.innerHTML = `<option value="">Connect Firebase to load available courses</option>`;
  }
}

/* ==========================================================================
   Hero & Dynamic Banners
   ========================================================================== */
function hydrateHeroStaticIdentity(settings) {
  const logoEl = document.getElementById("hero-logo-img");
  if (logoEl) {
    const logoSrc = settings.logoUrl
      ? optimizeCloudinaryUrl(settings.logoUrl, { width: 160 })
      : "assets/favicon.svg";
    logoEl.src = sanitizeUrl(logoSrc, "assets/favicon.svg");
  }

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el && text) el.textContent = text;
  };

  setText("hero-institute-name", settings.instituteName);
  setText("hero-main-title", settings.heroTitle);
  setText("hero-highlight-title", settings.heroHighlight);
  setText("hero-desc-text", settings.heroDescription);
  setText("hero-side-heading", settings.additionalTagline);
  setText("hero-side-desc", settings.heroSideDescription);
  setText("hero-tagline-hindi", settings.tagline);
  setText("hero-promo-text", settings.promotionalText);
  setText("hero-cert-text", settings.certification);
  setText("hero-niti-text", `NITI Aayog ID: ${settings.nitiAayogId}`);
  setText("hero-director-mini", settings.directorName);
  setText("hero-address-mini", settings.address);
  setText("hero-hours-mini", settings.openingHours || "Mon – Sat: 7:00 AM – 6:30 PM");
  setText("hl-cert-title", settings.certification);
  setText("hl-niti-sub", `Unique ID: ${settings.nitiAayogId}`);
  setText("hl-director-sub", `Led by ${settings.directorName}`);

  const helplineEl = document.getElementById("hero-helpline-link");
  if (helplineEl && settings.phone) {
    const cleanTel = String(settings.phone).replace(/\D/g, "");
    helplineEl.textContent = settings.phone;
    helplineEl.href = `tel:+91${cleanTel}`;
  }

  const waBtn = document.getElementById("hero-whatsapp-btn");
  if (waBtn) {
    waBtn.href = buildWhatsAppUrl(
      settings.whatsappNumber || settings.phone,
      settings.whatsappDefaultMessage
    );
  }

  // Hydrate Custom Uploaded Icons & Custom Button Labels from Super Admin Settings
  const icons = settings.customIcons || {};
  const labels = settings.buttonLabels || {};

  const setBtnContent = (id, label, iconUrl, fallbackText) => {
    const el = document.getElementById(id);
    if (!el) return;
    const text = label || fallbackText;
    const iconHtml = iconUrl ? renderIconOrCustom(iconUrl, "", text, 17) : "";
    el.innerHTML = iconHtml ? `${iconHtml}<span>${escapeHtml(text)}</span>` : escapeHtml(text);
  };

  setBtnContent("hero-apply-btn", labels.heroApply, icons.applyBtnIconUrl, "Apply for Admission");
  setBtnContent("hero-courses-btn", labels.heroCourses, icons.coursesBtnIconUrl, "Explore Courses");
  setBtnContent("hero-founder-btn", labels.heroFounder, "", "Meet Founder");
  setBtnContent("portal-btn-status", labels.statusCheck, "", "Check Application Status");
  setBtnContent("portal-btn-verify", labels.verifyCert, "", "Verify Certificate");
  setBtnContent("portal-btn-student", labels.studentLogin, "", "Student Login");

  const admSubmitBtn = document.getElementById("admission-submit-btn");
  if (admSubmitBtn && !admSubmitBtn.disabled) {
    admSubmitBtn.textContent = labels.admissionSubmit || "Submit Admission Application";
  }
  const cntSubmitBtn = document.getElementById("contact-submit-btn");
  if (cntSubmitBtn && !cntSubmitBtn.disabled) {
    cntSubmitBtn.textContent = labels.contactSubmit || "Send Message";
  }

  const swapIcon = (id, customUrl, size = 22) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.dataset.defaultSvg) el.dataset.defaultSvg = el.innerHTML;
    el.innerHTML = renderIconOrCustom(customUrl, el.dataset.defaultSvg, "", size);
  };

  swapIcon("hl-icon-iso", icons.isoIconUrl, 22);
  swapIcon("hl-icon-niti", icons.nitiIconUrl, 22);
  swapIcon("hl-icon-lab", icons.labIconUrl, 22);
  swapIcon("hl-icon-guidance", icons.guidanceIconUrl, 22);
  swapIcon("portal-icon-status", icons.statusPortalIconUrl, 22);
  swapIcon("portal-icon-verify", icons.verifyPortalIconUrl, 22);
  swapIcon("portal-icon-student", icons.studentPortalIconUrl, 22);
  swapIcon("back-to-top-btn", icons.backToTopIconUrl, 20);

  // Respect global online admissions toggle
  const admForm = document.getElementById("admission-form");
  const admAlert = document.getElementById("admission-alert");
  if (admForm && admAlert) {
    if (settings.admissionsEnabled === false) {
      admForm.classList.add("hidden");
      showAlert(
        admAlert,
        "warning",
        "Online admissions are currently paused by the institute. Please contact the office on <strong>" +
          escapeHtml(settings.phone || INSTITUTE_DEFAULTS.phone) +
          "</strong>."
      );
    } else if (admForm.classList.contains("hidden")) {
      admForm.classList.remove("hidden");
      clearAlert(admAlert);
    }
  }

  // Hero Right Square Showcase (GIF auto-plays continuously or Institute Photo)
  const squareBox = document.getElementById("hero-square-box");
  if (squareBox) {
    const mediaUrl = settings.heroShowcaseUrl ? settings.heroShowcaseUrl.trim() : "";
    if (mediaUrl && /\.(mp4|webm|mov|ogg)(\?|#|$)/i.test(mediaUrl)) {
      squareBox.innerHTML = `<video src="${sanitizeUrl(mediaUrl)}" autoplay muted loop playsinline class="hero-square-media"></video>`;
    } else if (mediaUrl) {
      const displayUrl = optimizeCloudinaryUrl(mediaUrl, { width: 900 });
      squareBox.innerHTML = `<img src="${sanitizeUrl(displayUrl)}" alt="${escapeHtml(
        settings.instituteName || INSTITUTE_DEFAULTS.instituteName
      )} Showcase" class="hero-square-media" />`;
    } else {
      const fallbackLogo = settings.logoUrl ? optimizeCloudinaryUrl(settings.logoUrl, { width: 640 }) : "assets/favicon.svg";
      squareBox.innerHTML = `<img src="${sanitizeUrl(fallbackLogo, "assets/favicon.svg")}" alt="${escapeHtml(
        settings.instituteName || INSTITUTE_DEFAULTS.instituteName
      )}" class="hero-square-media is-fallback" />`;
    }
  }

  // Respect Super Admin Section Visibility On/Off toggles
  const vis = settings.visibleSections || {};
  const heroApplyBtn = document.getElementById("hero-apply-btn");
  if (heroApplyBtn) {
    heroApplyBtn.classList.toggle("hidden", vis.admissions === false);
  }
  const sectionMap = {
    highlights: "highlights-section",
    announcements: "announcements",
    about: "about",
    courses: "courses",
    programming: "programming",
    facilities: "facilities",
    gallery: "gallery",
    portals: "portals-section",
    contact: "contact"
  };
  Object.entries(sectionMap).forEach(([key, domId]) => {
    const sec = document.getElementById(domId);
    if (sec) {
      sec.classList.toggle("hidden", vis[key] === false);
    }
  });
}

async function loadBanners() {
  const heroEl = document.getElementById("home");
  const slidesEl = document.getElementById("hero-slides");
  const dotsEl = document.getElementById("hero-dots");
  const captionEl = document.getElementById("hero-banner-status");
  if (!slidesEl || !dotsEl) return;

  const controlsEl = document.getElementById("hero-carousel-controls");

  const renderBanners = (banners) => {
    const validBanners = (banners || []).filter((b) => b.imageUrl);
    if (!validBanners.length) {
      heroEl?.classList.remove("hero--has-banner");
      slidesEl.innerHTML = "";
      dotsEl.innerHTML = "";
      controlsEl?.classList.add("hidden");
      if (bannerIntervalId) {
        clearInterval(bannerIntervalId);
        bannerIntervalId = null;
      }
      if (captionEl) captionEl.innerHTML = "";
      return;
    }

    heroEl?.classList.add("hero--has-banner");
    if (validBanners.length > 1) {
      controlsEl?.classList.remove("hidden");
    } else {
      controlsEl?.classList.add("hidden");
    }

    slidesEl.innerHTML = validBanners
      .map((b, idx) => {
        const imgUrl = optimizeCloudinaryUrl(b.imageUrl, { width: 1600 });
        const brightness = Math.min(100, Math.max(10, Number(b.brightness ?? 45)));
        return `
          <div class="hero-slide ${idx === 0 ? "active" : ""}" data-index="${idx}">
            <img
              src="${sanitizeUrl(imgUrl)}"
              alt="${escapeHtml(appSettings.instituteName)} Campus Banner"
              style="filter: brightness(${(brightness / 100).toFixed(2)});"
              ${idx === 0 ? "" : 'loading="lazy"'}
            />
          </div>
        `;
      })
      .join("");

    dotsEl.innerHTML = validBanners
      .map(
        (_, idx) => `
        <button
          type="button"
          class="hero-dot ${idx === 0 ? "active" : ""}"
          aria-label="Show banner ${idx + 1}"
          data-slide-to="${idx}"
        ></button>
      `
      )
      .join("");

    if (captionEl) {
      captionEl.innerHTML =
        validBanners.length > 1
          ? `<div class="hero-slider-nav">
               <button type="button" id="hero-prev-slide" class="hero-slider-btn" aria-label="Previous banner">&lsaquo;</button>
               <button type="button" id="hero-next-slide" class="hero-slider-btn" aria-label="Next banner">&rsaquo;</button>
             </div>`
          : "";
    }

    let current = 0;
    const showSlide = (nextIndex) => {
      current = (nextIndex + validBanners.length) % validBanners.length;
      slidesEl.querySelectorAll(".hero-slide").forEach((s, i) => {
        s.classList.toggle("active", i === current);
      });
      dotsEl.querySelectorAll(".hero-dot").forEach((d, i) => {
        d.classList.toggle("active", i === current);
      });
    };

    showSlide(0);

    dotsEl.querySelectorAll(".hero-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        showSlide(Number(dot.dataset.slideTo));
      });
    });

    document.getElementById("hero-prev-slide")?.addEventListener("click", () => showSlide(current - 1));
    document.getElementById("hero-next-slide")?.addEventListener("click", () => showSlide(current + 1));

    if (bannerIntervalId) clearInterval(bannerIntervalId);
    if (validBanners.length > 1) {
      bannerIntervalId = setInterval(() => showSlide(current + 1), 5500);
    }
  };

  const cached = getCachedPublishedCollection("banners");
  if (Array.isArray(cached) && cached.length) {
    renderBanners(cached);
  }

  try {
    const banners = await fetchPublishedCollection("banners", { maxItems: 10 });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(banners)) {
      renderBanners(banners);
    }
  } catch (err) {
    console.warn("Failed to load banners:", err);
  }
}

/* ==========================================================================
   Announcements
   ========================================================================== */
async function loadAnnouncements() {
  const container = document.getElementById("announcements-container");
  if (!container) return;

  const renderAnnouncements = (items) => {
    if (!items.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>No Announcements Right Now</h3>
          <p>Check back soon for admission notices, exam schedules, and institute updates.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="announcements-grid">
        ${items
          .map((item) => {
            const isHigh = String(item.priority || "").toLowerCase() === "high" || item.priority === 1;
            const imgHtml = item.imageUrl
              ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(item.imageUrl, { width: 700 }))}" alt="${escapeHtml(
                  item.title
                )}" class="announcement-img" loading="lazy" />`
              : "";
            return `
              <article class="card announcement-card ${isHigh ? "priority-high" : ""}" data-ann-id="${escapeHtml(
              item.id
            )}" tabindex="0" role="button" aria-label="Read announcement: ${escapeHtml(item.title || "Announcement")}">
                <div class="announcement-meta">
                  <span class="badge ${isHigh ? "badge-red" : "badge-gold"}">${escapeHtml(
              item.category || "Notice"
            )}</span>
                  <span class="announcement-date">${formatDate(item.date || item.createdAt)}</span>
                </div>
                ${imgHtml}
                <h3>${escapeHtml(item.title || "Announcement")}</h3>
                <p>${escapeHtml(item.description || "")}</p>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll(".announcement-card").forEach((card) => {
      const openNotice = () => {
        const notice = items.find((n) => n.id === card.dataset.annId);
        if (!notice) return;
        const imgHtml = notice.imageUrl
          ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(notice.imageUrl, { width: 960 }))}" alt="${escapeHtml(
              notice.title
            )}" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px;margin-bottom:1rem;" />`
          : "";
        openModal(
          notice.title || "Announcement",
          `
            ${imgHtml}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.85rem;">
              <span class="badge badge-gold">${escapeHtml(notice.category || "Notice")}</span>
              <span style="font-size:0.85rem;color:var(--color-text-muted);font-weight:600;">${formatDate(
                notice.date || notice.createdAt
              )}</span>
            </div>
            <p style="white-space:pre-line;margin-bottom:0;">${escapeHtml(notice.description || "")}</p>
          `
        );
      };
      card.addEventListener("click", openNotice);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openNotice();
        }
      });
    });
  };

  const cached = getCachedPublishedCollection("announcements");
  if (Array.isArray(cached)) {
    renderAnnouncements(cached);
  }

  try {
    const items = await fetchPublishedCollection("announcements", {
      maxItems: 12,
      sortBy: "date",
      sortDir: "desc"
    });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(items)) {
      renderAnnouncements(items);
    }
  } catch (err) {
    if (!cached) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
    }
  }
}

/* ==========================================================================
   About Us & Director Profile
   ========================================================================== */
function renderAboutSection(settings) {
  const mount = document.getElementById("about-content-mount");
  if (!mount) return;

  const directorName = escapeHtml(settings.directorName || INSTITUTE_DEFAULTS.directorName);
  const directorQual = escapeHtml(settings.directorQualification || INSTITUTE_DEFAULTS.directorQualification);
  const directorProf = escapeHtml(settings.directorProfession || INSTITUTE_DEFAULTS.directorProfession);

  const introText =
    settings.aboutIntro ||
    `${settings.instituteName} is committed to practical computer education, technical skill development, and career-oriented learning for students and job seekers in Tajpur, Samastipur and surrounding regions.`;

  const historyBlock = settings.history
    ? `
      <div class="mv-box" style="border-top-color:var(--color-primary-red);">
        <h3>Institute History</h3>
        <p style="margin-bottom:0;">${escapeHtml(settings.history)}</p>
      </div>
    `
    : "";

  const missionText =
    settings.mission ||
    "To deliver accessible, hands-on computer education that equips learners with practical digital confidence and career readiness.";

  const visionText =
    settings.vision ||
    "To empower students with modern technical knowledge and strong skills that open doors to employment and self-reliance.";

  const approachItems = Array.isArray(settings.educationalApproach) && settings.educationalApproach.length
    ? settings.educationalApproach
    : [
        "Practical Computer Education",
        "Structured Skill Development",
        "Career-Oriented Learning",
        "Personal Student Guidance"
      ];

  const photoHtml = settings.directorPhotoUrl
    ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(settings.directorPhotoUrl, { width: 420 }))}" alt="${directorName}" class="director-photo" loading="lazy" />`
    : `<div class="director-placeholder" aria-hidden="true">${directorName
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}</div>`;

  const directorMsg = escapeHtml(
    settings.directorMessage || INSTITUTE_DEFAULTS.directorMessage
  );
  const expertiseList = Array.isArray(settings.directorExpertise) && settings.directorExpertise.length
    ? settings.directorExpertise
    : INSTITUTE_DEFAULTS.directorExpertise;
  const dirPhone = escapeHtml(settings.directorPhone || settings.phone || INSTITUTE_DEFAULTS.phone);
  const dirTel = dirPhone.replace(/\D/g, "");
  const dirWaHref = buildWhatsAppUrl(
    settings.whatsappNumber || dirPhone,
    `Hello ${settings.directorName || "Sir"}, I would like guidance regarding courses at ${settings.instituteName || "ASHA Computer Education Center"}.`
  );
  const roleLabel = escapeHtml(settings.founderRoleLabel || "Founder & Chairman");
  const customFields =
    Array.isArray(settings.directorCustomFields) && settings.directorCustomFields.length
      ? settings.directorCustomFields
      : [
          { label: "Qualification", value: settings.directorQualification || INSTITUTE_DEFAULTS.directorQualification },
          { label: "Profession", value: settings.directorProfession || INSTITUTE_DEFAULTS.directorProfession },
          ...(settings.directorExperience ? [{ label: "Experience", value: settings.directorExperience }] : []),
          { label: "Accreditation", value: settings.certification || INSTITUTE_DEFAULTS.certification }
        ];

  const credsHtml = customFields
    .filter((f) => f && f.label && f.value)
    .map((f, idx) => {
      const lbl = String(f.label || "").toLowerCase();
      const defaultSvg =
        lbl.includes("qual") || lbl.includes("edu") || idx === 0 && !lbl.includes("exp") && !lbl.includes("prof")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`
          : lbl.includes("prof") || lbl.includes("work") || lbl.includes("role")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`
          : lbl.includes("exp") || lbl.includes("year")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
          : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
      return `
      <div class="director-cred-item">
        <span class="director-cred-icon" aria-hidden="true">
          ${renderIconOrCustom(f.iconUrl, defaultSvg, f.label, 30)}
        </span>
        <div>
          <span>${escapeHtml(f.label)}</span>
          <strong>${escapeHtml(f.value)}</strong>
        </div>
      </div>
    `;
    })
    .join("");

  mount.innerHTML = `
    <div class="about-grid">
      <div class="about-blocks">
        <div>
          <h3 style="font-size:1.35rem;color:var(--color-dark-red);margin-bottom:0.5rem;">
            ${escapeHtml(settings.aboutHeading || "Practical Digital Education in Tajpur, Samastipur")}
          </h3>
          <p style="color:var(--color-text);">${escapeHtml(introText)}</p>
        </div>

        ${historyBlock}

        <div class="about-mv-grid">
          <div class="mv-box">
            <h3>Our Mission</h3>
            <p style="margin-bottom:0;font-size:0.94rem;">${escapeHtml(missionText)}</p>
          </div>
          <div class="mv-box">
            <h3>Our Vision</h3>
            <p style="margin-bottom:0;font-size:0.94rem;">${escapeHtml(visionText)}</p>
          </div>
        </div>

        <div>
          <h3 style="font-size:1.12rem;color:var(--color-dark-red);margin-bottom:0.25rem;">Our Educational Approach</h3>
          <div class="approach-list">
            ${approachItems
              .map(
                (item) => `
              <div class="approach-item">
                <span class="approach-dot" aria-hidden="true"></span>
                <span>${escapeHtml(item)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>

      <aside class="director-card director-card--horizontal" aria-label="Founder & Chairman Portfolio">
        <div class="director-h-grid">
          <div class="director-h-profile">
            <div class="director-photo-wrap">
              ${photoHtml}
            </div>

            <div class="director-subtitle-role">${roleLabel}</div>
            <h3 class="director-name">${directorName}</h3>
            <span class="director-prof-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
              ${directorProf}
            </span>

            <div class="director-actions">
              <a href="tel:+91${dirTel}" class="btn btn-sm btn-outline-red">Call: ${dirPhone}</a>
              <a href="${dirWaHref}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-whatsapp">WhatsApp</a>
            </div>
            <a href="director.html" class="btn btn-sm btn-primary" style="width:100%;margin-top:0.55rem;">
              View Full Founder &amp; Chairman Page &rarr;
            </a>
          </div>

          <div class="director-h-details">
            <div>
              <span class="section-eyebrow" style="margin-bottom:0.55rem;">Leadership &amp; Mentorship</span>
              <blockquote class="director-quote">
                "${directorMsg}"
              </blockquote>
            </div>

            <div class="director-creds-grid">
              ${credsHtml}
            </div>

            <div>
              <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--color-text-muted);margin-bottom:0.4rem;">
                Core Areas of Expertise
              </div>
              <div class="director-skills" aria-label="Director Focus Areas">
                ${expertiseList
                  .map((skill) => `<span class="director-skill-chip">${escapeHtml(skill)}</span>`)
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  `;
}

/* ==========================================================================
   Courses & Course Details Modal
   ========================================================================== */
async function loadCourses() {
  const container = document.getElementById("courses-container");
  const filterBar = document.getElementById("courses-filter-bar");
  const selectEl = document.getElementById("admission-course");
  if (!container) return;

  const preselectedCourse = new URLSearchParams(window.location.search).get("course") || "";

  const applyCourses = (courses) => {
    allCourses = courses || [];

    if (selectEl) {
      const currentSelected = selectEl.value || preselectedCourse;
      const openCourses = allCourses.filter((c) => c.admissionOpen !== false);
      if (openCourses.length) {
        selectEl.innerHTML = [
          `<option value="">-- Select a Course --</option>`,
          ...openCourses.map(
            (c) =>
              `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.fullName || c.name)}">${escapeHtml(
                c.name
              )}${c.fullName && c.fullName !== c.name ? ` — ${escapeHtml(c.fullName)}` : ""}</option>`
          )
        ].join("");
        if (currentSelected && openCourses.some((c) => c.id === currentSelected)) {
          selectEl.value = currentSelected;
        }
      } else {
        selectEl.innerHTML = `<option value="">No courses open for online admission currently</option>`;
      }
    }

    if (!allCourses.length) {
      if (filterBar) filterBar.innerHTML = "";
      container.innerHTML = `
        <div class="empty-state">
          <h3>Courses Coming Soon</h3>
          <p>Published courses from the institute will appear here. Contact the institute for details.</p>
        </div>
      `;
      return;
    }

    const seenUpper = new Set(["ALL"]);
    const categories = ["All"];
    allCourses.forEach((c) => {
      const label = String(c.name || c.category || "").trim();
      if (label && !seenUpper.has(label.toUpperCase())) {
        seenUpper.add(label.toUpperCase());
        categories.push(label);
      }
    });

    if (!categories.some((cat) => cat.toUpperCase() === activeCourseCategory.toUpperCase())) {
      activeCourseCategory = "All";
    }

    if (filterBar) {
      filterBar.innerHTML = categories
        .map(
          (cat) => `
          <button type="button" class="filter-btn ${
            cat.toUpperCase() === activeCourseCategory.toUpperCase() ? "active" : ""
          }" data-category="${escapeHtml(cat)}">
            ${escapeHtml(cat)}
          </button>
        `
        )
        .join("");

      filterBar.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCourseCategory = btn.dataset.category;
          filterBar.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          renderCoursesGrid(activeCourseCategory);
        });
      });
    }

    renderCoursesGrid(activeCourseCategory);
  };

  const cached = getCachedPublishedCollection("courses");
  if (Array.isArray(cached)) {
    applyCourses(cached);
  }

  try {
    const fresh = await fetchPublishedCollection("courses", { maxItems: 60 });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(fresh)) {
      applyCourses(fresh);
    }
  } catch (err) {
    if (!cached) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
    }
  }
}

function fieldOrContact(val) {
  if (val === null || val === undefined) return "Contact the institute for details.";
  const str = String(val).trim();
  return str ? escapeHtml(str) : "Contact the institute for details.";
}

function renderCoursesGrid(category) {
  const container = document.getElementById("courses-container");
  if (!container) return;

  const list =
    category === "All"
      ? allCourses
      : allCourses.filter((c) => {
          const target = category.trim().toUpperCase();
          return (
            String(c.name || "").trim().toUpperCase() === target ||
            String(c.category || "").trim().toUpperCase() === target
          );
        });

  if (!list.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Courses in "${escapeHtml(category)}"</h3>
        <p>Please select another category or contact the institute for details.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="courses-grid">
      ${list
        .map((c) => {
          const isOpen = c.admissionOpen !== false;
          const statusLabel = c.admissionStatus || (isOpen ? "Admissions Open" : "Admissions Closed");
          const imgHtml = c.imageUrl
            ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(c.imageUrl, { width: 720 }))}" alt="${escapeHtml(
                c.name
              )}" class="course-thumb" loading="lazy" />`
            : `<div class="course-thumb-fallback">${escapeHtml(c.name || "Course")}</div>`;

          return `
            <article class="card course-card">
              <div class="course-thumb-wrap">
                ${imgHtml}
              </div>
              <div class="course-body">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;margin-bottom:0.45rem;">
                  <h3 class="course-title" style="margin-bottom:0;">${escapeHtml(c.name || "Untitled Course")}</h3>
                  <span class="badge ${isOpen ? "badge-success" : "badge-warning"}">${escapeHtml(statusLabel)}</span>
                </div>
                <p class="course-short">${escapeHtml(
                  c.shortDescription || c.fullName || "Contact the institute for details."
                )}</p>

                <div class="course-meta-list">
                  <div class="course-meta-row">
                    <span>Duration</span>
                    <strong>${fieldOrContact(c.duration)}</strong>
                  </div>
                  <div class="course-meta-row">
                    <span>Fee</span>
                    <strong>${fieldOrContact(c.fee)}</strong>
                  </div>
                  <div class="course-meta-row">
                    <span>Eligibility</span>
                    <strong>${fieldOrContact(c.eligibility)}</strong>
                  </div>
                </div>

                <div class="course-syllabus-summary">
                  <strong>Syllabus Summary:</strong> ${fieldOrContact(c.syllabusSummary)}
                </div>

                <div class="course-card-actions">
                  <button type="button" class="btn btn-sm btn-outline-red course-details-btn" data-course-id="${escapeHtml(
                    c.id
                  )}">
                    Details
                  </button>
                  <button type="button" class="btn btn-sm btn-primary course-apply-btn" data-course-id="${escapeHtml(
                    c.id
                  )}" ${isOpen ? "" : "disabled"}>
                    ${isOpen ? "Apply Now" : "Closed"}
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;

  container.querySelectorAll(".course-details-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const course = allCourses.find((item) => item.id === btn.dataset.courseId);
      if (course) openCourseDetailsModal(course);
    });
  });

  container.querySelectorAll(".course-apply-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectCourseAndScrollToAdmission(btn.dataset.courseId);
    });
  });
}

function openCourseDetailsModal(course) {
  const isOpen = course.admissionOpen !== false;
  const statusLabel = course.admissionStatus || (isOpen ? "Admissions Open" : "Admissions Closed");

  let syllabusHtml = `<p>${fieldOrContact(course.syllabusSummary)}</p>`;
  if (Array.isArray(course.syllabus) && course.syllabus.length) {
    syllabusHtml = `<ul style="display:grid;gap:0.45rem;padding-left:1.2rem;list-style:disc;">
      ${course.syllabus
        .map((item) => {
          if (typeof item === "string") return `<li>${escapeHtml(item)}</li>`;
          const mod = escapeHtml(item.module || item.title || "Module");
          const topics = Array.isArray(item.topics) ? item.topics.join(", ") : item.topics || "";
          return `<li><strong>${mod}:</strong> ${escapeHtml(topics)}</li>`;
        })
        .join("")}
    </ul>`;
  } else if (typeof course.syllabus === "string" && course.syllabus.trim()) {
    syllabusHtml = `<p style="white-space:pre-line;">${escapeHtml(course.syllabus)}</p>`;
  }

  const waHref = buildWhatsAppUrl(
    appSettings.whatsappNumber || appSettings.phone,
    `Hello, I would like to enquire about the ${course.name || "course"} at ASHA Computer Education Center.`
  );

  const imgHtml = course.imageUrl
    ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(course.imageUrl, { width: 960 }))}" alt="${escapeHtml(
        course.name
      )}" style="width:100%;max-height:250px;object-fit:cover;border-radius:10px;margin-bottom:1rem;" />`
    : "";

  openModal(
    course.fullName || course.name || "Course Details",
    `
      ${imgHtml}
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.9rem;">
        <span class="badge badge-gold">${escapeHtml(course.category || "Course")}</span>
        <span class="badge ${isOpen ? "badge-success" : "badge-warning"}">${escapeHtml(statusLabel)}</span>
      </div>

      <p>${escapeHtml(course.fullDescription || course.shortDescription || "Contact the institute for details.")}</p>

      <div class="course-meta-list" style="margin-bottom:1.15rem;">
        <div class="course-meta-row"><span>Duration</span><strong>${fieldOrContact(course.duration)}</strong></div>
        <div class="course-meta-row"><span>Fee</span><strong>${fieldOrContact(course.fee)}</strong></div>
        <div class="course-meta-row"><span>Eligibility</span><strong>${fieldOrContact(course.eligibility)}</strong></div>
        ${
          course.certificateDetails
            ? `<div class="course-meta-row"><span>Certificate</span><strong>${escapeHtml(
                course.certificateDetails
              )}</strong></div>`
            : ""
        }
        <div class="course-meta-row"><span>Contact</span><strong>${escapeHtml(appSettings.phone)}</strong></div>
      </div>

      <h4 style="color:var(--color-primary-red);margin-bottom:0.5rem;">Course Syllabus</h4>
      <div style="margin-bottom:1.25rem;font-size:0.94rem;">${syllabusHtml}</div>

      <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
        ${
          isOpen
            ? `<button type="button" id="modal-apply-btn" class="btn btn-primary">Apply Now</button>`
            : ""
        }
        <a href="course.html?id=${encodeURIComponent(course.id)}" class="btn btn-outline-red">Open Full Page</a>
        <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Enquiry</a>
      </div>
    `
  );

  document.getElementById("modal-apply-btn")?.addEventListener("click", () => {
    document.querySelector(".modal-close")?.click();
    selectCourseAndScrollToAdmission(course.id);
  });
}

function selectCourseAndScrollToAdmission(courseId) {
  window.location.href = courseId
    ? `admission.html?course=${encodeURIComponent(courseId)}`
    : "admission.html";
}

/* ==========================================================================
   Programming Languages Section
   ========================================================================== */
async function loadProgrammingLanguages() {
  const container = document.getElementById("programming-container");
  if (!container) return;

  const renderProgramming = (languages) => {
    if (!languages.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Programming Modules</h3>
          <p>Contact ASHA Computer Education Center for upcoming C, C++, Python, Java, JavaScript, and PHP batch schedules.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="prog-grid">
        ${languages
          .map((lang) => {
            const iconHtml = lang.imageUrl
              ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(lang.imageUrl, { width: 160 }))}" alt="${escapeHtml(
                  lang.name
                )}" class="prog-icon" loading="lazy" />`
              : `<div class="prog-icon-fallback">${escapeHtml((lang.name || "CODE").slice(0, 4).toUpperCase())}</div>`;

            return `
              <article class="card prog-card">
                <div class="prog-header">
                  ${iconHtml}
                  <div>
                    <h3>${escapeHtml(lang.name || "Language")}</h3>
                    <div class="prog-intro">${escapeHtml(lang.introduction || "Programming Fundamentals")}</div>
                  </div>
                </div>
                <p class="prog-desc">${escapeHtml(lang.description || "Contact the institute for details.")}</p>
                <button type="button" class="btn btn-sm btn-outline-red prog-explore-btn" data-lang-id="${escapeHtml(
                  lang.id
                )}">
                  Explore ${escapeHtml(lang.name || "")}
                </button>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll(".prog-explore-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lang = languages.find((l) => l.id === btn.dataset.langId);
        if (!lang) return;
        const topicsHtml =
          Array.isArray(lang.topics) && lang.topics.length
            ? `<h4 style="color:var(--color-primary-red);margin-top:1rem;">Key Topics Covered</h4>
               <ul style="padding-left:1.2rem;list-style:disc;display:grid;gap:0.35rem;margin-bottom:1.1rem;">
                 ${lang.topics.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
               </ul>`
            : "";

        openModal(
          `${lang.name || "Programming"} Training`,
          `
            <p style="font-weight:700;color:var(--color-primary-red);">${escapeHtml(lang.introduction || "")}</p>
            <p>${escapeHtml(lang.description || "Contact the institute for details.")}</p>
            ${topicsHtml}
            <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
              <button type="button" id="prog-modal-apply-btn" class="btn btn-primary">Apply for Admission</button>
              <a href="${buildWhatsAppUrl(
                appSettings.whatsappNumber || appSettings.phone,
                `Hello, I want to know more about ${lang.name} training at ASHA Computer Education Center.`
              )}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">Enquire on WhatsApp</a>
            </div>
          `
        );
        document.getElementById("prog-modal-apply-btn")?.addEventListener("click", () => {
          document.querySelector(".modal-close")?.click();
          window.location.href = "admission.html";
        });
      });
    });
  };

  const cached = getCachedPublishedCollection("programmingLanguages");
  if (Array.isArray(cached)) {
    renderProgramming(cached);
  }

  try {
    const languages = await fetchPublishedCollection("programmingLanguages", { maxItems: 30 });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(languages)) {
      renderProgramming(languages);
    }
  } catch (err) {
    if (!cached) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
    }
  }
}

/* ==========================================================================
   Facilities Section
   ========================================================================== */
async function loadFacilities() {
  const container = document.getElementById("facilities-container");
  if (!container) return;

  const renderFacilities = (facilities) => {
    if (!facilities.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Campus Facilities</h3>
          <p>Visit our center on Shankar Talkies Road, Tajpur to explore our computer lab and practical training facilities.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="facilities-grid">
        ${facilities
          .map((fac) => {
            const imgHtml = fac.imageUrl
              ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(fac.imageUrl, { width: 700 }))}" alt="${escapeHtml(
                  fac.title || fac.name
                )}" class="facility-img" loading="lazy" />`
              : "";
            return `
              <article class="card facility-card">
                ${imgHtml}
                <div class="facility-body">
                  <h3>${escapeHtml(fac.title || fac.name || "Facility")}</h3>
                  <p>${escapeHtml(fac.description || "")}</p>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  };

  const cached = getCachedPublishedCollection("facilities");
  if (Array.isArray(cached)) {
    renderFacilities(cached);
  }

  try {
    const facilities = await fetchPublishedCollection("facilities", { maxItems: 30 });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(facilities)) {
      renderFacilities(facilities);
    }
  } catch (err) {
    if (!cached) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
    }
  }
}

/* ==========================================================================
   Gallery (Photos First + Videos Below, Dynamic Categories, Zero Card Text) & Lightbox
   ========================================================================== */
function getGalleryCategories() {
  const configured =
    Array.isArray(appSettings.galleryCategories) && appSettings.galleryCategories.length
      ? appSettings.galleryCategories
      : DEFAULT_GALLERY_CATEGORIES;

  const seen = new Set(["all"]);
  const result = ["All"];

  const pushCat = (raw) => {
    const clean = String(raw || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  };

  configured.forEach(pushCat);
  allGallery.forEach((item) => pushCat(item.category));
  return result;
}

function renderGalleryFilterBar() {
  const filterBar = document.getElementById("gallery-filter-bar");
  if (!filterBar) return;
  const cats = getGalleryCategories();
  if (!cats.some((c) => c.toLowerCase() === activeGalleryCategory.toLowerCase())) {
    activeGalleryCategory = "All";
  }

  filterBar.innerHTML = cats
    .map(
      (cat) => `
        <button type="button" class="filter-btn ${cat.toLowerCase() === activeGalleryCategory.toLowerCase() ? "active" : ""}" data-gcat="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>
      `
    )
    .join("");

  filterBar.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeGalleryCategory = btn.dataset.gcat;
      filterBar.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderGalleryGrid(activeGalleryCategory);
    });
  });
}

function toYouTubeEmbedUrl(url) {
  const raw = String(url || "").trim();
  const match = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?rel=0` : "";
}

async function loadGallery() {
  const container = document.getElementById("gallery-container");
  const filterBar = document.getElementById("gallery-filter-bar");
  if (!container) return;

  const applyGallery = (items) => {
    allGallery = items || [];
    if (!allGallery.length) {
      if (filterBar) filterBar.innerHTML = "";
      container.innerHTML = `
        <div class="empty-state">
          <h3>Campus Photo &amp; Video Gallery</h3>
          <p>Latest classroom, computer lab, and student activity media will appear here soon.</p>
        </div>
      `;
      return;
    }

    renderGalleryFilterBar();
    renderGalleryGrid(activeGalleryCategory);
  };

  const cached = getCachedPublishedCollection("gallery");
  if (Array.isArray(cached)) {
    applyGallery(cached);
  }

  try {
    const fresh = await fetchPublishedCollection("gallery", { maxItems: 120 });
    if (!cached || JSON.stringify(cached) !== JSON.stringify(fresh)) {
      applyGallery(fresh);
    }
  } catch (err) {
    if (!cached) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
    }
  }
}

function renderGalleryGrid(category) {
  const container = document.getElementById("gallery-container");
  if (!container) return;

  const isAll = String(category || "All").toLowerCase() === "all";
  const matched = (isAll
    ? [...allGallery]
    : allGallery.filter((item) => {
        const itemCat = String(item.category || "Other").trim().toLowerCase();
        const target = String(category || "").trim().toLowerCase();
        if (target === "students") {
          return itemCat === "students" || itemCat === "student activities";
        }
        return itemCat === target;
      })
  ).sort((a, b) => {
    const ao = isAll
      ? Number(a.order ?? 9999)
      : Number(a.categoryOrder ?? a.order ?? 9999);
    const bo = isAll
      ? Number(b.order ?? 9999)
      : Number(b.categoryOrder ?? b.order ?? 9999);
    return ao - bo;
  });

  const photoItems = matched.filter((item) => (item.mediaType || "photo") !== "video" && item.imageUrl);
  const videoItems = matched.filter((item) => item.mediaType === "video" && (item.videoUrl || item.imageUrl));
  filteredGallery = photoItems;

  if (!photoItems.length && !videoItems.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Media in "${escapeHtml(category)}"</h3>
        <p>Select another category button above to explore institute photos &amp; videos.</p>
      </div>
    `;
    return;
  }

  const photosHtml = photoItems.length
    ? `
      <div class="gallery-subsection">
        <div class="gallery-subsection-head">
          <h3>Photos</h3>
          <span class="gallery-count-pill">${photoItems.length} Photo${photoItems.length > 1 ? "s" : ""}</span>
        </div>
        <div class="gallery-grid">
          ${photoItems
            .map((item, idx) => {
              const thumb = optimizeCloudinaryUrl(item.imageUrl, { width: 720 });
              const altCat = item.category || "Institute Photo";
              return `
                <button type="button" class="gallery-item" data-gallery-idx="${idx}" aria-label="View ${escapeHtml(altCat)} photo">
                  <img src="${sanitizeUrl(thumb)}" alt="${escapeHtml(altCat)}" loading="lazy" />
                  <span class="gallery-zoom-hint" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
                  </span>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  const videosHtml = videoItems.length
    ? `
      <div class="gallery-subsection">
        <div class="gallery-subsection-head">
          <h3>Videos</h3>
          <span class="gallery-count-pill">${videoItems.length} Video${videoItems.length > 1 ? "s" : ""}</span>
        </div>
        <div class="gallery-video-grid">
          ${videoItems
            .map((item) => {
              const mediaUrl = item.videoUrl || item.imageUrl || "";
              const ytEmbed = toYouTubeEmbedUrl(mediaUrl);
              if (ytEmbed) {
                return `
                  <div class="gallery-video-card">
                    <iframe
                      src="${sanitizeUrl(ytEmbed)}"
                      title="Institute Video"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowfullscreen
                    ></iframe>
                  </div>
                `;
              }
              const posterAttr = item.imageUrl && item.videoUrl ? `poster="${sanitizeUrl(optimizeCloudinaryUrl(item.imageUrl, { width: 720 }))}"` : "";
              return `
                <div class="gallery-video-card">
                  <video src="${sanitizeUrl(mediaUrl)}" ${posterAttr} controls preload="metadata" playsinline></video>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  container.innerHTML = `${photosHtml}${videosHtml}`;

  container.querySelectorAll(".gallery-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      openLightbox(Number(btn.dataset.galleryIdx));
    });
  });
}

function setupLightboxEvents() {
  const backdrop = document.getElementById("gallery-lightbox");
  if (!backdrop) return;

  const imgEl = document.getElementById("lightbox-img");
  document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
  document.getElementById("lightbox-prev")?.addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lightbox-next")?.addEventListener("click", () => stepLightbox(1));
  document.getElementById("lightbox-zoom")?.addEventListener("click", () => {
    imgEl?.classList.toggle("zoomed");
  });
  imgEl?.addEventListener("click", () => imgEl.classList.toggle("zoomed"));

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (!backdrop.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });
}

function openLightbox(idx) {
  if (!filteredGallery.length) return;
  lightboxIndex = idx;
  updateLightboxImage();
  document.getElementById("gallery-lightbox")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  document.getElementById("gallery-lightbox")?.classList.remove("open");
  document.getElementById("lightbox-img")?.classList.remove("zoomed");
  document.body.style.overflow = "";
}

function stepLightbox(delta) {
  if (!filteredGallery.length) return;
  lightboxIndex = (lightboxIndex + delta + filteredGallery.length) % filteredGallery.length;
  updateLightboxImage();
}

function updateLightboxImage() {
  const item = filteredGallery[lightboxIndex];
  if (!item) return;
  const imgEl = document.getElementById("lightbox-img");
  const capEl = document.getElementById("lightbox-caption");
  if (imgEl) {
    imgEl.classList.remove("zoomed");
    imgEl.src = sanitizeUrl(optimizeCloudinaryUrl(item.imageUrl, { width: 1400 }));
    imgEl.alt = item.caption || item.title || "Gallery Image";
  }
  if (capEl) {
    capEl.textContent = item.category || "Gallery";
  }
}

/* ==========================================================================
   Contact Section & Form
   ========================================================================== */
function renderContactSection(settings) {
  const mount = document.getElementById("contact-details-mount");
  if (!mount) return;

  const phone = escapeHtml(settings.phone || INSTITUTE_DEFAULTS.phone);
  const telDigits = phone.replace(/\D/g, "");
  const address = escapeHtml(settings.address || INSTITUTE_DEFAULTS.address);
  const mapUrl =
    settings.mapUrl && sanitizeUrl(settings.mapUrl, "") !== ""
      ? sanitizeUrl(settings.mapUrl)
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          settings.address || INSTITUTE_DEFAULTS.address
        )}`;
  const openingHours = settings.openingHours
    ? escapeHtml(settings.openingHours)
    : "Contact the institute for timings.";
  const waHref = buildWhatsAppUrl(
    settings.whatsappNumber || settings.phone,
    settings.whatsappDefaultMessage
  );

  mount.innerHTML = `
    <div class="contact-item">
      <div class="contact-item-label">Institute &amp; Leadership</div>
      <strong style="font-size:1.08rem;color:var(--color-dark-red);display:block;">${escapeHtml(
        settings.instituteName
      )}</strong>
      <span style="font-size:0.9rem;">${escapeHtml(settings.founderRoleLabel || "Founder & Chairman")}: <a href="director.html" style="color:var(--color-dark-red);font-weight:700;text-decoration:underline;">${escapeHtml(
        settings.directorName
      )}</a> (${escapeHtml(settings.directorQualification)})</span>
    </div>

    <div class="contact-item">
      <div class="contact-item-label">Admission Helpline &amp; WhatsApp</div>
      <div style="font-size:1.06rem;font-weight:700;margin-bottom:0.45rem;">
        <a href="tel:+91${telDigits}">${phone}</a>
      </div>
      <div class="contact-actions-row">
        <a href="tel:+91${telDigits}" class="btn btn-sm btn-primary">Call Helpline</a>
        <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-whatsapp">Enquire on WhatsApp</a>
      </div>
    </div>

    <div class="contact-item">
      <div class="contact-item-label">Center Address &amp; Office Timing</div>
      <p style="margin-bottom:0.35rem;font-size:0.93rem;">${address}</p>
      <p style="margin-bottom:0.55rem;font-size:0.88rem;font-weight:600;color:var(--color-text-muted);">Timing: ${openingHours}</p>
      <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-red">
        Open in Google Maps
      </a>
    </div>

    <div class="contact-item">
      <div class="contact-item-label">Admissions &amp; Student Helpdesk</div>
      <div class="contact-actions-row">
        <a href="admission.html" class="btn btn-sm btn-gold">Apply Online</a>
        <a href="status.html" class="btn btn-sm btn-outline-red">Track Status</a>
        <a href="verify.html" class="btn btn-sm btn-outline-red">Verify Cert</a>
        <a href="student.html" class="btn btn-sm btn-outline-red">Student Login</a>
      </div>
    </div>
  `;
}

function bindContactForm() {
  const form = document.getElementById("contact-form");
  const alertBox = document.getElementById("contact-alert");
  const submitBtn = document.getElementById("contact-submit-btn");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);

    if (!isFirebaseConfigured()) {
      showAlert(
        alertBox,
        "warning",
        "Firebase is not configured yet. Please configure Firebase or contact us directly by phone/WhatsApp."
      );
      return;
    }

    const payload = {
      name: String(document.getElementById("cnt-name")?.value || "").trim(),
      phone: String(document.getElementById("cnt-phone")?.value || "").trim(),
      email: String(document.getElementById("cnt-email")?.value || "").trim(),
      subject: String(document.getElementById("cnt-subject")?.value || "").trim(),
      message: String(document.getElementById("cnt-message")?.value || "").trim()
    };

    const digits = payload.phone.replace(/\D/g, "").slice(-10);
    if (!payload.name || payload.name.length < 2) {
      showAlert(alertBox, "error", "Please enter your name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      showAlert(alertBox, "error", "Please enter a valid 10-digit phone number.");
      return;
    }
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      showAlert(alertBox, "error", "Please enter a valid email address.");
      return;
    }
    if (!payload.message || payload.message.length < 5) {
      showAlert(alertBox, "error", "Please enter your message.");
      return;
    }

    setButtonLoading(submitBtn, true, "Sending Message...");
    try {
      const res = await submitContactMessage(payload);
      showAlert(alertBox, "success", escapeHtml(res.message || "Message sent successfully."));
      form.reset();
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function setupScrollBehaviors() {
  const topBtn = document.getElementById("back-to-top-btn");
  if (topBtn) {
    window.addEventListener(
      "scroll",
      () => {
        topBtn.classList.toggle("visible", window.scrollY > 420);
      },
      { passive: true }
    );
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  const sections = document.querySelectorAll("main > section[id]");
  if (!sections.length || typeof IntersectionObserver === "undefined") return;

  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute("id");
        document.querySelectorAll(".nav-desktop .nav-link").forEach((link) => {
          const href = link.getAttribute("href") || "";
          link.classList.toggle("active", href === `#${id}`);
        });
      });
    },
    { rootMargin: "-35% 0px -55% 0px" }
  );

  sections.forEach((sec) => navObserver.observe(sec));
}
