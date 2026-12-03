import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import {
  fetchPublishedCollection,
  getCachedPublishedCollection,
  getCachedSiteSettings,
  getFriendlyErrorMessage,
  submitApplication
} from "./firebase-service.js";
import { initSharedLayout } from "./layout.js";
import {
  buildWhatsAppUrl,
  clearAlert,
  escapeHtml,
  setButtonLoading,
  showAlert
} from "./ui.js";

let appSettings = { ...INSTITUTE_DEFAULTS };

document.addEventListener("DOMContentLoaded", async () => {
  const cachedSettings = getCachedSiteSettings();
  if (cachedSettings) {
    appSettings = cachedSettings;
  }

  applyAdmissionSettings(appSettings);
  bindAdmissionForm();

  if (!isFirebaseConfigured()) {
    await initSharedLayout("admission");
    return;
  }

  await Promise.all([
    initSharedLayout("admission", (freshSettings) => {
      appSettings = freshSettings;
      applyAdmissionSettings(appSettings);
    }).then((settings) => {
      appSettings = settings;
      applyAdmissionSettings(appSettings);
    }),
    loadAdmissionCourses()
  ]);
});

function applyAdmissionSettings(settings) {
  const phone = String(settings.phone || INSTITUTE_DEFAULTS.phone).trim();
  const helpLink = document.getElementById("adm-help-phone-link");
  if (helpLink && phone) {
    helpLink.textContent = `Help: ${phone}`;
    helpLink.href = `tel:+91${phone.replace(/\D/g, "")}`;
  }

  const admSubmitBtn = document.getElementById("admission-submit-btn");
  if (admSubmitBtn && !admSubmitBtn.disabled) {
    admSubmitBtn.textContent = settings.buttonLabels?.admissionSubmit || "Submit Admission Application";
  }

  const admForm = document.getElementById("admission-form");
  const admAlert = document.getElementById("admission-alert");
  const paused = settings.admissionsEnabled === false || settings.visibleSections?.admissions === false;
  if (admForm && admAlert) {
    if (paused) {
      admForm.classList.add("hidden");
      showAlert(
        admAlert,
        "warning",
        "Online admissions are currently paused by the institute. Please contact the office on <strong>" +
          escapeHtml(phone) +
          "</strong>."
      );
    } else if (admForm.classList.contains("hidden")) {
      admForm.classList.remove("hidden");
      clearAlert(admAlert);
    }
  }
}

async function loadAdmissionCourses() {
  const selectEl = document.getElementById("admission-course");
  if (!selectEl) return;

  const preselectedCourse = new URLSearchParams(window.location.search).get("course") || "";

  const populate = (courses) => {
    const openCourses = (courses || []).filter((c) => c.admissionOpen !== false);
    const currentSelected = selectEl.value || preselectedCourse;
    if (openCourses.length) {
      selectEl.innerHTML = [
        `<option value="">-- Select a Course --</option>`,
        ...openCourses.map(
          (c) =>
            `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name || "")}">${escapeHtml(
              c.name
            )}${c.fullName ? ` – ${escapeHtml(c.fullName)}` : ""}</option>`
        )
      ].join("");
      if (currentSelected && openCourses.some((c) => c.id === currentSelected)) {
        selectEl.value = currentSelected;
      }
    } else {
      selectEl.innerHTML = `<option value="">No courses open for online admission currently</option>`;
    }
  };

  const cached = getCachedPublishedCollection("courses");
  if (Array.isArray(cached)) {
    populate(cached);
  }

  try {
    const fresh = await fetchPublishedCollection("courses", { maxItems: 60 });
    populate(fresh);
  } catch (err) {
    if (!cached) {
      selectEl.innerHTML = `<option value="">Unable to load courses</option>`;
    }
  }
}

function bindAdmissionForm() {
  const form = document.getElementById("admission-form");
  const alertBox = document.getElementById("admission-alert");
  const submitBtn = document.getElementById("admission-submit-btn");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);

    if (!isFirebaseConfigured()) {
      showAlert(
        alertBox,
        "warning",
        "Firebase is not configured yet. Please configure <code>public/js/firebase-config.js</code> before submitting applications."
      );
      return;
    }

    const getVal = (id) => String(document.getElementById(id)?.value || "").trim();
    const courseSelect = document.getElementById("admission-course");
    const selectedOption = courseSelect?.options[courseSelect.selectedIndex];

    const payload = {
      fullName: getVal("adm-full-name"),
      fatherName: getVal("adm-father-name"),
      motherName: getVal("adm-mother-name"),
      mobileNumber: getVal("adm-mobile"),
      whatsappNumber: getVal("adm-whatsapp"),
      email: getVal("adm-email"),
      dob: getVal("adm-dob"),
      gender: getVal("adm-gender"),
      address: getVal("adm-address"),
      courseId: getVal("admission-course"),
      courseName: selectedOption?.dataset?.name || selectedOption?.textContent || "",
      qualification: getVal("adm-qualification"),
      message: getVal("adm-message")
    };

    const errors = validateAdmissionPayload(payload);
    displayFormErrors(form, errors);
    if (Object.keys(errors).length > 0) {
      showAlert(alertBox, "error", "Please correct the highlighted required fields.");
      return;
    }

    setButtonLoading(submitBtn, true, "Submitting Application...");
    try {
      const res = await submitApplication(payload);
      const appNo = escapeHtml(res.applicationNumber || "");
      const waConfirmUrl = buildWhatsAppUrl(
        appSettings.whatsappNumber || appSettings.phone,
        `Hello, I have submitted my admission application (${res.applicationNumber}) for ${res.courseName} at ASHA Computer Education Center.`
      );

      showAlert(
        alertBox,
        "success",
        `
          <p style="margin-bottom:0.4rem;"><strong>Your admission application has been submitted successfully.</strong></p>
          <p style="margin-bottom:0.65rem;font-size:1.05rem;">Application Number: <strong>${appNo}</strong></p>
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
            <a href="status.html?app=${encodeURIComponent(res.applicationNumber || "")}" class="btn btn-sm btn-primary">Check Application Status</a>
            <button type="button" id="print-receipt-btn" class="btn btn-sm btn-outline-red">Print Slip</button>
            <a href="${waConfirmUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-whatsapp">Notify on WhatsApp</a>
          </div>
        `
      );
      document.getElementById("print-receipt-btn")?.addEventListener("click", () => {
        const win = window.open("", "_blank", "width=720,height=640");
        if (!win) return;
        win.document.write(`
          <!DOCTYPE html><html><head><meta charset="UTF-8"><title>Admission Slip - ${appNo}</title>
          <style>body{font-family:Arial,sans-serif;padding:24px;color:#222;}h1{color:#B5121B;margin-bottom:4px;}table{width:100%;border-collapse:collapse;margin-top:14px;}th,td{border:1px solid #ddd;padding:8px;text-align:left;}th{background:#FFF8E8;color:#7A1017;width:38%;}</style></head>
          <body>
            <h1>${escapeHtml(appSettings.instituteName || INSTITUTE_DEFAULTS.instituteName)}</h1>
            <div>${escapeHtml(appSettings.address || INSTITUTE_DEFAULTS.address)} | Phone: ${escapeHtml(
              appSettings.phone || INSTITUTE_DEFAULTS.phone
            )}</div>
            <h2 style="color:#7A1017;border-bottom:2px solid #D4AF37;padding-bottom:6px;">Admission Application Acknowledgement</h2>
            <table>
              <tr><th>Application Number</th><td><strong>${appNo}</strong></td></tr>
              <tr><th>Student Name</th><td>${escapeHtml(payload.fullName)}</td></tr>
              <tr><th>Father's Name</th><td>${escapeHtml(payload.fatherName)}</td></tr>
              <tr><th>Mobile Number</th><td>${escapeHtml(payload.mobileNumber)}</td></tr>
              <tr><th>Course Applied</th><td>${escapeHtml(res.courseName || payload.courseName)}</td></tr>
              <tr><th>Qualification</th><td>${escapeHtml(payload.qualification)}</td></tr>
              <tr><th>Status</th><td>Submitted</td></tr>
            </table>
            <script>window.onload=()=>window.print();</script>
          </body></html>
        `);
        win.document.close();
      });
      form.reset();
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function validateAdmissionPayload(p) {
  const errors = {};
  const digits = (v) => String(v || "").replace(/\D/g, "").slice(-10);

  if (!p.fullName || p.fullName.length < 2) errors["adm-full-name"] = "Full Name is required.";
  if (!p.fatherName || p.fatherName.length < 2) errors["adm-father-name"] = "Father's Name is required.";
  if (!/^[6-9]\d{9}$/.test(digits(p.mobileNumber))) {
    errors["adm-mobile"] = "Enter a valid 10-digit mobile number.";
  }
  if (p.whatsappNumber && !/^[6-9]\d{9}$/.test(digits(p.whatsappNumber))) {
    errors["adm-whatsapp"] = "Enter a valid 10-digit WhatsApp number.";
  }
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
    errors["adm-email"] = "Enter a valid email address.";
  }
  if (!p.address || p.address.length < 5) errors["adm-address"] = "Complete address is required.";
  if (!p.courseId) errors["admission-course"] = "Please select a course.";
  if (!p.qualification) errors["adm-qualification"] = "Educational qualification is required.";

  return errors;
}

function displayFormErrors(form, errors) {
  form.querySelectorAll(".form-control").forEach((el) => el.classList.remove("is-invalid"));
  form.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));

  Object.entries(errors).forEach(([fieldId, msg]) => {
    const input = document.getElementById(fieldId);
    const errEl = document.getElementById(`${fieldId}-error`);
    if (input) input.classList.add("is-invalid");
    if (errEl) errEl.textContent = msg;
  });
}
