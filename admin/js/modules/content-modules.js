import { INSTITUTE_META } from "../firebase-config.js";
import {
  deleteEntity,
  fetchCollectionList,
  fetchSiteSettings,
  getAdminErrorMessage,
  saveEntity,
  saveSiteSettings,
  uploadImageToCloudinary
} from "../admin-service.js";
import {
  closeModal,
  confirmAction,
  escapeHtml,
  formatDateOnly,
  mountImageUploader,
  mountVideoUploader,
  openModal,
  sanitizeUrl,
  setBtnLoading,
  showToast,
  slugify
} from "../admin-ui.js";

const COURSE_CATEGORIES = [
  "ADCA",
  "DCA",
  "TALLY",
  "Typing",
  "Web Designing",
  "Programming Languages",
  "Other"
];

const GALLERY_CATEGORIES = [
  "Institute",
  "Computer Lab",
  "Classroom",
  "Students",
  "Events",
  "Training",
  "Other"
];

const ANNOUNCEMENT_CATEGORIES = [
  "Admission",
  "Course",
  "Event",
  "Holiday",
  "Examination",
  "Notice",
  "General"
];

/* ==========================================================================
   1. WEBSITE SETTINGS
   ========================================================================== */
export async function renderWebsiteSettingsModule(container) {
  container.innerHTML = `<div class="panel">Loading website settings...</div>`;
  try {
    const s = await fetchSiteSettings();

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Website Settings (Consumed Live by Public Website)</h2>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" id="preview-settings-btn" class="btn btn-outline">Preview</button>
          </div>
        </div>

        <form id="settings-form" class="form-grid form-grid-2">
          <div class="form-group">
            <label class="form-label" for="set-name">Institute Name *</label>
            <input id="set-name" class="form-control" value="${escapeHtml(s.instituteName || INSTITUTE_META.instituteName)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-cert">Certification Text</label>
            <input id="set-cert" class="form-control" value="${escapeHtml(s.certification || INSTITUTE_META.certification)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-tagline">Primary Tagline</label>
            <input id="set-tagline" class="form-control" value="${escapeHtml(s.tagline || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-add-tagline">Additional Tagline</label>
            <input id="set-add-tagline" class="form-control" value="${escapeHtml(s.additionalTagline || "Learn, Practice, Succeed")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-promo">Promotional Text</label>
            <input id="set-promo" class="form-control" value="${escapeHtml(s.promotionalText || "Skill Today, Success Tomorrow")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-niti">NITI Aayog Unique ID</label>
            <input id="set-niti" class="form-control" value="${escapeHtml(s.nitiAayogId || INSTITUTE_META.nitiAayogId)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-hero-title">Hero Headline (Main)</label>
            <input id="set-hero-title" class="form-control" value="${escapeHtml(s.heroTitle || "Build Your Digital Skills.")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-hero-highlight">Hero Headline (Gold Highlight)</label>
            <input id="set-hero-highlight" class="form-control" value="${escapeHtml(s.heroHighlight || "Shape Your Future.")}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-hero-desc">Hero Subtitle Description</label>
            <textarea id="set-hero-desc" rows="2" class="form-control">${escapeHtml(
              s.heroDescription ||
                "Learn computer skills, improve your knowledge, and start building a stronger career with ASHA Computer Education Center."
            )}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="set-hero-side-desc">Hero Highlights Card Description</label>
            <input id="set-hero-side-desc" class="form-control" value="${escapeHtml(
              s.heroSideDescription ||
                "Practical computer education guided by industry-focused instruction in Tajpur, Samastipur."
            )}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-about-heading">About Us Heading</label>
            <input id="set-about-heading" class="form-control" value="${escapeHtml(
              s.aboutHeading || "Practical Digital Education in Tajpur, Samastipur"
            )}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="set-dir-name">Director Name</label>
            <input id="set-dir-name" class="form-control" value="${escapeHtml(s.directorName || INSTITUTE_META.directorName)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-dir-qual">Director Qualification</label>
            <input id="set-dir-qual" class="form-control" value="${escapeHtml(s.directorQualification || INSTITUTE_META.directorQualification)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-dir-prof">Director Designation / Profession</label>
            <input id="set-dir-prof" class="form-control" value="${escapeHtml(s.directorProfession || INSTITUTE_META.directorProfession)}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-dir-msg">Director Portfolio Quote / Message</label>
            <textarea id="set-dir-msg" rows="2" class="form-control">${escapeHtml(
              s.directorMessage ||
                "Our goal is to build practical technical confidence in every student through hands-on lab practice, modern programming, and dedicated mentorship."
            )}</textarea>
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-dir-bio">Director Full Biography (Founder Page)</label>
            <textarea id="set-dir-bio" rows="3" class="form-control">${escapeHtml(
              s.directorFullBio ||
                "With a Master of Computer Application (MCA) degree and hands-on experience as a Software Developer, Rahul Kumar founded ASHA Computer Education Center in Tajpur, Samastipur to bridge the gap between textbook learning and real workplace skills."
            )}</textarea>
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-dir-exp">Director Expertise Chips (Comma-separated)</label>
            <input id="set-dir-exp" class="form-control" value="${escapeHtml(
              Array.isArray(s.directorExpertise)
                ? s.directorExpertise.join(", ")
                : "Software Development, C/C++/Python/Java, Web Designing, Career Mentorship"
            )}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-phone">Contact Number *</label>
            <input id="set-phone" class="form-control" value="${escapeHtml(s.phone || INSTITUTE_META.phone)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-whatsapp">WhatsApp Number</label>
            <input id="set-whatsapp" class="form-control" value="${escapeHtml(s.whatsappNumber || "919525969744")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-email">Institute Email</label>
            <input id="set-email" type="email" class="form-control" value="${escapeHtml(s.email || "")}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-address">Address *</label>
            <input id="set-address" class="form-control" value="${escapeHtml(s.address || INSTITUTE_META.address)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-map">Google Maps URL (Optional)</label>
            <input id="set-map" type="url" class="form-control" value="${escapeHtml(s.mapUrl || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-hours">Opening Hours</label>
            <input id="set-hours" class="form-control" placeholder="e.g., Mon-Sat: 7:00 AM - 6:00 PM" value="${escapeHtml(s.openingHours || "")}" />
          </div>

          <div class="form-group full">
            <label class="form-label" for="set-about">About Us Introduction</label>
            <textarea id="set-about" rows="3" class="form-control">${escapeHtml(s.aboutIntro || "")}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="set-mission">Mission</label>
            <textarea id="set-mission" rows="3" class="form-control">${escapeHtml(s.mission || "")}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="set-vision">Vision</label>
            <textarea id="set-vision" rows="3" class="form-control">${escapeHtml(s.vision || "")}</textarea>
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-history">Institute History (Optional — shown only when filled)</label>
            <textarea id="set-history" rows="2" class="form-control">${escapeHtml(s.history || "")}</textarea>
          </div>
          <div class="form-group full">
            <label class="form-label" for="set-approach">Educational Approach Highlights (One per line)</label>
            <textarea id="set-approach" rows="3" class="form-control" placeholder="Practical Computer Education&#10;Structured Skill Development&#10;Career-Oriented Learning&#10;Personal Student Guidance">${escapeHtml(
              Array.isArray(s.educationalApproach) ? s.educationalApproach.join("\n") : ""
            )}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="set-copyright">Copyright Text</label>
            <input id="set-copyright" class="form-control" placeholder="© 2026 ASHA Computer Education Center. All rights reserved." value="${escapeHtml(s.copyrightText || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-wa-msg">Default WhatsApp Enquiry Message</label>
            <input id="set-wa-msg" class="form-control" value="${escapeHtml(s.whatsappDefaultMessage || "")}" />
          </div>

          <div class="form-group">
            <div id="upload-logo-mount"></div>
          </div>
          <div class="form-group">
            <div id="upload-favicon-mount"></div>
          </div>
          <div class="form-group full">
            <div id="upload-director-mount"></div>
          </div>

          <div class="form-group full" style="flex-direction:row;align-items:center;gap:0.6rem;">
            <input type="checkbox" id="set-stu-accounts" ${s.studentAccountsEnabled !== false ? "checked" : ""} />
            <label for="set-stu-accounts" class="form-label" style="margin:0;">Enable Student Login Accounts on Public Website</label>
          </div>
          <div class="form-group full" style="flex-direction:row;align-items:center;gap:0.6rem;">
            <input type="checkbox" id="set-adm-enabled" ${s.admissionsEnabled !== false ? "checked" : ""} />
            <label for="set-adm-enabled" class="form-label" style="margin:0;">Enable Online Student Admission Form on Public Website</label>
          </div>

          <div class="form-group full" style="margin-top:0.5rem;padding-top:1rem;border-top:2px solid var(--border);">
            <h3 style="margin:0 0 0.25rem;color:var(--dark-red);font-size:1rem;">Custom Button Labels (Public Website)</h3>
            <p style="margin:0;font-size:0.82rem;color:var(--text-muted);">Customize any button text across navbar, hero, portals, and forms.</p>
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-nav-apply">Navbar Primary CTA</label>
            <input id="btn-nav-apply" class="form-control" value="${escapeHtml(s.buttonLabels?.navApply || "Apply Now")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-nav-status">Navbar Status Button</label>
            <input id="btn-nav-status" class="form-control" value="${escapeHtml(s.buttonLabels?.navStatus || "Check Status")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-hero-apply">Hero Apply Button</label>
            <input id="btn-hero-apply" class="form-control" value="${escapeHtml(s.buttonLabels?.heroApply || "Apply for Admission")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-hero-courses">Hero Courses Button</label>
            <input id="btn-hero-courses" class="form-control" value="${escapeHtml(s.buttonLabels?.heroCourses || "Explore Courses")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-hero-founder">Hero Founder Button</label>
            <input id="btn-hero-founder" class="form-control" value="${escapeHtml(s.buttonLabels?.heroFounder || "Meet Founder")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-whatsapp">Floating WhatsApp Label</label>
            <input id="btn-whatsapp" class="form-control" value="${escapeHtml(s.buttonLabels?.whatsapp || "WhatsApp")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-portal-status">Status Portal Button</label>
            <input id="btn-portal-status" class="form-control" value="${escapeHtml(s.buttonLabels?.statusCheck || "Check Application Status")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-portal-verify">Verify Portal Button</label>
            <input id="btn-portal-verify" class="form-control" value="${escapeHtml(s.buttonLabels?.verifyCert || "Verify Certificate")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-portal-student">Student Portal Button</label>
            <input id="btn-portal-student" class="form-control" value="${escapeHtml(s.buttonLabels?.studentLogin || "Student Login")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-adm-submit">Admission Submit Button</label>
            <input id="btn-adm-submit" class="form-control" value="${escapeHtml(s.buttonLabels?.admissionSubmit || "Submit Admission Application")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="btn-cnt-submit">Contact Submit Button</label>
            <input id="btn-cnt-submit" class="form-control" value="${escapeHtml(s.buttonLabels?.contactSubmit || "Send Message")}" />
          </div>

          <div class="form-group full" style="margin-top:0.5rem;padding-top:1rem;border-top:2px solid var(--border);">
            <h3 style="margin:0 0 0.25rem;color:var(--dark-red);font-size:1rem;">Custom Website Icons (Upload PNG / SVG / WebP via Cloudinary)</h3>
            <p style="margin:0;font-size:0.82rem;color:var(--text-muted);">Upload your own custom icon for any website button or section, or leave blank to use default crisp vector icons.</p>
          </div>
          <div class="form-group"><div id="icon-wa-mount"></div></div>
          <div class="form-group"><div id="icon-apply-mount"></div></div>
          <div class="form-group"><div id="icon-courses-mount"></div></div>
          <div class="form-group"><div id="icon-iso-mount"></div></div>
          <div class="form-group"><div id="icon-niti-mount"></div></div>
          <div class="form-group"><div id="icon-lab-mount"></div></div>
          <div class="form-group"><div id="icon-guidance-mount"></div></div>
          <div class="form-group"><div id="icon-status-mount"></div></div>
          <div class="form-group"><div id="icon-verify-mount"></div></div>
          <div class="form-group"><div id="icon-student-mount"></div></div>
          <div class="form-group"><div id="icon-top-mount"></div></div>

          <div class="form-group full">
            <button type="submit" id="save-settings-btn" class="btn btn-primary">Save Website Settings</button>
          </div>
        </form>
      </div>
    `;

    const logoUp = mountImageUploader(document.getElementById("upload-logo-mount"), {
      folder: "settings",
      initialUrl: s.logoUrl || "",
      initialPublicId: s.logoPublicId || "",
      label: "Institute Logo",
      recommendedSize: "200 × 200 px (Square PNG/WebP, transparent bg)"
    });
    const favUp = mountImageUploader(document.getElementById("upload-favicon-mount"), {
      folder: "settings",
      initialUrl: s.faviconUrl || "",
      initialPublicId: s.faviconPublicId || "",
      label: "Website Favicon",
      recommendedSize: "64 × 64 px (Square PNG/ICO/SVG)"
    });
    const dirUp = mountImageUploader(document.getElementById("upload-director-mount"), {
      folder: "settings",
      initialUrl: s.directorPhotoUrl || "",
      initialPublicId: s.directorPhotoPublicId || "",
      label: "Director Photo",
      recommendedSize: "600 × 650 px (Portrait JPG/PNG, clear headroom)"
    });

    const curIcons = s.customIcons || {};
    const iconSizeHint = "64 × 64 px (Square PNG/SVG/WebP, transparent bg)";
    const iconUploaders = {
      whatsappIconUrl: mountImageUploader(document.getElementById("icon-wa-mount"), { folder: "icons", initialUrl: curIcons.whatsappIconUrl || "", label: "WhatsApp Icon", recommendedSize: iconSizeHint }),
      applyBtnIconUrl: mountImageUploader(document.getElementById("icon-apply-mount"), { folder: "icons", initialUrl: curIcons.applyBtnIconUrl || "", label: "Apply Button Icon", recommendedSize: iconSizeHint }),
      coursesBtnIconUrl: mountImageUploader(document.getElementById("icon-courses-mount"), { folder: "icons", initialUrl: curIcons.coursesBtnIconUrl || "", label: "Explore Courses Icon", recommendedSize: iconSizeHint }),
      isoIconUrl: mountImageUploader(document.getElementById("icon-iso-mount"), { folder: "icons", initialUrl: curIcons.isoIconUrl || "", label: "ISO Highlight Icon", recommendedSize: iconSizeHint }),
      nitiIconUrl: mountImageUploader(document.getElementById("icon-niti-mount"), { folder: "icons", initialUrl: curIcons.nitiIconUrl || "", label: "NITI Aayog Highlight Icon", recommendedSize: iconSizeHint }),
      labIconUrl: mountImageUploader(document.getElementById("icon-lab-mount"), { folder: "icons", initialUrl: curIcons.labIconUrl || "", label: "Computer Lab Highlight Icon", recommendedSize: iconSizeHint }),
      guidanceIconUrl: mountImageUploader(document.getElementById("icon-guidance-mount"), { folder: "icons", initialUrl: curIcons.guidanceIconUrl || "", label: "Expert Guidance Icon", recommendedSize: iconSizeHint }),
      statusPortalIconUrl: mountImageUploader(document.getElementById("icon-status-mount"), { folder: "icons", initialUrl: curIcons.statusPortalIconUrl || "", label: "Status Portal Icon", recommendedSize: iconSizeHint }),
      verifyPortalIconUrl: mountImageUploader(document.getElementById("icon-verify-mount"), { folder: "icons", initialUrl: curIcons.verifyPortalIconUrl || "", label: "Verify Certificate Icon", recommendedSize: iconSizeHint }),
      studentPortalIconUrl: mountImageUploader(document.getElementById("icon-student-mount"), { folder: "icons", initialUrl: curIcons.studentPortalIconUrl || "", label: "Student Portal Icon", recommendedSize: iconSizeHint }),
      backToTopIconUrl: mountImageUploader(document.getElementById("icon-top-mount"), { folder: "icons", initialUrl: curIcons.backToTopIconUrl || "", label: "Back-To-Top Icon", recommendedSize: iconSizeHint })
    };

    const collectPayload = () => {
      const l = logoUp.getValues();
      const f = favUp.getValues();
      const d = dirUp.getValues();
      const customIcons = {};
      Object.entries(iconUploaders).forEach(([k, up]) => {
        customIcons[k] = up.getValues().url;
      });
      return {
        instituteName: document.getElementById("set-name").value.trim(),
        certification: document.getElementById("set-cert").value.trim(),
        tagline: document.getElementById("set-tagline").value.trim(),
        additionalTagline: document.getElementById("set-add-tagline").value.trim(),
        promotionalText: document.getElementById("set-promo").value.trim(),
        nitiAayogId: document.getElementById("set-niti").value.trim(),
        heroTitle: document.getElementById("set-hero-title").value.trim(),
        heroHighlight: document.getElementById("set-hero-highlight").value.trim(),
        heroDescription: document.getElementById("set-hero-desc").value.trim(),
        heroSideDescription: document.getElementById("set-hero-side-desc").value.trim(),
        aboutHeading: document.getElementById("set-about-heading").value.trim(),
        directorName: document.getElementById("set-dir-name").value.trim(),
        directorQualification: document.getElementById("set-dir-qual").value.trim(),
        directorProfession: document.getElementById("set-dir-prof").value.trim(),
        directorMessage: document.getElementById("set-dir-msg").value.trim(),
        directorFullBio: document.getElementById("set-dir-bio").value.trim(),
        directorExpertise: document
          .getElementById("set-dir-exp")
          .value.split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        phone: document.getElementById("set-phone").value.trim(),
        whatsappNumber: document.getElementById("set-whatsapp").value.trim(),
        email: document.getElementById("set-email").value.trim(),
        address: document.getElementById("set-address").value.trim(),
        mapUrl: document.getElementById("set-map").value.trim(),
        openingHours: document.getElementById("set-hours").value.trim(),
        aboutIntro: document.getElementById("set-about").value.trim(),
        mission: document.getElementById("set-mission").value.trim(),
        vision: document.getElementById("set-vision").value.trim(),
        history: document.getElementById("set-history").value.trim(),
        educationalApproach: document
          .getElementById("set-approach")
          .value.split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
        copyrightText: document.getElementById("set-copyright").value.trim(),
        whatsappDefaultMessage: document.getElementById("set-wa-msg").value.trim(),
        studentAccountsEnabled: document.getElementById("set-stu-accounts").checked,
        admissionsEnabled: document.getElementById("set-adm-enabled").checked,
        customIcons,
        buttonLabels: {
          navApply: document.getElementById("btn-nav-apply").value.trim(),
          navStatus: document.getElementById("btn-nav-status").value.trim(),
          heroApply: document.getElementById("btn-hero-apply").value.trim(),
          heroCourses: document.getElementById("btn-hero-courses").value.trim(),
          heroFounder: document.getElementById("btn-hero-founder").value.trim(),
          whatsapp: document.getElementById("btn-whatsapp").value.trim(),
          statusCheck: document.getElementById("btn-portal-status").value.trim(),
          verifyCert: document.getElementById("btn-portal-verify").value.trim(),
          studentLogin: document.getElementById("btn-portal-student").value.trim(),
          admissionSubmit: document.getElementById("btn-adm-submit").value.trim(),
          contactSubmit: document.getElementById("btn-cnt-submit").value.trim()
        },
        logoUrl: l.url,
        logoPublicId: l.publicId,
        faviconUrl: f.url,
        faviconPublicId: f.publicId,
        directorPhotoUrl: d.url,
        directorPhotoPublicId: d.publicId
      };
    };

    document.getElementById("preview-settings-btn")?.addEventListener("click", () => {
      const p = collectPayload();
      openModal(
        "Website Settings Preview",
        `
          <div style="display:grid;gap:0.75rem;">
            ${p.logoUrl ? `<img src="${sanitizeUrl(p.logoUrl)}" alt="Logo" style="height:64px;object-fit:contain;" />` : ""}
            <div><strong>Institute:</strong> ${escapeHtml(p.instituteName)}</div>
            <div><strong>Tagline:</strong> ${escapeHtml(p.tagline || "-")}</div>
            <div><strong>Director:</strong> ${escapeHtml(p.directorName)} (${escapeHtml(p.directorQualification)} — ${escapeHtml(p.directorProfession)})</div>
            <div><strong>Phone / WhatsApp:</strong> ${escapeHtml(p.phone)} / ${escapeHtml(p.whatsappNumber)}</div>
            <div><strong>Address:</strong> ${escapeHtml(p.address)}</div>
            <div><strong>Opening Hours:</strong> ${escapeHtml(p.openingHours || "Contact the institute for timings.")}</div>
            <div><strong>Copyright:</strong> ${escapeHtml(p.copyrightText || "-")}</div>
          </div>
        `
      );
    });

    document.getElementById("settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = collectPayload();
      if (!payload.instituteName || !payload.phone || !payload.address) {
        showToast("Institute Name, Contact Number, and Address are required.", "error");
        return;
      }
      const btn = document.getElementById("save-settings-btn");
      setBtnLoading(btn, true, "Saving Settings...");
      try {
        await saveSiteSettings(payload);
        showToast("Website settings saved successfully.", "success");
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   2. BANNERS (Clean Background Slider: Image + Brightness Slider + Order)
   ========================================================================== */
export async function renderBannersModule(container) {
  container.innerHTML = `<div class="panel">Loading banners &amp; hero media...</div>`;
  try {
    const [items, siteSettings] = await Promise.all([
      fetchCollectionList("banners", { orderField: "order", orderDir: "asc" }),
      fetchSiteSettings()
    ]);

    container.innerHTML = `
      <div class="panel" style="margin-bottom:1.25rem;">
        <div class="panel-header">
          <div>
            <h2>Hero Right Square Box (GIF / Photo Showcase)</h2>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.2rem;">
              Displays in a clean square frame on the right side of the Hero section. Animated <strong>GIFs auto-play continuously</strong> the moment visitors open the website.
            </div>
          </div>
          <button type="button" id="save-hero-square-btn" class="btn btn-primary">Save Square Media</button>
        </div>
        <div id="hero-square-upload-mount"></div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2>Homepage Background Banners (${items.length})</h2>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.2rem;">
              Recommended Banner Size: <strong>1600 &times; 650 px</strong> (Landscape 16:6 &bull; JPG, PNG, WebP, max 10 MB). No title/text overlay is shown on website banners.
            </div>
          </div>
          <button type="button" id="add-banner-btn" class="btn btn-primary">+ Upload Banner</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Preview</th>
                      <th>Brightness</th>
                      <th>Slide Order</th>
                      <th>Status</th>
                      <th>Uploaded</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map((b) => {
                        const br = Math.min(100, Math.max(10, Number(b.brightness ?? 45)));
                        return `
                      <tr>
                        <td>${
                          b.imageUrl
                            ? `<img src="${sanitizeUrl(b.imageUrl)}" class="thumb-sm" style="width:96px;height:44px;filter:brightness(${(
                                br / 100
                              ).toFixed(2)});" alt="" />`
                            : "-"
                        }</td>
                        <td>
                          <div style="display:flex;align-items:center;gap:0.5rem;">
                            <input type="range" min="10" max="100" step="5" value="${br}" class="bn-inline-bright" data-id="${escapeHtml(
                          b.id
                        )}" style="width:110px;accent-color:var(--primary-red);" />
                            <strong class="bn-bright-val" style="min-width:38px;font-size:0.82rem;">${br}%</strong>
                          </div>
                        </td>
                        <td>${escapeHtml(b.order ?? 1)}</td>
                        <td><span class="badge ${b.published ? "badge-success" : "badge-warning"}">${
                          b.published ? "Active" : "Disabled"
                        }</span></td>
                        <td>${formatDateOnly(b.createdAt)}</td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(b.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(b.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No banners added yet. Click "+ Upload Banner" to add homepage background slider images.</div>`
        }
      </div>
    `;

    const heroSquareUp = mountImageUploader(document.getElementById("hero-square-upload-mount"), {
      folder: "banners",
      initialUrl: siteSettings.heroShowcaseUrl || "",
      initialPublicId: siteSettings.heroShowcasePublicId || "",
      label: "Hero Square Showcase (Animated GIF or Full-Frame Photo)",
      recommendedSize: "800 × 800 px (1:1 Full-Frame Square GIF / JPG / PNG / WebP — GIF loops automatically)"
    });

    document.getElementById("save-hero-square-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("save-hero-square-btn");
      const media = heroSquareUp.getValues();
      setBtnLoading(btn, true, "Saving...");
      try {
        await saveSiteSettings(
          {
            heroShowcaseUrl: media.url,
            heroShowcasePublicId: media.publicId
          },
          "Updated Hero Square Showcase media"
        );
        showToast("Hero Square Showcase saved.", "success");
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });

    container.querySelectorAll(".bn-inline-bright").forEach((slider) => {
      const label = slider.parentElement?.querySelector(".bn-bright-val");
      const thumb = slider.closest("tr")?.querySelector("img");
      slider.addEventListener("input", () => {
        if (label) label.textContent = `${slider.value}%`;
        if (thumb) thumb.style.filter = `brightness(${(Number(slider.value) / 100).toFixed(2)})`;
      });
      slider.addEventListener("change", async () => {
        const val = Number(slider.value || 45);
        try {
          await saveEntity("banners", slider.dataset.id, { brightness: val }, `Updated banner brightness to ${val}%`);
          showToast(`Banner brightness saved (${val}%).`, "success");
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      });
    });

    const openBannerForm = (item = {}) => {
      const initialBrightness = Math.min(100, Math.max(10, Number(item.brightness ?? 45)));
      openModal(
        item.id ? "Edit Homepage Banner" : "Upload Homepage Banner",
        `
          <div class="alert alert-warning" style="margin-bottom:1rem;font-size:0.84rem;">
            <strong>Recommended Banner Size:</strong> <code>1600 &times; 650 px</code> (Landscape). Background banners display softly behind the hero content without any title/text overlay.
          </div>
          <form id="banner-form" class="form-grid form-grid-2">
            <div class="form-group full" id="bn-upload-mount"></div>
            <div class="form-group full">
              <label class="form-label" for="bn-brightness">
                Background Brightness: <strong id="bn-bright-label" style="color:var(--primary-red);">${initialBrightness}%</strong>
              </label>
              <input id="bn-brightness" type="range" min="10" max="100" step="5" value="${initialBrightness}" style="width:100%;accent-color:var(--primary-red);" />
              <div style="font-size:0.78rem;color:var(--text-muted);">Recommended: <strong>30% – 55%</strong> for subtle, readable background brightness.</div>
            </div>
            <div class="form-group">
              <label class="form-label">Slide Order</label>
              <input id="bn-order" type="number" min="1" class="form-control" value="${escapeHtml(item.order ?? items.length + 1)}" />
            </div>
            <div class="form-group" style="justify-content:center;">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;cursor:pointer;">
                <input id="bn-pub" type="checkbox" ${item.published !== false ? "checked" : ""} /> Active in Slider
              </label>
            </div>
            <div class="form-group full">
              <button type="submit" id="bn-save-btn" class="btn btn-primary">Save Banner</button>
            </div>
          </form>
        `
      );

      const up = mountImageUploader(document.getElementById("bn-upload-mount"), {
        folder: "banners",
        initialUrl: item.imageUrl || "",
        initialPublicId: item.imagePublicId || "",
        label: "Banner Image *",
        recommendedSize: "1600 × 650 px (Wide Landscape JPG/WebP)"
      });

      const brightSlider = document.getElementById("bn-brightness");
      const brightLabel = document.getElementById("bn-bright-label");
      const syncPreviewBrightness = () => {
        const val = Number(brightSlider.value || 45);
        if (brightLabel) brightLabel.textContent = `${val}%`;
        const prevImg = document.querySelector("#bn-upload-mount .upload-preview");
        if (prevImg) prevImg.style.filter = `brightness(${(val / 100).toFixed(2)})`;
      };
      syncPreviewBrightness();
      brightSlider?.addEventListener("input", syncPreviewBrightness);

      document.getElementById("banner-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const img = up.getValues();
        if (!img.url) {
          showToast("Please upload or paste a Banner Image.", "error");
          return;
        }
        const brightness = Math.min(100, Math.max(10, Number(brightSlider.value || 45)));
        const btn = document.getElementById("bn-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "banners",
            item.id || null,
            {
              title: "",
              subtitle: "",
              description: "",
              buttonText: "",
              buttonUrl: "",
              brightness,
              order: Math.max(1, Number(document.getElementById("bn-order").value || 1)),
              published: document.getElementById("bn-pub").checked,
              imageUrl: img.url,
              imagePublicId: img.publicId
            },
            `Saved banner (brightness ${brightness}%)`
          );
          closeModal();
          showToast("Banner saved.", "success");
          renderBannersModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-banner-btn")?.addEventListener("click", () => openBannerForm());
    container.querySelectorAll(".edit-btn").forEach((btn) => {
      btn.addEventListener("click", () => openBannerForm(items.find((x) => x.id === btn.dataset.id)));
    });
    container.querySelectorAll(".del-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const target = items.find((x) => x.id === btn.dataset.id);
        if (!target) return;
        const ok = await confirmAction({
          title: "Delete Banner",
          message: `Delete banner "${target.title}"?`,
          confirmText: "Delete"
        });
        if (!ok) return;
        try {
          await deleteEntity("banners", target.id, `Deleted banner: ${target.title}`, target.imagePublicId);
          showToast("Banner deleted.", "success");
          renderBannersModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   3. COURSES
   ========================================================================== */
export async function renderCoursesModule(container) {
  container.innerHTML = `<div class="panel">Loading courses...</div>`;
  try {
    const items = await fetchCollectionList("courses", { orderField: "order", orderDir: "asc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Courses Management (${items.length})</h2>
          <button type="button" id="add-course-btn" class="btn btn-primary">+ Create Course</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Course</th>
                      <th>Category</th>
                      <th>Duration / Fee</th>
                      <th>Admission</th>
                      <th>Status</th>
                      <th>Order</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map(
                        (c) => `
                      <tr>
                        <td>${c.imageUrl ? `<img src="${sanitizeUrl(c.imageUrl)}" class="thumb-sm" alt="" />` : "-"}</td>
                        <td>
                          <strong>${escapeHtml(c.name || "")}</strong>
                          ${c.featured ? `<span class="badge badge-gold">Featured</span>` : ""}
                          <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(c.fullName || "")}</div>
                        </td>
                        <td>${escapeHtml(c.category || "-")}</td>
                        <td>
                          <div>${escapeHtml(c.duration || "-")}</div>
                          <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(c.fee || "-")}</div>
                        </td>
                        <td><span class="badge ${c.admissionOpen !== false ? "badge-success" : "badge-warning"}">${escapeHtml(
                          c.admissionStatus || (c.admissionOpen !== false ? "Open" : "Closed")
                        )}</span></td>
                        <td><span class="badge ${c.published ? "badge-success" : "badge-danger"}">${
                          c.published ? "Published" : "Draft"
                        }</span></td>
                        <td>${escapeHtml(c.order ?? 1)}</td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(c.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(c.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No courses configured yet. Click "+ Create Course" to add ADCA, DCA, TALLY, Typing, Web Designing, or Programming courses.</div>`
        }
      </div>
    `;

    const openCourseForm = (c = {}) => {
      const catOptions = COURSE_CATEGORIES.map(
        (cat) => `<option value="${escapeHtml(cat)}" ${c.category === cat ? "selected" : ""}>${escapeHtml(cat)}</option>`
      ).join("");
      const syllabusText = Array.isArray(c.syllabus) ? c.syllabus.join("\n") : c.syllabus || "";

      openModal(
        c.id ? `Edit Course: ${c.name}` : "Create New Course",
        `
          <form id="course-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Course Short Name * (e.g. ADCA)</label>
              <input id="crs-name" class="form-control" value="${escapeHtml(c.name || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Course Full Name</label>
              <input id="crs-fullname" class="form-control" value="${escapeHtml(c.fullName || "")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Course Slug *</label>
              <input id="crs-slug" class="form-control" value="${escapeHtml(c.slug || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Course Category *</label>
              <select id="crs-cat" class="form-control">${catOptions}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Duration</label>
              <input id="crs-dur" class="form-control" placeholder="e.g. 12 Months" value="${escapeHtml(c.duration || "")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Course Fee</label>
              <input id="crs-fee" class="form-control" placeholder="Leave blank if contact required" value="${escapeHtml(c.fee || "")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Eligibility</label>
              <input id="crs-elig" class="form-control" placeholder="e.g. 10th / 12th Pass" value="${escapeHtml(c.eligibility || "")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Certificate Details</label>
              <input id="crs-cert" class="form-control" placeholder="ISO 9001:2015 Certified Diploma" value="${escapeHtml(c.certificateDetails || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Short Description</label>
              <input id="crs-short" class="form-control" value="${escapeHtml(c.shortDescription || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Full Description</label>
              <textarea id="crs-full" rows="3" class="form-control">${escapeHtml(c.fullDescription || "")}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">Syllabus Summary</label>
              <input id="crs-syl-sum" class="form-control" value="${escapeHtml(c.syllabusSummary || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Detailed Syllabus (One module/topic per line)</label>
              <textarea id="crs-syl" rows="4" class="form-control">${escapeHtml(syllabusText)}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Admission Status Label</label>
              <input id="crs-adm-label" class="form-control" value="${escapeHtml(c.admissionStatus || "Admissions Open")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Sort Order</label>
              <input id="crs-order" type="number" class="form-control" value="${escapeHtml(c.order ?? items.length + 1)}" />
            </div>
            <div class="form-group full" style="display:flex;flex-direction:row;flex-wrap:wrap;gap:1.25rem;">
              <label style="display:flex;align-items:center;gap:0.45rem;font-weight:700;">
                <input id="crs-open" type="checkbox" ${c.admissionOpen !== false ? "checked" : ""} /> Admissions Open
              </label>
              <label style="display:flex;align-items:center;gap:0.45rem;font-weight:700;">
                <input id="crs-feat" type="checkbox" ${c.featured ? "checked" : ""} /> Featured Course
              </label>
              <label style="display:flex;align-items:center;gap:0.45rem;font-weight:700;">
                <input id="crs-pub" type="checkbox" ${c.published !== false ? "checked" : ""} /> Published on Website
              </label>
            </div>
            <div class="form-group full" id="crs-upload-mount"></div>
            <div class="form-group full">
              <button type="submit" id="crs-save-btn" class="btn btn-primary">Save Course</button>
            </div>
          </form>
        `
      );

      const nameInput = document.getElementById("crs-name");
      const slugInput = document.getElementById("crs-slug");
      if (!c.id) {
        nameInput?.addEventListener("input", () => {
          slugInput.value = slugify(nameInput.value);
        });
      }

      const up = mountImageUploader(document.getElementById("crs-upload-mount"), {
        folder: "courses",
        initialUrl: c.imageUrl || "",
        initialPublicId: c.imagePublicId || "",
        label: "Course Thumbnail Image",
        recommendedSize: "1280 × 720 px (16:9 Landscape JPG/WebP)"
      });

      document.getElementById("course-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        const slug = slugify(slugInput.value || name);
        if (!name || !slug) {
          showToast("Course Name and Slug are required.", "error");
          return;
        }
        const img = up.getValues();
        const syllabusArr = document
          .getElementById("crs-syl")
          .value.split("\n")
          .map((x) => x.trim())
          .filter(Boolean);

        const btn = document.getElementById("crs-save-btn");
        setBtnLoading(btn, true, "Saving Course...");
        try {
          await saveEntity(
            "courses",
            c.id || null,
            {
              name,
              fullName: document.getElementById("crs-fullname").value.trim() || name,
              slug,
              category: document.getElementById("crs-cat").value,
              duration: document.getElementById("crs-dur").value.trim(),
              fee: document.getElementById("crs-fee").value.trim(),
              eligibility: document.getElementById("crs-elig").value.trim(),
              certificateDetails: document.getElementById("crs-cert").value.trim(),
              shortDescription: document.getElementById("crs-short").value.trim(),
              fullDescription: document.getElementById("crs-full").value.trim(),
              syllabusSummary: document.getElementById("crs-syl-sum").value.trim(),
              syllabus: syllabusArr,
              admissionStatus: document.getElementById("crs-adm-label").value.trim(),
              admissionOpen: document.getElementById("crs-open").checked,
              featured: document.getElementById("crs-feat").checked,
              published: document.getElementById("crs-pub").checked,
              order: Number(document.getElementById("crs-order").value || 1),
              imageUrl: img.url,
              imagePublicId: img.publicId
            },
            `Saved course: ${name}`
          );
          closeModal();
          showToast("Course saved successfully.", "success");
          renderCoursesModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-course-btn")?.addEventListener("click", () => openCourseForm());
    container.querySelectorAll(".edit-btn").forEach((btn) => {
      btn.addEventListener("click", () => openCourseForm(items.find((x) => x.id === btn.dataset.id)));
    });
    container.querySelectorAll(".del-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const target = items.find((x) => x.id === btn.dataset.id);
        if (!target) return;
        const ok = await confirmAction({
          title: "Delete Course",
          message: `Are you sure you want to delete course "${target.name}"?`,
          confirmText: "Delete"
        });
        if (!ok) return;
        try {
          await deleteEntity("courses", target.id, `Deleted course: ${target.name}`, target.imagePublicId);
          showToast("Course deleted.", "success");
          renderCoursesModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   4. PROGRAMMING LANGUAGES
   ========================================================================== */
export async function renderProgrammingModule(container) {
  container.innerHTML = `<div class="panel">Loading programming languages...</div>`;
  try {
    const items = await fetchCollectionList("programmingLanguages", { orderField: "order", orderDir: "asc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Programming Languages (${items.length})</h2>
          <button type="button" id="add-prog-btn" class="btn btn-primary">+ Add Language</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead>
                    <tr><th>Logo</th><th>Language</th><th>Introduction</th><th>Order</th><th>Status</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    ${items
                      .map(
                        (p) => `
                      <tr>
                        <td>${p.imageUrl ? `<img src="${sanitizeUrl(p.imageUrl)}" class="thumb-sm" alt="" />` : "-"}</td>
                        <td><strong>${escapeHtml(p.name)}</strong></td>
                        <td>${escapeHtml(p.introduction || "-")}</td>
                        <td>${escapeHtml(p.order ?? 1)}</td>
                        <td><span class="badge ${p.published ? "badge-success" : "badge-warning"}">${
                          p.published ? "Enabled" : "Disabled"
                        }</span></td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(p.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(p.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No programming languages added yet (C, C++, Python, Java, JavaScript, PHP).</div>`
        }
      </div>
    `;

    const openForm = (item = {}) => {
      const topicsText = Array.isArray(item.topics) ? item.topics.join("\n") : "";
      openModal(
        item.id ? `Edit ${item.name}` : "Add Programming Language",
        `
          <form id="prog-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Language Name *</label>
              <input id="pr-name" class="form-control" placeholder="e.g. Python" value="${escapeHtml(item.name || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Sort Order</label>
              <input id="pr-order" type="number" class="form-control" value="${escapeHtml(item.order ?? items.length + 1)}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Short Introduction</label>
              <input id="pr-intro" class="form-control" value="${escapeHtml(item.introduction || "")}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Description</label>
              <textarea id="pr-desc" rows="3" class="form-control">${escapeHtml(item.description || "")}</textarea>
            </div>
            <div class="form-group full">
              <label class="form-label">Key Topics (One per line)</label>
              <textarea id="pr-topics" rows="3" class="form-control">${escapeHtml(topicsText)}</textarea>
            </div>
            <div class="form-group full">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <input id="pr-pub" type="checkbox" ${item.published !== false ? "checked" : ""} /> Enabled on Website
              </label>
            </div>
            <div class="form-group full" id="pr-upload-mount"></div>
            <div class="form-group full">
              <button type="submit" id="pr-save-btn" class="btn btn-primary">Save Language</button>
            </div>
          </form>
        `
      );
      const up = mountImageUploader(document.getElementById("pr-upload-mount"), {
        folder: "programming",
        initialUrl: item.imageUrl || "",
        initialPublicId: item.imagePublicId || "",
        label: "Language Logo / Image",
        recommendedSize: "256 × 256 px (Square PNG/SVG/WebP)"
      });

      document.getElementById("prog-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("pr-name").value.trim();
        if (!name) {
          showToast("Language name is required.", "error");
          return;
        }
        const img = up.getValues();
        const btn = document.getElementById("pr-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "programmingLanguages",
            item.id || null,
            {
              name,
              introduction: document.getElementById("pr-intro").value.trim(),
              description: document.getElementById("pr-desc").value.trim(),
              topics: document
                .getElementById("pr-topics")
                .value.split("\n")
                .map((t) => t.trim())
                .filter(Boolean),
              order: Number(document.getElementById("pr-order").value || 1),
              published: document.getElementById("pr-pub").checked,
              imageUrl: img.url,
              imagePublicId: img.publicId
            },
            `Saved programming language: ${name}`
          );
          closeModal();
          showToast("Programming language saved.", "success");
          renderProgrammingModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-prog-btn")?.addEventListener("click", () => openForm());
    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Language", message: `Delete "${target.name}"?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("programmingLanguages", target.id, `Deleted language: ${target.name}`, target.imagePublicId);
          showToast("Deleted.", "success");
          renderProgrammingModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   5. FACILITIES
   ========================================================================== */
export async function renderFacilitiesModule(container) {
  container.innerHTML = `<div class="panel">Loading facilities...</div>`;
  try {
    const items = await fetchCollectionList("facilities", { orderField: "order", orderDir: "asc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Facilities Management (${items.length})</h2>
          <button type="button" id="add-fac-btn" class="btn btn-primary">+ Add Facility</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead><tr><th>Image</th><th>Title</th><th>Description</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${items
                      .map(
                        (f) => `
                      <tr>
                        <td>${f.imageUrl ? `<img src="${sanitizeUrl(f.imageUrl)}" class="thumb-sm" alt="" />` : "-"}</td>
                        <td><strong>${escapeHtml(f.title || f.name)}</strong></td>
                        <td>${escapeHtml((f.description || "").slice(0, 90))}</td>
                        <td>${escapeHtml(f.order ?? 1)}</td>
                        <td><span class="badge ${f.published ? "badge-success" : "badge-warning"}">${
                          f.published ? "Enabled" : "Disabled"
                        }</span></td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(f.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(f.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No facilities configured yet.</div>`
        }
      </div>
    `;

    const openForm = (item = {}) => {
      openModal(
        item.id ? "Edit Facility" : "Add Facility",
        `
          <form id="fac-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Facility Title *</label>
              <input id="fc-title" class="form-control" value="${escapeHtml(item.title || item.name || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Sort Order</label>
              <input id="fc-order" type="number" class="form-control" value="${escapeHtml(item.order ?? items.length + 1)}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Description</label>
              <textarea id="fc-desc" rows="3" class="form-control">${escapeHtml(item.description || "")}</textarea>
            </div>
            <div class="form-group full">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <input id="fc-pub" type="checkbox" ${item.published !== false ? "checked" : ""} /> Enabled on Website
              </label>
            </div>
            <div class="form-group full" id="fc-upload-mount"></div>
            <div class="form-group full">
              <button type="submit" id="fc-save-btn" class="btn btn-primary">Save Facility</button>
            </div>
          </form>
        `
      );
      const up = mountImageUploader(document.getElementById("fc-upload-mount"), {
        folder: "facilities",
        initialUrl: item.imageUrl || "",
        initialPublicId: item.imagePublicId || "",
        label: "Facility Image (Optional)",
        recommendedSize: "800 × 500 px (16:10 Landscape JPG/WebP)"
      });

      document.getElementById("fac-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = document.getElementById("fc-title").value.trim();
        if (!title) return showToast("Title is required.", "error");
        const img = up.getValues();
        const btn = document.getElementById("fc-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "facilities",
            item.id || null,
            {
              title,
              description: document.getElementById("fc-desc").value.trim(),
              order: Number(document.getElementById("fc-order").value || 1),
              published: document.getElementById("fc-pub").checked,
              imageUrl: img.url,
              imagePublicId: img.publicId
            },
            `Saved facility: ${title}`
          );
          closeModal();
          showToast("Facility saved.", "success");
          renderFacilitiesModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-fac-btn")?.addEventListener("click", () => openForm());
    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Facility", message: `Delete "${target.title}"?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("facilities", target.id, `Deleted facility: ${target.title}`, target.imagePublicId);
          showToast("Deleted.", "success");
          renderFacilitiesModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   6. GALLERY MANAGEMENT (Photos + Videos, Custom Categories & Dual Ordering)
   ========================================================================== */
export async function renderGalleryModule(container) {
  let items = [];
  let customCategories = [...GALLERY_CATEGORIES];
  let activeCatFilter = "All";
  let activeTypeFilter = "all"; // "all" | "photo" | "video"

  async function load() {
    container.innerHTML = `<div class="panel">Loading gallery &amp; categories...</div>`;
    try {
      const [fetchedItems, siteSettings] = await Promise.all([
        fetchCollectionList("gallery", { orderField: "order", orderDir: "asc", maxItems: 200 }),
        fetchSiteSettings()
      ]);
      items = fetchedItems;
      if (Array.isArray(siteSettings?.galleryCategories) && siteSettings.galleryCategories.length) {
        customCategories = siteSettings.galleryCategories.map((c) => String(c || "").trim()).filter(Boolean);
      } else {
        customCategories = [...GALLERY_CATEGORIES];
      }
      render();
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
    }
  }

  const getAllKnownCategories = () => {
    const seen = new Set();
    const list = [];
    const push = (c) => {
      const clean = String(c || "").trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        list.push(clean);
      }
    };
    customCategories.forEach(push);
    items.forEach((x) => push(x.category));
    return list;
  };

  const catOptions = (sel = "") => {
    const list = getAllKnownCategories();
    const fallback = sel || list[0] || "Institute";
    return list
      .map(
        (cat) =>
          `<option value="${escapeHtml(cat)}" ${
            fallback.toLowerCase() === cat.toLowerCase() ? "selected" : ""
          }>${escapeHtml(cat)}</option>`
      )
      .join("");
  };

  function render() {
    const allCats = getAllKnownCategories();
    const isAllCat = activeCatFilter === "All";
    const visible = items
      .filter((g) => {
        const catOk = isAllCat || String(g.category || "Other").toLowerCase() === activeCatFilter.toLowerCase();
        const mType = g.mediaType === "video" ? "video" : "photo";
        const typeOk = activeTypeFilter === "all" || mType === activeTypeFilter;
        return catOk && typeOk;
      })
      .sort((a, b) => {
        const typeA = a.mediaType === "video" ? 1 : 0;
        const typeB = b.mediaType === "video" ? 1 : 0;
        if (typeA !== typeB) return typeA - typeB; // Photos first, then Videos
        const ao = isAllCat ? Number(a.order ?? 9999) : Number(a.categoryOrder ?? a.order ?? 9999);
        const bo = isAllCat ? Number(b.order ?? 9999) : Number(b.categoryOrder ?? b.order ?? 9999);
        return ao - bo;
      });

    const photoCount = items.filter((g) => g.mediaType !== "video").length;
    const videoCount = items.filter((g) => g.mediaType === "video").length;

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Gallery &amp; Video Management (${photoCount} Photos, ${videoCount} Videos)</h2>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" id="manage-gal-cats-btn" class="btn btn-outline">Manage Categories (${customCategories.length})</button>
            <button type="button" id="multi-gal-btn" class="btn btn-gold">+ Upload Multiple Photos</button>
            <button type="button" id="add-gal-btn" class="btn btn-primary">+ Add Photo</button>
            <button type="button" id="add-vid-btn" class="btn btn-primary">+ Add Video</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-filters" style="align-items:center;flex-wrap:wrap;">
            <label for="gal-cat-filter" style="font-size:0.84rem;font-weight:700;color:var(--dark-red);">Category:</label>
            <select id="gal-cat-filter" class="form-control" style="max-width:210px;">
              <option value="All" ${isAllCat ? "selected" : ""}>All Categories (All Tab Order)</option>
              ${allCats
                .map(
                  (cat) => `<option value="${escapeHtml(cat)}" ${activeCatFilter === cat ? "selected" : ""}>${escapeHtml(cat)}</option>`
                )
                .join("")}
            </select>

            <label for="gal-type-filter" style="font-size:0.84rem;font-weight:700;color:var(--dark-red);">Type:</label>
            <select id="gal-type-filter" class="form-control" style="max-width:155px;">
              <option value="all" ${activeTypeFilter === "all" ? "selected" : ""}>Photos &amp; Videos</option>
              <option value="photo" ${activeTypeFilter === "photo" ? "selected" : ""}>Photos Only</option>
              <option value="video" ${activeTypeFilter === "video" ? "selected" : ""}>Videos Only</option>
            </select>

            <span style="font-size:0.78rem;color:var(--text-muted);">
              Website renders <strong>Photos first</strong> and <strong>Videos below</strong>, filtered cleanly by category buttons with <strong>no text overlay</strong>.
            </span>
          </div>
        </div>

        ${
          visible.length
            ? `<div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Preview</th>
                      <th>Category</th>
                      <th>All Tab #</th>
                      <th>Category Tab #</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${visible
                      .map((g) => {
                        const isVid = g.mediaType === "video";
                        const previewHtml = isVid
                          ? g.imageUrl
                            ? `<img src="${sanitizeUrl(g.imageUrl)}" class="thumb-sm" alt="Video Poster" />`
                            : /youtube\.com|youtu\.be/i.test(g.videoUrl || "")
                            ? `<span class="badge badge-info">YouTube Video</span>`
                            : `<video src="${sanitizeUrl(g.videoUrl)}" class="thumb-sm" muted preload="metadata" style="object-fit:cover;"></video>`
                          : g.imageUrl
                          ? `<img src="${sanitizeUrl(g.imageUrl)}" class="thumb-sm" alt="" />`
                          : "-";
                        return `
                      <tr>
                        <td><span class="badge ${isVid ? "badge-info" : "badge-gray"}">${isVid ? "Video" : "Photo"}</span></td>
                        <td>${previewHtml}</td>
                        <td><span class="badge badge-gold">${escapeHtml(g.category || "Other")}</span></td>
                        <td>
                          <input type="number" min="1" class="form-control gal-inline-order" data-id="${escapeHtml(g.id)}" data-field="order" value="${escapeHtml(g.order ?? 1)}" style="width:74px;padding:0.35rem 0.5rem;" />
                        </td>
                        <td>
                          <input type="number" min="1" class="form-control gal-inline-order" data-id="${escapeHtml(g.id)}" data-field="categoryOrder" value="${escapeHtml(g.categoryOrder ?? g.order ?? 1)}" style="width:74px;padding:0.35rem 0.5rem;" />
                        </td>
                        <td><span class="badge ${g.published ? "badge-success" : "badge-warning"}">${
                          g.published ? "Published" : "Hidden"
                        }</span></td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(g.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(g.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No gallery photos or videos match this filter.</div>`
        }
      </div>
    `;

    document.getElementById("gal-cat-filter")?.addEventListener("change", (e) => {
      activeCatFilter = e.target.value;
      render();
    });

    document.getElementById("gal-type-filter")?.addEventListener("change", (e) => {
      activeTypeFilter = e.target.value;
      render();
    });

    container.querySelectorAll(".gal-inline-order").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const id = inp.dataset.id;
        const field = inp.dataset.field;
        const val = Math.max(1, Number(inp.value || 1));
        const target = items.find((x) => x.id === id);
        if (!target) return;
        target[field] = val;
        try {
          await saveEntity("gallery", id, { [field]: val }, `Updated gallery ${field}=${val}`);
          showToast(`Position updated (#${val}).`, "success");
          render();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      });
    });

    // Manage Custom Gallery Categories Modal
    document.getElementById("manage-gal-cats-btn")?.addEventListener("click", () => {
      let draftCats = [...customCategories];
      openModal(
        "Manage Custom Gallery Categories",
        `
          <form id="gal-cats-form" style="display:grid;gap:0.9rem;">
            <p class="form-help" style="margin:0;">
              Add, rename, reorder, or remove categories. These buttons appear cleanly on the Website Gallery filter bar.
            </p>
            <div style="display:flex;gap:0.5rem;">
              <input id="new-gal-cat-inp" class="form-control" placeholder="Type new category name (e.g. Seminars, Awards)" />
              <button type="button" id="add-new-gal-cat-btn" class="btn btn-gold">+ Add</button>
            </div>
            <div id="gal-cats-list" style="display:grid;gap:0.5rem;max-height:310px;overflow-y:auto;"></div>
            <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
              <button type="submit" id="save-gal-cats-btn" class="btn btn-primary">Save Categories</button>
            </div>
          </form>
        `
      );

      const listMount = document.getElementById("gal-cats-list");
      const syncDomCats = () => {
        if (!listMount) return;
        draftCats = Array.from(listMount.querySelectorAll(".gc-name-inp"))
          .map((inp) => inp.value.trim())
          .filter(Boolean);
      };

      const renderCatsDraft = () => {
        if (!listMount) return;
        if (!draftCats.length) {
          listMount.innerHTML = `<div class="empty-state" style="padding:0.85rem;">Add at least one category above.</div>`;
          return;
        }
        listMount.innerHTML = draftCats
          .map(
            (c, idx) => `
            <div style="display:flex;align-items:center;gap:0.45rem;">
              <input class="form-control gc-name-inp" value="${escapeHtml(c)}" />
              <button type="button" class="btn btn-xs btn-outline gc-up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
              <button type="button" class="btn btn-xs btn-outline gc-down" data-idx="${idx}" ${idx === draftCats.length - 1 ? "disabled" : ""}>↓</button>
              <button type="button" class="btn btn-xs btn-danger gc-del" data-idx="${idx}">Delete</button>
            </div>
          `
          )
          .join("");

        listMount.querySelectorAll(".gc-up").forEach((b) =>
          b.addEventListener("click", () => {
            syncDomCats();
            const i = Number(b.dataset.idx);
            if (i > 0) {
              [draftCats[i - 1], draftCats[i]] = [draftCats[i], draftCats[i - 1]];
              renderCatsDraft();
            }
          })
        );
        listMount.querySelectorAll(".gc-down").forEach((b) =>
          b.addEventListener("click", () => {
            syncDomCats();
            const i = Number(b.dataset.idx);
            if (i < draftCats.length - 1) {
              [draftCats[i + 1], draftCats[i]] = [draftCats[i], draftCats[i + 1]];
              renderCatsDraft();
            }
          })
        );
        listMount.querySelectorAll(".gc-del").forEach((b) =>
          b.addEventListener("click", () => {
            syncDomCats();
            draftCats.splice(Number(b.dataset.idx), 1);
            renderCatsDraft();
          })
        );
      };

      renderCatsDraft();

      document.getElementById("add-new-gal-cat-btn")?.addEventListener("click", () => {
        const inp = document.getElementById("new-gal-cat-inp");
        const val = inp?.value.trim();
        if (!val) return;
        syncDomCats();
        if (!draftCats.some((x) => x.toLowerCase() === val.toLowerCase())) {
          draftCats.push(val);
        }
        inp.value = "";
        renderCatsDraft();
      });

      document.getElementById("gal-cats-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        syncDomCats();
        if (!draftCats.length) return showToast("Keep at least one gallery category.", "error");
        const btn = document.getElementById("save-gal-cats-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveSiteSettings({ galleryCategories: draftCats }, "Updated custom gallery categories");
          customCategories = [...draftCats];
          closeModal();
          showToast("Gallery categories saved.", "success");
          render();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    });

    // Multi-photo uploader
    document.getElementById("multi-gal-btn")?.addEventListener("click", () => {
      openModal(
        "Upload Multiple Gallery Photos",
        `
          <form id="multi-gal-form" class="form-grid">
            <div class="form-group">
              <label class="form-label">Category *</label>
              <select id="mg-cat" class="form-control">${catOptions(activeCatFilter !== "All" ? activeCatFilter : customCategories[0])}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Starting Position # (All Tab)</label>
              <input id="mg-start-order" type="number" min="1" class="form-control" value="${items.length + 1}" />
            </div>
            <div class="form-group">
              <label class="form-label">Select Multiple Photos (Recommended: 1200 × 800 px, max 5 MB each) *</label>
              <input id="mg-files" type="file" multiple accept="image/jpeg,image/png,image/webp" class="form-control" required />
            </div>
            <div id="mg-progress-area" class="hidden">
              <div class="progress-track"><div id="mg-progress-fill" class="progress-fill"></div></div>
              <div id="mg-status" style="font-size:0.82rem;margin-top:0.35rem;color:var(--text-muted);"></div>
            </div>
            <div class="form-group">
              <button type="submit" id="mg-submit-btn" class="btn btn-primary">Upload All Photos</button>
            </div>
          </form>
        `
      );

      document.getElementById("multi-gal-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const files = Array.from(document.getElementById("mg-files").files || []);
        if (!files.length) return showToast("Select at least one image.", "error");

        const category = document.getElementById("mg-cat").value;
        const progArea = document.getElementById("mg-progress-area");
        const fill = document.getElementById("mg-progress-fill");
        const statusEl = document.getElementById("mg-status");
        const btn = document.getElementById("mg-submit-btn");

        progArea.classList.remove("hidden");
        setBtnLoading(btn, true, `Uploading 0/${files.length}...`);

        let nextOrder = Math.max(1, Number(document.getElementById("mg-start-order").value || items.length + 1));
        const catCount = items.filter((x) => x.category === category).length;
        let nextCatOrder = catCount + 1;
        let uploadedCount = 0;

        try {
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            statusEl.textContent = `Uploading ${i + 1} of ${files.length}: ${file.name}`;
            const res = await uploadImageToCloudinary(file, "gallery", (pct) => {
              const overall = Math.round(((i + pct / 100) / files.length) * 100);
              fill.style.width = `${overall}%`;
            });
            await saveEntity(
              "gallery",
              null,
              {
                mediaType: "photo",
                caption: category,
                title: category,
                description: "",
                category,
                order: nextOrder++,
                categoryOrder: nextCatOrder++,
                published: true,
                imageUrl: res.url,
                imagePublicId: res.publicId
              },
              `Uploaded gallery photo (${category})`
            );
            uploadedCount++;
          }
          closeModal();
          showToast(`Uploaded ${uploadedCount} photos to ${category}.`, "success");
          load();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    });

    // Single Photo OR Video Modal
    const openMediaForm = (g = {}, forcedType = null) => {
      const mType = forcedType || (g.mediaType === "video" ? "video" : "photo");
      const isVid = mType === "video";
      const defCat = g.category || (activeCatFilter !== "All" ? activeCatFilter : customCategories[0] || "Institute");

      openModal(
        g.id ? `Edit Gallery ${isVid ? "Video" : "Photo"}` : `Add Gallery ${isVid ? "Video" : "Photo"}`,
        `
          <form id="gal-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Category *</label>
              <select id="gl-cat" class="form-control">${catOptions(defCat)}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Internal Note (Optional, hidden on card)</label>
              <input id="gl-cap" class="form-control" placeholder="Optional admin reference" value="${escapeHtml(g.caption || g.title || "")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Position # in "All" Tab</label>
              <input id="gl-order" type="number" min="1" class="form-control" value="${escapeHtml(g.order ?? items.length + 1)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Position # inside Category Tab</label>
              <input id="gl-cat-order" type="number" min="1" class="form-control" value="${escapeHtml(g.categoryOrder ?? g.order ?? 1)}" />
            </div>
            <div class="form-group full">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <input id="gl-pub" type="checkbox" ${g.published !== false ? "checked" : ""} /> Published on Website
              </label>
            </div>
            ${
              isVid
                ? `<div class="form-group full" id="gl-video-mount"></div>
                   <div class="form-group full" id="gl-upload-mount"></div>`
                : `<div class="form-group full" id="gl-upload-mount"></div>`
            }
            <div class="form-group full">
              <button type="submit" id="gl-save-btn" class="btn btn-primary">Save ${isVid ? "Video" : "Photo"}</button>
            </div>
          </form>
        `
      );

      const vidUp = isVid
        ? mountVideoUploader(document.getElementById("gl-video-mount"), {
            folder: "videos",
            initialUrl: g.videoUrl || "",
            initialPublicId: g.videoPublicId || "",
            label: "Gallery Video (Upload MP4/WebM or Paste YouTube Link) *",
            recommendedSize: "1280 × 720 px or 1920 × 1080 px (16:9 MP4/WebM, max 50 MB)"
          })
        : null;

      const imgUp = mountImageUploader(document.getElementById("gl-upload-mount"), {
        folder: "gallery",
        initialUrl: g.imageUrl || "",
        initialPublicId: g.imagePublicId || "",
        label: isVid ? "Video Poster Thumbnail (Optional)" : "Gallery Image *",
        recommendedSize: isVid ? "1280 × 720 px (16:9 Landscape JPG/WebP)" : "1200 × 800 px (3:2 Landscape JPG/WebP)"
      });

      document.getElementById("gal-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const category = document.getElementById("gl-cat").value;
        const caption = document.getElementById("gl-cap").value.trim() || category;
        const img = imgUp.getValues();
        const vid = vidUp ? vidUp.getValues() : { url: "", publicId: "" };

        if (isVid && !vid.url) return showToast("Please upload a video or paste a YouTube/Cloudinary video URL.", "error");
        if (!isVid && !img.url) return showToast("Gallery Image is required.", "error");

        const btn = document.getElementById("gl-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "gallery",
            g.id || null,
            {
              mediaType: isVid ? "video" : "photo",
              caption,
              title: caption,
              description: "",
              category,
              order: Math.max(1, Number(document.getElementById("gl-order").value || 1)),
              categoryOrder: Math.max(1, Number(document.getElementById("gl-cat-order").value || 1)),
              published: document.getElementById("gl-pub").checked,
              imageUrl: img.url,
              imagePublicId: img.publicId,
              videoUrl: vid.url,
              videoPublicId: vid.publicId
            },
            `Saved gallery ${isVid ? "video" : "photo"} (${category})`
          );
          closeModal();
          showToast(`Gallery ${isVid ? "video" : "photo"} saved.`, "success");
          load();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-gal-btn")?.addEventListener("click", () => openMediaForm({}, "photo"));
    document.getElementById("add-vid-btn")?.addEventListener("click", () => openMediaForm({}, "video"));
    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (target) openMediaForm(target);
      })
    );
    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        const isVid = target.mediaType === "video";
        if (!(await confirmAction({ title: `Delete ${isVid ? "Video" : "Photo"}`, message: `Delete this ${target.category || ""} gallery ${isVid ? "video" : "photo"}?`, confirmText: "Delete" }))) return;
        try {
          const publicIdToDestroy = isVid ? target.videoPublicId || target.imagePublicId : target.imagePublicId;
          const resType = isVid && target.videoPublicId ? "video" : "image";
          await deleteEntity("gallery", target.id, `Deleted gallery ${isVid ? "video" : "photo"} (${target.category})`, publicIdToDestroy, resType);
          showToast("Deleted.", "success");
          load();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  }

  await load();
}

/* ==========================================================================
   7. ANNOUNCEMENTS
   ========================================================================== */
export async function renderAnnouncementsModule(container) {
  container.innerHTML = `<div class="panel">Loading announcements...</div>`;
  try {
    const items = await fetchCollectionList("announcements", { orderField: "date", orderDir: "desc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Announcements Management (${items.length})</h2>
          <button type="button" id="add-ann-btn" class="btn btn-primary">+ Create Announcement</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead><tr><th>Title</th><th>Category</th><th>Priority</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${items
                      .map(
                        (a) => `
                      <tr>
                        <td><strong>${escapeHtml(a.title)}</strong></td>
                        <td><span class="badge badge-gold">${escapeHtml(a.category || "Notice")}</span></td>
                        <td>${escapeHtml(a.priority || "normal")}</td>
                        <td>${formatDateOnly(a.date || a.createdAt)}</td>
                        <td><span class="badge ${a.published ? "badge-success" : "badge-warning"}">${
                          a.published ? "Published" : "Unpublished"
                        }</span></td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(a.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(a.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No announcements created yet.</div>`
        }
      </div>
    `;

    const openForm = (a = {}) => {
      const catOpts = ANNOUNCEMENT_CATEGORIES.map(
        (c) => `<option value="${escapeHtml(c)}" ${a.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
      ).join("");
      const dateVal = typeof a.date === "string" ? a.date.slice(0, 10) : new Date().toISOString().slice(0, 10);

      openModal(
        a.id ? "Edit Announcement" : "Create Announcement",
        `
          <form id="ann-form" class="form-grid form-grid-2">
            <div class="form-group full">
              <label class="form-label">Title *</label>
              <input id="an-title" class="form-control" value="${escapeHtml(a.title || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select id="an-cat" class="form-control">${catOpts}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Priority</label>
              <select id="an-prio" class="form-control">
                <option value="normal" ${a.priority === "normal" ? "selected" : ""}>Normal</option>
                <option value="high" ${a.priority === "high" ? "selected" : ""}>High</option>
                <option value="low" ${a.priority === "low" ? "selected" : ""}>Low</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date</label>
              <input id="an-date" type="date" class="form-control" value="${escapeHtml(dateVal)}" />
            </div>
            <div class="form-group" style="justify-content:center;">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <input id="an-pub" type="checkbox" ${a.published !== false ? "checked" : ""} /> Published
              </label>
            </div>
            <div class="form-group full">
              <label class="form-label">Description *</label>
              <textarea id="an-desc" rows="3" class="form-control" required>${escapeHtml(a.description || "")}</textarea>
            </div>
            <div class="form-group full" id="an-upload-mount"></div>
            <div class="form-group full">
              <button type="submit" id="an-save-btn" class="btn btn-primary">Save Announcement</button>
            </div>
          </form>
        `
      );

      const up = mountImageUploader(document.getElementById("an-upload-mount"), {
        folder: "announcements",
        initialUrl: a.imageUrl || "",
        initialPublicId: a.imagePublicId || "",
        label: "Notice Image (Optional)",
        recommendedSize: "1200 × 800 px (Landscape or Poster JPG/PNG)"
      });

      document.getElementById("ann-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = document.getElementById("an-title").value.trim();
        const desc = document.getElementById("an-desc").value.trim();
        if (!title || !desc) return showToast("Title and Description are required.", "error");
        const img = up.getValues();
        const btn = document.getElementById("an-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "announcements",
            a.id || null,
            {
              title,
              description: desc,
              category: document.getElementById("an-cat").value,
              priority: document.getElementById("an-prio").value,
              date: document.getElementById("an-date").value,
              published: document.getElementById("an-pub").checked,
              imageUrl: img.url,
              imagePublicId: img.publicId
            },
            `Saved announcement: ${title}`
          );
          closeModal();
          showToast("Announcement saved.", "success");
          renderAnnouncementsModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-ann-btn")?.addEventListener("click", () => openForm());
    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Announcement", message: `Delete "${target.title}"?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("announcements", target.id, `Deleted announcement: ${target.title}`, target.imagePublicId);
          showToast("Deleted.", "success");
          renderAnnouncementsModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   8. SOCIAL MEDIA LINKS
   ========================================================================== */
export async function renderSocialMediaModule(container) {
  container.innerHTML = `<div class="panel">Loading social media links...</div>`;
  try {
    const items = await fetchCollectionList("socialLinks", { orderField: "order", orderDir: "asc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Social Media Links (${items.length})</h2>
          <button type="button" id="add-soc-btn" class="btn btn-primary">+ Add Social Link</button>
        </div>
        ${
          items.length
            ? `<div class="table-wrap">
                <table>
                  <thead><tr><th>Platform</th><th>Label</th><th>URL</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${items
                      .map(
                        (s) => `
                      <tr>
                        <td><strong>${escapeHtml(s.platform)}</strong></td>
                        <td>${escapeHtml(s.label || s.platform)}</td>
                        <td style="max-width:280px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.url)}</td>
                        <td>${escapeHtml(s.order ?? 1)}</td>
                        <td><span class="badge ${s.published ? "badge-success" : "badge-warning"}">${
                          s.published ? "Enabled" : "Disabled"
                        }</span></td>
                        <td>
                          <div style="display:flex;gap:0.4rem;">
                            <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(s.id)}">Edit</button>
                            <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(s.id)}">Delete</button>
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-box">No social media links configured yet (Facebook, Instagram, YouTube, WhatsApp).</div>`
        }
      </div>
    `;

    const openForm = (s = {}) => {
      const platforms = ["Facebook", "Instagram", "YouTube", "WhatsApp", "LinkedIn", "Telegram"];
      openModal(
        s.id ? "Edit Social Link" : "Add Social Media Link",
        `
          <form id="soc-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Platform *</label>
              <select id="sc-plat" class="form-control">
                ${platforms
                  .map((p) => `<option value="${p}" ${s.platform === p ? "selected" : ""}>${p}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Display Label *</label>
              <input id="sc-label" class="form-control" value="${escapeHtml(s.label || "")}" required />
            </div>
            <div class="form-group full">
              <label class="form-label">Profile / Channel URL *</label>
              <input id="sc-url" type="url" class="form-control" placeholder="https://..." value="${escapeHtml(s.url || "")}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Sort Order</label>
              <input id="sc-order" type="number" class="form-control" value="${escapeHtml(s.order ?? items.length + 1)}" />
            </div>
            <div class="form-group" style="justify-content:center;">
              <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <input id="sc-pub" type="checkbox" ${s.published !== false ? "checked" : ""} /> Enabled on Public Website
              </label>
            </div>
            <div class="form-group full" id="sc-icon-mount"></div>
            <div class="form-group full">
              <button type="submit" id="sc-save-btn" class="btn btn-primary">Save Social Link</button>
            </div>
          </form>
        `
      );

      const scIconUp = mountImageUploader(document.getElementById("sc-icon-mount"), {
        folder: "icons",
        initialUrl: s.iconUrl || "",
        initialPublicId: s.iconPublicId || "",
        label: "Custom Platform Icon (Optional)",
        recommendedSize: "64 × 64 px (Square PNG/SVG/WebP, transparent bg)"
      });

      document.getElementById("soc-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const url = document.getElementById("sc-url").value.trim();
        const label = document.getElementById("sc-label").value.trim();
        if (!url || !label) return showToast("Label and URL are required.", "error");
        const iconData = scIconUp.getValues();
        const btn = document.getElementById("sc-save-btn");
        setBtnLoading(btn, true, "Saving...");
        try {
          await saveEntity(
            "socialLinks",
            s.id || null,
            {
              platform: document.getElementById("sc-plat").value,
              label,
              url,
              iconUrl: iconData.url,
              iconPublicId: iconData.publicId,
              order: Number(document.getElementById("sc-order").value || 1),
              published: document.getElementById("sc-pub").checked
            },
            `Saved social link: ${label}`
          );
          closeModal();
          showToast("Social link saved.", "success");
          renderSocialMediaModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    };

    document.getElementById("add-soc-btn")?.addEventListener("click", () => openForm());
    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Social Link", message: `Remove "${target.label}"?`, confirmText: "Remove" }))) return;
        try {
          await deleteEntity("socialLinks", target.id, `Deleted social link: ${target.label}`);
          showToast("Removed.", "success");
          renderSocialMediaModule(container);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   FOUNDER & CHAIRMAN PROFILE MODULE
   ========================================================================== */
export async function renderFounderModule(container) {
  container.innerHTML = `<div class="empty-state">Loading Founder & Chairman profile...</div>`;
  try {
    const s = await fetchSiteSettings();
    const initialCustomFields =
      Array.isArray(s.directorCustomFields) && s.directorCustomFields.length
        ? s.directorCustomFields
        : [
            { label: "Qualification", value: s.directorQualification || "Master of Computer Application" },
            { label: "Profession", value: s.directorProfession || "Software Developer" },
            ...(s.directorExperience ? [{ label: "Experience", value: s.directorExperience }] : []),
            { label: "Accreditation", value: s.certification || "AN ISO 9001:2015 Certified" }
          ];

    let customFields = initialCustomFields.map((item) => ({
      label: String(item?.label || ""),
      value: String(item?.value || ""),
      iconUrl: String(item?.iconUrl || ""),
      iconPublicId: String(item?.iconPublicId || "")
    }));

    container.innerHTML = `
      <form id="founder-module-form" style="display:grid;gap:1.25rem;">
        <div class="admin-card">
          <div class="admin-card-head">
            <div>
              <h2>Founder &amp; Chairman Profile</h2>
              <p class="form-help" style="margin:0.2rem 0 0;">
                Dedicated control for the Founder &amp; Chairman card on Homepage and the full Founder page (<code>director.html</code>).
              </p>
            </div>
            <button type="submit" id="save-founder-top-btn" class="btn btn-primary btn-sm">Save Founder Profile</button>
          </div>

          <div class="form-grid form-grid-2">
            <div class="form-group full" id="fn-upload-mount"></div>

            <div class="form-group">
              <label class="form-label">Display Role / Title</label>
              <input id="fn-role" class="form-control" value="${escapeHtml(s.founderRoleLabel || "Founder & Chairman")}" placeholder="e.g. Founder & Chairman" />
            </div>
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input id="fn-name" class="form-control" value="${escapeHtml(s.directorName || "Rahul Kumar")}" required />
            </div>

            <div class="form-group">
              <label class="form-label">Primary Qualification</label>
              <input id="fn-qual" class="form-control" value="${escapeHtml(s.directorQualification || "Master of Computer Application")}" />
            </div>
            <div class="form-group">
              <label class="form-label">Primary Profession</label>
              <input id="fn-prof" class="form-control" value="${escapeHtml(s.directorProfession || "Software Developer")}" />
            </div>

            <div class="form-group">
              <label class="form-label">Experience Summary</label>
              <input id="fn-exp" class="form-control" value="${escapeHtml(s.directorExperience || "")}" placeholder="e.g. 8+ Years in Teaching & Software Development" />
            </div>
            <div class="form-group">
              <label class="form-label">Direct Contact Phone</label>
              <input id="fn-phone" class="form-control" value="${escapeHtml(s.directorPhone || s.phone || "9525969744")}" />
            </div>

            <div class="form-group full">
              <label class="form-label">Expertise Tags (comma-separated)</label>
              <input id="fn-expertise" class="form-control" value="${escapeHtml(Array.isArray(s.directorExpertise) ? s.directorExpertise.join(", ") : "")}" placeholder="Software Development, C, C++, Python & Java, Web Designing, Career Mentorship" />
            </div>

            <div class="form-group full">
              <label class="form-label">Founder Quote / Short Message</label>
              <textarea id="fn-msg" rows="2" class="form-control">${escapeHtml(s.directorMessage || "")}</textarea>
            </div>

            <div class="form-group full">
              <label class="form-label">Detailed Founder Biography (shown on Founder Page)</label>
              <textarea id="fn-bio" rows="4" class="form-control">${escapeHtml(s.directorFullBio || "")}</textarea>
            </div>
          </div>
        </div>

        <div class="admin-card">
          <div class="admin-card-head">
            <div>
              <h2>Custom Profile &amp; Education Fields</h2>
              <p class="form-help" style="margin:0.2rem 0 0;">
                Add, edit, or remove any custom rows (Education, Degrees, Awards, Certifications, etc.) displayed inside the Founder &amp; Chairman card.
              </p>
            </div>
            <button type="button" id="add-fn-field-btn" class="btn btn-gold btn-sm">+ Add Custom Field</button>
          </div>

          <div id="fn-custom-fields-list" style="display:grid;gap:0.75rem;"></div>

          <div style="display:flex;justify-content:flex-end;margin-top:1.1rem;">
            <button type="submit" id="save-founder-btn" class="btn btn-primary">Save Founder &amp; Chairman Settings</button>
          </div>
        </div>
      </form>
    `;

    const photoUp = mountImageUploader(document.getElementById("fn-upload-mount"), {
      folder: "director",
      initialUrl: s.directorPhotoUrl || "",
      initialPublicId: s.directorPhotoPublicId || "",
      label: "Founder & Chairman Portrait Photo",
      recommendedSize: "600 × 650 px (Portrait JPG/PNG, clear headroom)"
    });

    const listEl = document.getElementById("fn-custom-fields-list");
    let fieldIconUploaders = [];

    const syncCustomFieldDomToArray = () => {
      if (!listEl) return;
      const rows = Array.from(listEl.querySelectorAll("[data-fn-row]"));
      customFields = rows.map((row, idx) => {
        const iconData = fieldIconUploaders[idx]?.getValues?.() || { url: "", publicId: "" };
        return {
          label: row.querySelector(".fn-cf-label")?.value || "",
          value: row.querySelector(".fn-cf-value")?.value || "",
          iconUrl: iconData.url || "",
          iconPublicId: iconData.publicId || ""
        };
      });
    };

    const renderCustomFieldsRows = () => {
      if (!listEl) return;
      fieldIconUploaders = [];
      if (!customFields.length) {
        listEl.innerHTML = `<div class="empty-state" style="padding:1rem;">No custom rows yet. Click "+ Add Custom Field" to add Education, Experience, Achievement, or Campus details.</div>`;
        return;
      }
      listEl.innerHTML = customFields
        .map(
          (item, idx) => `
          <div data-fn-row="${idx}" style="display:grid;gap:0.75rem;padding:0.85rem;border:1px solid var(--admin-border);border-radius:10px;background:#fff;">
            <div style="display:grid;grid-template-columns:1fr 1.6fr auto;gap:0.65rem;align-items:end;">
              <div>
                <label class="form-label" style="font-size:0.75rem;">Field Label</label>
                <input class="form-control fn-cf-label" value="${escapeHtml(item.label)}" placeholder="e.g. Experience / Qualification" />
              </div>
              <div>
                <label class="form-label" style="font-size:0.75rem;">Field Value</label>
                <input class="form-control fn-cf-value" value="${escapeHtml(item.value)}" placeholder="e.g. 8+ Years / MCA" />
              </div>
              <div style="display:flex;gap:0.35rem;">
                <button type="button" class="btn btn-outline btn-xs fn-move-up" data-idx="${idx}" title="Move Up" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="btn btn-outline btn-xs fn-move-down" data-idx="${idx}" title="Move Down" ${idx === customFields.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="btn btn-danger btn-xs fn-del-row" data-idx="${idx}">Remove</button>
              </div>
            </div>
            <div id="fn-cf-icon-${idx}"></div>
          </div>
        `
        )
        .join("");

      customFields.forEach((item, idx) => {
        const up = mountImageUploader(document.getElementById(`fn-cf-icon-${idx}`), {
          folder: "icons",
          initialUrl: item.iconUrl || "",
          initialPublicId: item.iconPublicId || "",
          label: `Custom Icon for "${item.label || `Row ${idx + 1}`}" (Optional)`,
          recommendedSize: "64 × 64 px (Square PNG/SVG/WebP, transparent bg)"
        });
        fieldIconUploaders.push(up);
      });

      listEl.querySelectorAll(".fn-move-up").forEach((btn) =>
        btn.addEventListener("click", () => {
          syncCustomFieldDomToArray();
          const idx = Number(btn.dataset.idx);
          if (idx > 0) {
            [customFields[idx - 1], customFields[idx]] = [customFields[idx], customFields[idx - 1]];
            renderCustomFieldsRows();
          }
        })
      );

      listEl.querySelectorAll(".fn-move-down").forEach((btn) =>
        btn.addEventListener("click", () => {
          syncCustomFieldDomToArray();
          const idx = Number(btn.dataset.idx);
          if (idx < customFields.length - 1) {
            [customFields[idx + 1], customFields[idx]] = [customFields[idx], customFields[idx + 1]];
            renderCustomFieldsRows();
          }
        })
      );

      listEl.querySelectorAll(".fn-del-row").forEach((btn) =>
        btn.addEventListener("click", () => {
          syncCustomFieldDomToArray();
          const idx = Number(btn.dataset.idx);
          customFields.splice(idx, 1);
          renderCustomFieldsRows();
        })
      );
    };

    renderCustomFieldsRows();

    document.getElementById("add-fn-field-btn")?.addEventListener("click", () => {
      syncCustomFieldDomToArray();
      customFields.push({ label: "", value: "", iconUrl: "", iconPublicId: "" });
      renderCustomFieldsRows();
    });

    document.getElementById("founder-module-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      syncCustomFieldDomToArray();
      const directorName = document.getElementById("fn-name").value.trim();
      if (!directorName) return showToast("Founder Name is required.", "error");

      const photoVal = photoUp.getValues();
      const cleanedCustomFields = customFields
        .map((r) => ({
          label: r.label.trim(),
          value: r.value.trim(),
          iconUrl: r.iconUrl || "",
          iconPublicId: r.iconPublicId || ""
        }))
        .filter((r) => r.label && r.value);

      const expertiseArr = document
        .getElementById("fn-expertise")
        .value.split(",")
        .map((x) => x.trim())
        .filter(Boolean);

      const btnBottom = document.getElementById("save-founder-btn");
      const btnTop = document.getElementById("save-founder-top-btn");
      setBtnLoading(btnBottom, true, "Saving...");
      if (btnTop) setBtnLoading(btnTop, true, "Saving...");
      try {
        await saveSiteSettings(
          {
            founderRoleLabel: document.getElementById("fn-role").value.trim() || "Founder & Chairman",
            directorName,
            directorQualification: document.getElementById("fn-qual").value.trim(),
            directorProfession: document.getElementById("fn-prof").value.trim(),
            directorExperience: document.getElementById("fn-exp").value.trim(),
            directorPhone: document.getElementById("fn-phone").value.trim(),
            directorExpertise: expertiseArr,
            directorMessage: document.getElementById("fn-msg").value.trim(),
            directorFullBio: document.getElementById("fn-bio").value.trim(),
            directorPhotoUrl: photoVal.url,
            directorPhotoPublicId: photoVal.publicId,
            directorCustomFields: cleanedCustomFields
          },
          "Updated Founder & Chairman profile"
        );
        showToast("Founder & Chairman profile saved.", "success");
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btnBottom, false);
        if (btnTop) setBtnLoading(btnTop, false);
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   WEBSITE SECTIONS VISIBILITY ON/OFF MODULE
   ========================================================================== */
const SECTION_VISIBILITY_DEFS = [
  { key: "highlights", label: "Key Highlights Strip", desc: "Trust bar & quick institute credentials directly under the Hero section." },
  { key: "announcements", label: "Notice Board & Announcements", desc: "Live institute notices, exam dates, and important updates." },
  { key: "about", label: "About & Founder / Chairman Profile", desc: "Mission, vision, approach pillars, and Founder/Chairman portfolio card." },
  { key: "courses", label: "Courses Catalog", desc: "Filterable courses section (ADCA, DCA, Tally Prime, Typing, Web Design)." },
  { key: "programming", label: "Programming Languages", desc: "Coding showcase section (C, C++, Python, Java, HTML/CSS/JS)." },
  { key: "facilities", label: "Institute Facilities", desc: "Computer labs, smart classroom, practical training & amenities cards." },
  { key: "gallery", label: "Photo Gallery", desc: "Category-wise institute photographs and lightbox viewer." },
  { key: "admissions", label: "Online Admission & Application Tracker", desc: "Student admission form and live application status tracker." },
  { key: "portals", label: "Student & Certificate Portals", desc: "Quick links band for Student Login portal & Certificate Verification." },
  { key: "contact", label: "Contact & Campus Location", desc: "Campus address, map details, timings, and online enquiry form." }
];

export async function renderSectionsModule(container) {
  container.innerHTML = `<div class="empty-state">Loading website section controls...</div>`;
  try {
    const s = await fetchSiteSettings();
    const current = { ...(s.visibleSections || {}) };

    container.innerHTML = `
      <div class="admin-card">
        <div class="admin-card-head">
          <div>
            <h2>Website Sections Visibility (On / Off Control)</h2>
            <p class="form-help" style="margin:0.2rem 0 0;">
              Turn any homepage section ON or OFF instantly. Hero Banner &amp; Footer remain visible so visitors can always navigate.
            </p>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" id="sec-enable-all" class="btn btn-outline btn-sm">Turn All ON</button>
            <button type="button" id="sec-save-btn" class="btn btn-primary btn-sm">Save Section Visibility</button>
          </div>
        </div>

        <div id="sections-toggle-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:0.9rem;">
          ${SECTION_VISIBILITY_DEFS.map((item) => {
            const isOn = current[item.key] !== false;
            return `
              <label data-sec-card="${item.key}" style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:1rem;border:1px solid ${isOn ? "rgba(13,128,67,0.35)" : "var(--admin-border)"};border-radius:12px;background:${isOn ? "#F7FDF9" : "#FBF9F5"};cursor:pointer;">
                <div>
                  <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;">
                    <strong style="font-size:0.96rem;color:var(--admin-dark);">${escapeHtml(item.label)}</strong>
                    <span class="badge ${isOn ? "badge-green" : "badge-gray"} sec-status-badge">${isOn ? "ON" : "OFF"}</span>
                  </div>
                  <p class="form-help" style="margin:0;font-size:0.8rem;">${escapeHtml(item.desc)}</p>
                </div>
                <input type="checkbox" class="sec-toggle-cb" data-key="${item.key}" ${isOn ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--admin-red);flex-shrink:0;margin-top:0.2rem;" />
              </label>
            `;
          }).join("")}
        </div>
      </div>
    `;

    const syncCardBadges = () => {
      container.querySelectorAll(".sec-toggle-cb").forEach((cb) => {
        const card = cb.closest("[data-sec-card]");
        const badge = card?.querySelector(".sec-status-badge");
        if (badge) {
          badge.className = `badge ${cb.checked ? "badge-green" : "badge-gray"} sec-status-badge`;
          badge.textContent = cb.checked ? "ON" : "OFF";
        }
        if (card) {
          card.style.background = cb.checked ? "#F7FDF9" : "#FBF9F5";
          card.style.borderColor = cb.checked ? "rgba(13,128,67,0.35)" : "var(--admin-border)";
        }
      });
    };

    container.querySelectorAll(".sec-toggle-cb").forEach((cb) => cb.addEventListener("change", syncCardBadges));

    document.getElementById("sec-enable-all")?.addEventListener("click", () => {
      container.querySelectorAll(".sec-toggle-cb").forEach((cb) => {
        cb.checked = true;
      });
      syncCardBadges();
    });

    document.getElementById("sec-save-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("sec-save-btn");
      const visibleSections = {};
      container.querySelectorAll(".sec-toggle-cb").forEach((cb) => {
        visibleSections[cb.dataset.key] = cb.checked;
      });
      setBtnLoading(btn, true, "Saving...");
      try {
        await saveSiteSettings({ visibleSections }, "Updated homepage section visibility");
        showToast("Website section visibility saved.", "success");
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}
