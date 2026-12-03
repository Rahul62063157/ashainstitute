import { isSafeHttpUrl, optimizeCloudinaryUrl } from "./cloudinary.js";

export function renderIconOrCustom(customUrl, defaultSvg, alt = "", size = 20) {
  const safe = sanitizeUrl(customUrl ? optimizeCloudinaryUrl(customUrl, { width: 128 }) : "", "");
  if (safe) {
    return `<img src="${safe}" alt="${escapeHtml(alt)}" style="width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0;display:inline-block;" />`;
  }
  return defaultSvg;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(url, fallback = "#") {
  return isSafeHttpUrl(url) ? url.trim() : fallback;
}

export function formatDate(value) {
  if (!value) return "Not available";
  let dateObj = null;
  if (typeof value === "string" || typeof value === "number") {
    dateObj = new Date(value);
  } else if (typeof value?.toDate === "function") {
    dateObj = value.toDate();
  } else if (value?.seconds) {
    dateObj = new Date(value.seconds * 1000);
  }
  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return typeof value === "string" ? escapeHtml(value) : "Not available";
  }
  return dateObj.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export function normalizeWhatsAppDigits(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone, message) {
  const num = normalizeWhatsAppDigits(phone || "9525969744");
  const text = encodeURIComponent(
    message || "Hello, I would like to enquire about courses offered by ASHA Computer Education Center."
  );
  return `https://wa.me/${num}?text=${text}`;
}

export function showAlert(container, type, message) {
  if (!container) return;
  const cls =
    type === "success"
      ? "alert-success"
      : type === "warning"
      ? "alert-warning"
      : type === "info"
      ? "alert-info"
      : "alert-error";

  container.innerHTML = `<div class="alert ${cls}" role="alert">${message}</div>`;
  container.classList.remove("hidden");
}

export function clearAlert(container) {
  if (!container) return;
  container.innerHTML = "";
  container.classList.add("hidden");
}

export function setButtonLoading(btn, isLoading, loadingText = "Please wait...") {
  if (!btn) return;
  if (isLoading) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(loadingText)}</span>`;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalHtml) {
      btn.innerHTML = btn.dataset.originalHtml;
      delete btn.dataset.originalHtml;
    }
  }
}

export function getOrCreateModal() {
  let backdrop = document.getElementById("app-modal-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "app-modal-backdrop";
    backdrop.className = "modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "app-modal-title");
    backdrop.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 id="app-modal-title">Details</h3>
          <button type="button" class="modal-close" aria-label="Close modal">&times;</button>
        </div>
        <div id="app-modal-body" class="modal-body"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.querySelector(".modal-close").addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop.classList.contains("open")) {
        closeModal();
      }
    });
  }
  return backdrop;
}

export function openModal(title, bodyHtml) {
  const backdrop = getOrCreateModal();
  backdrop.querySelector("#app-modal-title").textContent = title;
  backdrop.querySelector("#app-modal-body").innerHTML = bodyHtml;
  backdrop.classList.add("open");
  document.body.style.overflow = "hidden";
}

export function closeModal() {
  const backdrop = document.getElementById("app-modal-backdrop");
  if (backdrop) {
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }
}

export function openFirebaseSetupModal() {
  openModal(
    "Firebase Setup Required",
    `
      <div class="alert alert-warning">
        <strong>Backend Not Connected:</strong> Firebase credentials have not been configured yet in
        <code>public/js/firebase-config.js</code>.
      </div>
      <p>Follow these steps to connect your Firebase project and Admin Panel database:</p>
      <ol style="padding-left:1.25rem;list-style:decimal;display:grid;gap:0.6rem;margin-bottom:1.1rem;">
        <li>Create a project in the <strong>Firebase Console</strong> and enable <strong>Firestore Database</strong>, <strong>Authentication (Email/Password)</strong>, and <strong>Cloud Functions</strong>.</li>
        <li>Register a Web App in Firebase Project Settings and copy the config values into <code>public/js/firebase-config.js</code>.</li>
        <li>Deploy security rules, indexes, and backend functions using Firebase CLI:
          <pre style="background:#f7f2e8;padding:0.75rem;border-radius:8px;overflow:auto;margin-top:0.4rem;">firebase deploy --only firestore,functions,hosting</pre>
        </li>
        <li>Publish your banners, courses, facilities, gallery images (Cloudinary URLs), announcements, and site settings from your separate <strong>Admin Panel</strong>.</li>
      </ol>
      <p style="margin-bottom:0;font-size:0.9rem;color:var(--color-text-muted);">
        See <code>README.md</code> in the project root for the full Firestore schema and deployment instructions.
      </p>
    `
  );
}
