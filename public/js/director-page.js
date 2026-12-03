import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import { getCachedSiteSettings } from "./firebase-service.js";
import { optimizeCloudinaryUrl } from "./cloudinary.js";
import { initSharedLayout } from "./layout.js";
import { buildWhatsAppUrl, escapeHtml, renderIconOrCustom, sanitizeUrl } from "./ui.js";

document.addEventListener("DOMContentLoaded", async () => {
  const cached = getCachedSiteSettings();
  renderFounderPage(cached || INSTITUTE_DEFAULTS);

  if (!isFirebaseConfigured()) {
    await initSharedLayout("director");
    return;
  }

  const fresh = await initSharedLayout("director", (updated) => {
    renderFounderPage(updated);
  });
  renderFounderPage(fresh);
});

function renderFounderPage(settings) {
  const s = { ...INSTITUTE_DEFAULTS, ...settings };
  const mount = document.getElementById("founder-page-mount");
  if (!mount) return;

  const directorName = escapeHtml(s.directorName || INSTITUTE_DEFAULTS.directorName);
  const roleLabel = escapeHtml(s.founderRoleLabel || INSTITUTE_DEFAULTS.founderRoleLabel || "Founder & Chairman");
  const directorQual = escapeHtml(s.directorQualification || INSTITUTE_DEFAULTS.directorQualification);
  const directorProf = escapeHtml(s.directorProfession || INSTITUTE_DEFAULTS.directorProfession);
  const instituteName = escapeHtml(s.instituteName || INSTITUTE_DEFAULTS.instituteName);
  const phone = escapeHtml(s.directorPhone || s.phone || INSTITUTE_DEFAULTS.phone);
  const telDigits = phone.replace(/\D/g, "");
  const email = escapeHtml(s.email || INSTITUTE_DEFAULTS.email || "");
  const address = escapeHtml(s.address || INSTITUTE_DEFAULTS.address);
  const cert = escapeHtml(s.certification || INSTITUTE_DEFAULTS.certification);
  const niti = escapeHtml(s.nitiAayogId || INSTITUTE_DEFAULTS.nitiAayogId);
  const directorMessage = escapeHtml(s.directorMessage || INSTITUTE_DEFAULTS.directorMessage);
  const directorFullBio = escapeHtml(s.directorFullBio || INSTITUTE_DEFAULTS.directorFullBio);
  const expertiseList = Array.isArray(s.directorExpertise) && s.directorExpertise.length
    ? s.directorExpertise
    : INSTITUTE_DEFAULTS.directorExpertise;
  const approachList = Array.isArray(s.educationalApproach) && s.educationalApproach.length
    ? s.educationalApproach
    : [
        "1:1 Practical Computer Lab Sessions",
        "Structured Step-by-Step Curriculum",
        "Project & Career-Oriented Learning",
        "Personal Mentorship"
      ];

  const customFields =
    Array.isArray(s.directorCustomFields) && s.directorCustomFields.length
      ? s.directorCustomFields
      : [
          { label: "Qualification", value: s.directorQualification || INSTITUTE_DEFAULTS.directorQualification },
          { label: "Profession", value: s.directorProfession || INSTITUTE_DEFAULTS.directorProfession },
          ...(s.directorExperience ? [{ label: "Experience", value: s.directorExperience }] : []),
          { label: "Institute Campus", value: "Tajpur, Samastipur, Bihar" },
          ...(email ? [{ label: "Email", value: email, isEmail: true }] : [])
        ];

  const credsHtml = customFields
    .filter((f) => f && f.label && f.value)
    .map((f, idx) => {
      const lbl = String(f.label || "").toLowerCase();
      const iconSvg =
        lbl.includes("qual") || lbl.includes("edu") || idx === 0 && !lbl.includes("exp") && !lbl.includes("prof")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`
          : lbl.includes("prof") || lbl.includes("work") || lbl.includes("role")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`
          : lbl.includes("exp") || lbl.includes("year")
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
          : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
      const valText = escapeHtml(f.value);
      const renderedVal = f.isEmail ? `<a href="mailto:${valText}">${valText}</a>` : valText;
      return `<div class="director-cred-item">
        <span class="director-cred-icon" aria-hidden="true">${renderIconOrCustom(f.iconUrl, iconSvg, f.label, 30)}</span>
        <div>
          <span>${escapeHtml(f.label)}</span>
          <strong>${renderedVal}</strong>
        </div>
      </div>`;
    })
    .join("");

  document.title = `${s.directorName || "Rahul Kumar"} — ${s.founderRoleLabel || "Founder & Chairman"} | ${s.instituteName || INSTITUTE_DEFAULTS.instituteName}`;
  const heroTitle = document.getElementById("founder-hero-name");
  const heroSub = document.getElementById("founder-hero-sub");
  if (heroTitle) heroTitle.textContent = `${s.directorName || "Rahul Kumar"} — ${s.founderRoleLabel || "Founder & Chairman"}`;
  if (heroSub) heroSub.textContent = `${s.directorQualification || "MCA"} • ${s.directorProfession || "Software Developer"} • ${s.instituteName || INSTITUTE_DEFAULTS.instituteName}`;

  const photoHtml = s.directorPhotoUrl
    ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(s.directorPhotoUrl, { width: 520 }))}" alt="${directorName}" class="director-photo" />`
    : `<div class="director-placeholder" aria-hidden="true">${directorName
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}</div>`;

  const waHref = buildWhatsAppUrl(
    s.whatsappNumber || s.phone,
    `Hello ${s.directorName || "Sir"}, I would like to connect regarding courses and admissions at ${s.instituteName || INSTITUTE_DEFAULTS.instituteName}.`
  );

  mount.innerHTML = `
    <div class="founder-layout">
      <!-- Left Sticky Profile Card -->
      <aside class="director-card founder-sticky-card" aria-label="Founder Profile Summary">
        <div class="director-banner"></div>

        <div class="director-body">
          <div class="director-photo-wrap">
            ${photoHtml}
          </div>

          <div class="director-subtitle-role">${roleLabel}</div>
          <h2 class="director-name">${directorName}</h2>
          <span class="director-prof-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
            ${directorProf}
          </span>

          <div class="director-creds-grid" style="margin-top:1.25rem;">
            ${credsHtml}
          </div>

          <div class="director-skills" aria-label="Areas of Expertise">
            ${expertiseList
              .map((skill) => `<span class="director-skill-chip">${escapeHtml(skill)}</span>`)
              .join("")}
          </div>

          <div class="director-actions">
            <a href="tel:+91${telDigits}" class="btn btn-sm btn-outline-red">Call: ${phone}</a>
            <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-whatsapp">WhatsApp</a>
          </div>
        </div>
      </aside>

      <!-- Right Editorial Story, Leadership & Mentorship Details -->
      <div class="founder-content-col">
        <article class="founder-section-card">
          <span class="section-eyebrow">Leadership Desk</span>
          <h2 class="founder-section-title">Message from the ${roleLabel}</h2>
          <blockquote class="founder-letter-quote">
            "${directorMessage}"
          </blockquote>
          <p class="founder-prose">${directorFullBio}</p>
          <div class="founder-signature">
            <strong>${directorName}</strong>
            <span>${roleLabel} &bull; ${instituteName}</span>
          </div>
        </article>

        <article class="founder-section-card">
          <span class="section-eyebrow">Mentorship &amp; Training Focus</span>
          <h2 class="founder-section-title">How Students Learn Under Our Guidance</h2>
          <p class="founder-prose" style="margin-bottom:1.15rem;">
            Instead of rote memorization, every course at ${instituteName} blends clear concept explanation with daily hands-on computer lab practice.
          </p>
          <div class="founder-pillars-grid">
            ${approachList
              .map(
                (item, idx) => `
              <div class="founder-pillar-box">
                <span class="founder-pillar-num">0${idx + 1}</span>
                <strong>${escapeHtml(item)}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </article>

        <article class="founder-section-card founder-credentials-panel">
          <span class="section-eyebrow">Official Recognition</span>
          <h2 class="founder-section-title">Institute Accreditation &amp; Campus Details</h2>
          <div class="result-grid" style="margin-top:1rem;">
            <div class="result-field">
              <label>Institute Name</label>
              <strong>${instituteName}</strong>
            </div>
            <div class="result-field">
              <label>Certification</label>
              <strong>${cert}</strong>
            </div>
            <div class="result-field">
              <label>NITI Aayog Unique ID</label>
              <strong>${niti}</strong>
            </div>
            <div class="result-field">
              <label>Office Timing</label>
              <strong>${escapeHtml(s.openingHours || INSTITUTE_DEFAULTS.openingHours)}</strong>
            </div>
            <div class="result-field" style="grid-column:1 / -1;">
              <label>Campus Address</label>
              <strong>${address}</strong>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1.35rem;">
            <a href="admission.html" class="btn btn-primary">Apply for Admission</a>
            <a href="index.html#courses" class="btn btn-outline-red">Explore Courses</a>
            <a href="index.html#contact" class="btn btn-gold">Visit / Contact Center</a>
          </div>
        </article>
      </div>
    </div>
  `;
}
