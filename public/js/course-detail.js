import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import { fetchCourseByIdOrSlug, getFriendlyErrorMessage } from "./firebase-service.js";
import { optimizeCloudinaryUrl } from "./cloudinary.js";
import { initSharedLayout } from "./layout.js";
import { buildWhatsAppUrl, escapeHtml, openFirebaseSetupModal, sanitizeUrl } from "./ui.js";

function valOrDefault(v) {
  if (v === null || v === undefined) return "Contact the institute for details.";
  const s = String(v).trim();
  return s ? escapeHtml(s) : "Contact the institute for details.";
}

document.addEventListener("DOMContentLoaded", async () => {
  const settings = await initSharedLayout("courses");
  const mount = document.getElementById("course-detail-mount");
  if (!mount) return;

  if (!isFirebaseConfigured()) {
    mount.innerHTML = `
      <div class="empty-state">
        <h3>Firebase Setup Required</h3>
        <p>Configure Firebase in <code>public/js/firebase-config.js</code> to load course details dynamically.</p>
        <button type="button" id="course-setup-btn" class="btn btn-primary">View Setup Guide</button>
      </div>
    `;
    document.getElementById("course-setup-btn")?.addEventListener("click", openFirebaseSetupModal);
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const idOrSlug = params.get("id") || params.get("slug") || "";

  if (!idOrSlug) {
    mount.innerHTML = `
      <div class="empty-state">
        <h3>No Course Selected</h3>
        <p>Please select a course from our courses directory.</p>
        <a href="index.html#courses" class="btn btn-primary">Browse All Courses</a>
      </div>
    `;
    return;
  }

  try {
    const course = await fetchCourseByIdOrSlug(idOrSlug);
    if (!course) {
      mount.innerHTML = `
        <div class="empty-state">
          <h3>Course Not Found</h3>
          <p>This course may have been removed or is not currently published.</p>
          <a href="index.html#courses" class="btn btn-primary">Back to Courses</a>
        </div>
      `;
      return;
    }

    document.title = `${course.name} | ${settings.instituteName || INSTITUTE_DEFAULTS.instituteName}`;
    const titleEl = document.getElementById("course-page-title");
    const subEl = document.getElementById("course-page-subtitle");
    if (titleEl) titleEl.textContent = course.fullName || course.name;
    if (subEl) subEl.textContent = course.shortDescription || "Course Curriculum & Admission Details";

    const isOpen = course.admissionOpen !== false;
    const statusLabel = course.admissionStatus || (isOpen ? "Admissions Open" : "Admissions Closed");

    let syllabusHtml = `<p>${valOrDefault(course.syllabusSummary)}</p>`;
    if (Array.isArray(course.syllabus) && course.syllabus.length) {
      syllabusHtml = `
        <ul style="display:grid;gap:0.55rem;padding-left:1.25rem;list-style:disc;">
          ${course.syllabus
            .map((item) => {
              if (typeof item === "string") return `<li>${escapeHtml(item)}</li>`;
              const mod = escapeHtml(item.module || item.title || "Module");
              const topics = Array.isArray(item.topics) ? item.topics.join(", ") : item.topics || "";
              return `<li><strong>${mod}:</strong> ${escapeHtml(topics)}</li>`;
            })
            .join("")}
        </ul>
      `;
    } else if (typeof course.syllabus === "string" && course.syllabus.trim()) {
      syllabusHtml = `<p style="white-space:pre-line;">${escapeHtml(course.syllabus)}</p>`;
    }

    const imgHtml = course.imageUrl
      ? `<img src="${sanitizeUrl(optimizeCloudinaryUrl(course.imageUrl, { width: 1100 }))}" alt="${escapeHtml(
          course.name
        )}" style="width:100%;max-height:360px;object-fit:cover;border-radius:14px;border:2px solid var(--color-golden);margin-bottom:1.5rem;" />`
      : "";

    const waHref = buildWhatsAppUrl(
      settings.whatsappNumber || settings.phone,
      `Hello, I would like to enquire about ${course.name} at ASHA Computer Education Center.`
    );

    mount.innerHTML = `
      <div class="form-panel">
        ${imgHtml}
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:1rem;">
          <span class="badge badge-gold">${escapeHtml(course.category || "Course")}</span>
          <span class="badge ${isOpen ? "badge-success" : "badge-warning"}">${escapeHtml(statusLabel)}</span>
        </div>

        <h2 style="color:var(--color-dark-red);margin-bottom:0.6rem;">${escapeHtml(
          course.fullName || course.name
        )}</h2>
        <p style="font-size:1.02rem;">${escapeHtml(
          course.fullDescription || course.shortDescription || "Contact the institute for details."
        )}</p>

        <div class="result-grid" style="margin:1.5rem 0;">
          <div class="result-field"><label>Duration</label><strong>${valOrDefault(course.duration)}</strong></div>
          <div class="result-field"><label>Course Fee</label><strong>${valOrDefault(course.fee)}</strong></div>
          <div class="result-field"><label>Eligibility</label><strong>${valOrDefault(course.eligibility)}</strong></div>
          <div class="result-field"><label>Admission Status</label><strong>${escapeHtml(statusLabel)}</strong></div>
          ${
            course.certificateDetails
              ? `<div class="result-field"><label>Certificate Details</label><strong>${escapeHtml(
                  course.certificateDetails
                )}</strong></div>`
              : ""
          }
        </div>

        <h3 style="color:var(--color-primary-red);margin-bottom:0.65rem;">Syllabus & Topics</h3>
        <div style="background:var(--color-cream);padding:1.2rem;border-radius:10px;border:1px solid var(--color-border);margin-bottom:1.5rem;">
          ${syllabusHtml}
        </div>

        <div style="background:#FAF6EE;padding:1.1rem;border-radius:10px;border:1px solid var(--color-border-light);margin-bottom:1.5rem;">
          <strong>Contact Information:</strong><br />
          ${escapeHtml(settings.instituteName)} — Phone: <a href="tel:+91${escapeHtml(
      String(settings.phone).replace(/\D/g, "")
    )}" style="color:var(--color-primary-red);font-weight:700;">${escapeHtml(settings.phone)}</a><br />
          Address: ${escapeHtml(settings.address)}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
          ${
            isOpen
              ? `<a href="admission.html?course=${encodeURIComponent(course.id)}" class="btn btn-primary">Apply Now</a>`
              : ""
          }
          <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Enquiry</a>
          <a href="index.html#courses" class="btn btn-outline-red">All Courses</a>
        </div>
      </div>
    `;
  } catch (err) {
    mount.innerHTML = `<div class="alert alert-error">${escapeHtml(getFriendlyErrorMessage(err))}</div>`;
  }
});
