import { isFirebaseConfigured } from "./firebase-config.js";
import { checkApplicationStatus, getFriendlyErrorMessage } from "./firebase-service.js";
import { initSharedLayout } from "./layout.js";
import {
  clearAlert,
  escapeHtml,
  formatDate,
  setButtonLoading,
  showAlert
} from "./ui.js";

function statusBadgeClass(status) {
  switch (status) {
    case "Approved":
    case "Admission Confirmed":
      return "badge-success";
    case "Rejected":
      return "badge-red";
    case "Contact Required":
    case "Under Review":
      return "badge-warning";
    default:
      return "badge-info";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await initSharedLayout("status");

  const form = document.getElementById("status-check-form");
  const alertBox = document.getElementById("status-alert");
  const resultBox = document.getElementById("status-result");
  const submitBtn = document.getElementById("status-submit-btn");
  const appInput = document.getElementById("status-app-number");

  const params = new URLSearchParams(window.location.search);
  const prefillApp = params.get("app");
  if (prefillApp && appInput) {
    appInput.value = prefillApp;
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);
    if (resultBox) resultBox.innerHTML = "";

    if (!isFirebaseConfigured()) {
      showAlert(
        alertBox,
        "warning",
        "Firebase is not configured yet. Configure <code>public/js/firebase-config.js</code> and deploy Cloud Functions to check application status."
      );
      return;
    }

    const applicationNumber = String(appInput?.value || "").trim().toUpperCase();
    const mobileNumber = String(document.getElementById("status-mobile")?.value || "").trim();
    const digits = mobileNumber.replace(/\D/g, "").slice(-10);

    if (!applicationNumber) {
      showAlert(alertBox, "error", "Please enter your Application Number.");
      return;
    }
    if (!/^\d{10}$/.test(digits)) {
      showAlert(alertBox, "error", "Please enter your valid 10-digit Registered Mobile Number.");
      return;
    }

    setButtonLoading(submitBtn, true, "Checking Status...");
    try {
      const res = await checkApplicationStatus({
        applicationNumber,
        mobileNumber: digits
      });

      const app = res.application;
      if (!app) {
        showAlert(alertBox, "error", "Application record could not be retrieved.");
        return;
      }

      resultBox.innerHTML = `
        <div class="result-card">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
            <h2 style="margin:0;color:var(--color-dark-red);font-size:1.25rem;">Application Status Details</h2>
            <span class="badge ${statusBadgeClass(app.status)}">${escapeHtml(app.status)}</span>
          </div>
          <div class="result-grid">
            <div class="result-field">
              <label>Application Number</label>
              <strong>${escapeHtml(app.applicationNumber)}</strong>
            </div>
            <div class="result-field">
              <label>Student Name</label>
              <strong>${escapeHtml(app.studentName)}</strong>
            </div>
            <div class="result-field">
              <label>Course</label>
              <strong>${escapeHtml(app.course)}</strong>
            </div>
            <div class="result-field">
              <label>Application Date</label>
              <strong>${formatDate(app.applicationDate)}</strong>
            </div>
            <div class="result-field">
              <label>Current Status</label>
              <strong>${escapeHtml(app.status)}</strong>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
});
