/**
 * Cloudinary Image Optimization Helper
 *
 * Transforms public Cloudinary image URLs for responsive performance
 * (automatic format, automatic quality, responsive width).
 * Does NOT use or expose any Cloudinary API keys or secrets.
 */

export function isSafeHttpUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("assets/")
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function optimizeCloudinaryUrl(url, { width = 900, crop = "limit" } = {}) {
  if (!isSafeHttpUrl(url)) return "";
  const trimmed = url.trim();

  // Preserve animated GIFs and vector SVGs untouched
  if (/\.(gif|svg)(\?|#|$)/i.test(trimmed)) {
    return trimmed;
  }

  // Only transform Cloudinary delivery URLs that don't already include f_auto
  const marker = "/image/upload/";
  if (!trimmed.includes("res.cloudinary.com") || !trimmed.includes(marker)) {
    return trimmed;
  }

  const idx = trimmed.indexOf(marker);
  const before = trimmed.slice(0, idx + marker.length);
  const after = trimmed.slice(idx + marker.length);

  if (after.startsWith("f_auto") || after.startsWith("q_auto")) {
    return trimmed;
  }

  const transforms = [`f_auto`, `q_auto`, `c_${crop}`, `w_${width}`].join(",");
  return `${before}${transforms}/${after}`;
}
