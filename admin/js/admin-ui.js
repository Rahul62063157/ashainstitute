import { uploadImageToCloudinary, uploadVideoToCloudinary } from "./admin-service.js";
import { INSTITUTE_META } from "./firebase-config.js";

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(url, fallback = "") {
  if (typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("assets/")) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:" ? trimmed : fallback;
  } catch {
    return fallback;
  }
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDateTime(value) {
  if (!value) return "-";
  let d = null;
  if (typeof value === "string" || typeof value === "number") d = new Date(value);
  else if (typeof value?.toDate === "function") d = value.toDate();
  else if (value?.seconds) d = new Date(value.seconds * 1000);
  if (!d || Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function formatDateOnly(value) {
  if (!value) return "-";
  let d = null;
  if (typeof value === "string" || typeof value === "number") d = new Date(value);
  else if (typeof value?.toDate === "function") d = value.toDate();
  else if (value?.seconds) d = new Date(value.seconds * 1000);
  if (!d || Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export function showToast(message, type = "info") {
  let stack = document.getElementById("toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toast-stack";
    stack.className = "toast-stack";
    document.body.appendChild(stack);
  }
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4200);
}

export function setBtnLoading(btn, isLoading, label = "Processing...") {
  if (!btn) return;
  if (isLoading) {
    btn.dataset.origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span><span>${escapeHtml(label)}</span>`;
  } else {
    btn.disabled = false;
    if (btn.dataset.origHtml) {
      btn.innerHTML = btn.dataset.origHtml;
      delete btn.dataset.origHtml;
    }
  }
}

export function openModal(title, bodyHtml, { small = false } = {}) {
  const backdrop = document.getElementById("admin-modal-backdrop");
  const dialog = document.getElementById("admin-modal-dialog");
  const titleEl = document.getElementById("admin-modal-title");
  const bodyEl = document.getElementById("admin-modal-body");
  if (!backdrop || !dialog || !titleEl || !bodyEl) return;

  dialog.classList.toggle("modal-sm", small);
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.classList.add("open");
}

export function closeModal() {
  document.getElementById("admin-modal-backdrop")?.classList.remove("open");
}

export function confirmAction({
  title = "Confirm Action",
  message = "Are you sure you want to proceed?",
  confirmText = "Confirm",
  danger = true
} = {}) {
  return new Promise((resolve) => {
    openModal(
      title,
      `
        <p style="margin-top:0;">${escapeHtml(message)}</p>
        <div style="display:flex;justify-content:flex-end;gap:0.65rem;margin-top:1.2rem;">
          <button type="button" id="confirm-cancel-btn" class="btn btn-outline">Cancel</button>
          <button type="button" id="confirm-ok-btn" class="btn ${danger ? "btn-primary" : "btn-gold"}">${escapeHtml(
        confirmText
      )}</button>
        </div>
      `,
      { small: true }
    );

    const cleanup = (val) => {
      closeModal();
      resolve(val);
    };

    document.getElementById("confirm-cancel-btn")?.addEventListener("click", () => cleanup(false));
    document.getElementById("confirm-ok-btn")?.addEventListener("click", () => cleanup(true));
  });
}

function mountMediaUploader(
  container,
  {
    folder,
    initialUrl = "",
    initialPublicId = "",
    label = "Media",
    recommendedSize = "",
    mediaType = "image"
  } = {}
) {
  if (!container) return { getValues: () => ({ url: initialUrl, publicId: initialPublicId }) };

  const isVideo = mediaType === "video";
  const acceptAttr = isVideo
    ? "video/mp4,video/webm,video/quicktime,video/ogg"
    : "image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/x-icon";
  const formatHelp = isVideo
    ? "Max 50 MB (MP4, WebM, MOV, OGG). Or paste a Cloudinary / YouTube HTTPS URL."
    : "Max 10 MB (JPG, PNG, WebP, GIF, SVG). Uploaded securely via signed Cloudinary request.";
  const uploadFn = isVideo ? uploadVideoToCloudinary : uploadImageToCloudinary;

  let currentUrl = initialUrl || "";
  let currentPublicId = initialPublicId || "";
  const sizeBadgeHtml = recommendedSize
    ? `<span style="display:inline-block;padding:0.15rem 0.5rem;border-radius:999px;background:#FFF3CD;border:1px solid #E6C775;color:#6E4700;font-size:0.72rem;font-weight:700;">Size: ${escapeHtml(recommendedSize)}</span>`
    : "";

  const previewTag = isVideo
    ? `<video src="${sanitizeUrl(currentUrl)}" controls preload="metadata" class="upload-preview ${currentUrl && !/youtube\.com|youtu\.be/i.test(currentUrl) ? "" : "hidden"}" style="max-height:160px;width:100%;max-width:320px;background:#111;border-radius:8px;"></video>`
    : `<img src="${sanitizeUrl(currentUrl)}" alt="Preview" class="upload-preview ${currentUrl ? "" : "hidden"}" />`;

  container.innerHTML = `
    <div class="upload-box">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;">
          <strong style="font-size:0.84rem;color:var(--dark-red);">${escapeHtml(label)} (Cloudinary)</strong>
          ${sizeBadgeHtml}
        </div>
        <button type="button" class="btn btn-sm btn-outline upload-clear-btn ${currentUrl ? "" : "hidden"}">Remove</button>
      </div>
      ${previewTag}
      <input type="file" accept="${acceptAttr}" class="form-control upload-file-input" />
      <div class="progress-track hidden"><div class="progress-fill"></div></div>
      <div class="upload-status" style="font-size:0.78rem;color:var(--text-muted);">
        ${recommendedSize ? `Recommended: <strong>${escapeHtml(recommendedSize)}</strong> &bull; ` : ""}${formatHelp}
      </div>
      <input type="url" class="form-control upload-url-input" placeholder="${isVideo ? "Or paste Cloudinary video URL or YouTube link" : "Or paste Cloudinary HTTPS URL"}" value="${escapeHtml(
        currentUrl
      )}" />
    </div>
  `;

  const preview = container.querySelector(".upload-preview");
  const clearBtn = container.querySelector(".upload-clear-btn");
  const fileInput = container.querySelector(".upload-file-input");
  const urlInput = container.querySelector(".upload-url-input");
  const track = container.querySelector(".progress-track");
  const fill = container.querySelector(".progress-fill");
  const statusEl = container.querySelector(".upload-status");

  const syncPreview = (url) => {
    const safe = sanitizeUrl(url);
    const isYt = isVideo && /youtube\.com|youtu\.be/i.test(safe);
    if (safe) {
      clearBtn.classList.remove("hidden");
      if (isYt) {
        preview.src = "";
        preview.classList.add("hidden");
      } else {
        preview.src = safe;
        preview.classList.remove("hidden");
      }
    } else {
      preview.src = "";
      preview.classList.add("hidden");
      clearBtn.classList.add("hidden");
    }
  };

  urlInput.addEventListener("input", () => {
    currentUrl = urlInput.value.trim();
    currentPublicId = "";
    syncPreview(currentUrl);
  });

  clearBtn.addEventListener("click", () => {
    currentUrl = "";
    currentPublicId = "";
    urlInput.value = "";
    fileInput.value = "";
    syncPreview("");
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    track.classList.remove("hidden");
    fill.style.width = "0%";
    statusEl.textContent = `Uploading ${file.name}...`;

    try {
      const res = await uploadFn(file, folder, (pct) => {
        fill.style.width = `${pct}%`;
        statusEl.textContent = `Uploading... ${pct}%`;
      });
      currentUrl = res.url;
      currentPublicId = res.publicId;
      urlInput.value = currentUrl;
      syncPreview(currentUrl);
      statusEl.textContent = "Uploaded to Cloudinary successfully.";
      showToast(`${isVideo ? "Video" : "Image"} uploaded to Cloudinary.`, "success");
    } catch (err) {
      statusEl.textContent = err.message || "Upload failed.";
      showToast(err.message || "Cloudinary upload failed.", "error");
    } finally {
      setTimeout(() => track.classList.add("hidden"), 900);
    }
  });

  return {
    getValues: () => {
      const finalUrl = urlInput.value.trim();
      if (!finalUrl) {
        return { url: "", publicId: "" };
      }
      if (finalUrl === initialUrl && currentPublicId === initialPublicId) {
        return { url: finalUrl, publicId: initialPublicId };
      }
      return { url: finalUrl, publicId: currentPublicId };
    }
  };
}

export function mountImageUploader(container, opts = {}) {
  return mountMediaUploader(container, { label: "Image", ...opts, mediaType: "image" });
}

export function mountVideoUploader(container, opts = {}) {
  return mountMediaUploader(container, { folder: "videos", label: "Video", ...opts, mediaType: "video" });
}

export function exportToCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printHtmlDocument(title, bodyHtml) {
  const w = window.open("", "_blank", "width=880,height=720");
  if (!w) {
    showToast("Popup blocked. Allow popups to print.", "error");
    return;
  }
  w.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; color: #222; }
        h1 { color: #B5121B; margin-bottom: 4px; font-size: 20px; }
        h2 { color: #7A1017; font-size: 16px; border-bottom: 2px solid #D4AF37; padding-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; font-size: 13px; }
        th { background: #FFF8E8; color: #7A1017; }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(INSTITUTE_META.instituteName)}</h1>
      <div style="font-size:12px;color:#555;margin-bottom:16px;">${escapeHtml(INSTITUTE_META.address)} | Phone: ${escapeHtml(INSTITUTE_META.phone)}</div>
      ${bodyHtml}
      <script>window.onload = () => window.print();</script>
    </body>
    </html>
  `);
  w.document.close();
}
