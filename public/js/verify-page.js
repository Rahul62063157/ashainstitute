import { isFirebaseConfigured } from "./firebase-config.js";
import { getFriendlyErrorMessage, verifyCertificate } from "./firebase-service.js";
import { initSharedLayout } from "./layout.js";
import {
  clearAlert,
  escapeHtml,
  formatDate,
  setButtonLoading,
  showAlert
} from "./ui.js";

function certBadgeClass(status) {
  if (status === "Valid") return "badge-success";
  if (status === "Revoked") return "badge-red";
  return "badge-warning";
}

document.addEventListener("DOMContentLoaded", async () => {
  await initSharedLayout("verify");

  const form = document.getElementById("verify-cert-form");
  const alertBox = document.getElementById("verify-alert");
  const resultBox = document.getElementById("verify-result");
  const submitBtn = document.getElementById("verify-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);
    if (resultBox) resultBox.innerHTML = "";

    if (!isFirebaseConfigured()) {
      showAlert(
        alertBox,
        "warning",
        "Firebase is not configured yet. Configure <code>public/js/firebase-config.js</code> and deploy Cloud Functions to verify certificates."
      );
      return;
    }

    const certificateNumber = String(document.getElementById("cert-number")?.value || "").trim();
    const verificationId = String(document.getElementById("cert-verification-id")?.value || "").trim();

    if (!certificateNumber || !verificationId) {
      showAlert(alertBox, "error", "Please enter both Certificate Number and Verification ID.");
      return;
    }

    setButtonLoading(submitBtn, true, "Verifying Certificate...");
    try {
      const res = await verifyCertificate({ certificateNumber, verificationId });

      if (!res || !res.found || !res.certificate) {
        showAlert(
          alertBox,
          "error",
          escapeHtml(res?.message || "Certificate record not found. Please contact the institute.")
        );
        return;
      }

      const cert = res.certificate;
      resultBox.innerHTML = `
        <div class="result-card">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
            <h2 style="margin:0;color:var(--color-dark-red);font-size:1.25rem;">Certificate Verification Result</h2>
            <span class="badge ${certBadgeClass(cert.status)}">${escapeHtml(cert.status)}</span>
          </div>
          <div class="result-grid">
            <div class="result-field">
              <label>Certificate Number</label>
              <strong>${escapeHtml(cert.certificateNumber)}</strong>
            </div>
            <div class="result-field">
              <label>Student Name</label>
              <strong>${escapeHtml(cert.studentName)}</strong>
            </div>
            <div class="result-field">
              <label>Course Name</label>
              <strong>${escapeHtml(cert.courseName)}</strong>
            </div>
            <div class="result-field">
              <label>Issue Date</label>
              <strong>${formatDate(cert.issueDate)}</strong>
            </div>
            <div class="result-field">
              <label>Certificate Status</label>
              <strong>${escapeHtml(cert.status)}</strong>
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
