import { firebaseConfig, functionsRegion, isFirebaseConfigured, netlifyApiBaseUrl } from "./firebase-config.js";

const FIREBASE_CDN = "https://www.gstatic.com/firebasejs/11.4.0";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "image/x-icon",
  "image/vnd.microsoft.icon"
]);
const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg"
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;

let ctx = null;
let ctxPromise = null;
let cachedEmulatorFlag = null;

async function isLocalEmulatorRunning() {
  if (cachedEmulatorFlag !== null) return cachedEmulatorFlag;
  const host = window.location.hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    cachedEmulatorFlag = false;
    return false;
  }

  try {
    const ss = sessionStorage.getItem("asha_emu_probe");
    if (ss) {
      const parsed = JSON.parse(ss);
      if (Date.now() - parsed.ts < 8000) {
        cachedEmulatorFlag = Boolean(parsed.active);
        return cachedEmulatorFlag;
      }
    }
  } catch {
    // Ignore
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180);
  try {
    await fetch("http://127.0.0.1:9099/", { mode: "no-cors", signal: controller.signal });
    cachedEmulatorFlag = true;
  } catch {
    cachedEmulatorFlag = false;
  } finally {
    clearTimeout(timer);
  }

  try {
    sessionStorage.setItem("asha_emu_probe", JSON.stringify({ ts: Date.now(), active: cachedEmulatorFlag }));
  } catch {
    // Ignore
  }
  return cachedEmulatorFlag;
}

export async function getAdminFirebase() {
  if (!isFirebaseConfigured()) {
    throw new Error("Firebase is not configured. Update admin/js/firebase-config.js.");
  }
  if (ctx) return ctx;
  if (ctxPromise) return ctxPromise;

  ctxPromise = (async () => {
    const [appMod, authMod, firestoreMod, functionsMod, useEmulator] = await Promise.all([
      import(`${FIREBASE_CDN}/firebase-app.js`),
      import(`${FIREBASE_CDN}/firebase-auth.js`),
      import(`${FIREBASE_CDN}/firebase-firestore.js`),
      import(`${FIREBASE_CDN}/firebase-functions.js`),
      isLocalEmulatorRunning()
    ]);

    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    const db = firestoreMod.getFirestore(app);
    const functions = functionsMod.getFunctions(app, functionsRegion);

    if (useEmulator) {
      authMod.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      firestoreMod.connectFirestoreEmulator(db, "127.0.0.1", 8080);
      functionsMod.connectFunctionsEmulator(functions, "127.0.0.1", 5001);
    }

    ctx = { app, auth, db, functions, useEmulator, authMod, firestoreMod, functionsMod };
    return ctx;
  })();

  return ctxPromise;
}

if (isFirebaseConfigured()) {
  getAdminFirebase().catch(() => {});
}

export async function observeAdminAuth(cb) {
  const { auth, authMod } = await getAdminFirebase();
  return authMod.onAuthStateChanged(auth, cb);
}

export async function loginAdmin(email, password) {
  const { auth, authMod } = await getAdminFirebase();
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function resetAdminPassword(email) {
  const { auth, authMod } = await getAdminFirebase();
  await authMod.sendPasswordResetEmail(auth, email);
}

export async function logoutAdmin() {
  try {
    sessionStorage.removeItem("asha_admin_session_v1");
    sessionStorage.removeItem("asha_admin_dash_v1");
  } catch {
    // Ignore
  }
  const { auth, authMod } = await getAdminFirebase();
  await authMod.signOut(auth);
}

export function getCachedAdminSession(uid) {
  try {
    const raw = sessionStorage.getItem("asha_admin_session_v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.uid === uid && Date.now() - parsed.ts < 1000 * 60 * 30) {
      return parsed.admin;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function setCachedAdminSession(uid, admin) {
  try {
    sessionStorage.setItem("asha_admin_session_v1", JSON.stringify({ uid, admin, ts: Date.now() }));
  } catch {
    // Ignore
  }
}

export function getCachedDashboardStats() {
  try {
    const raw = sessionStorage.getItem("asha_admin_dash_v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Date.now() - parsed.ts < 1000 * 60 * 5) {
      return parsed.data;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function setCachedDashboardStats(data) {
  try {
    sessionStorage.setItem("asha_admin_dash_v1", JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // Ignore
  }
}

function triggerLocalEmulatorSync() {
  if (cachedEmulatorFlag !== true) return;
  const host = window.location.hostname;
  if (host !== "127.0.0.1" && host !== "localhost") return;
  fetch("/__sync-emulator", { method: "POST" }).catch(() => {});
}

function shouldUseNetlifyApi(useEmulator) {
  if (useEmulator) return false;
  const host = window.location.hostname || "";
  if (host.endsWith(".web.app") || host.endsWith(".firebaseapp.com")) {
    return false;
  }
  return true;
}

export async function callFn(name, data = {}) {
  const { auth, functions, functionsMod, useEmulator } = await getAdminFirebase();
  let result;
  if (!shouldUseNetlifyApi(useEmulator)) {
    const fn = functionsMod.httpsCallable(functions, name);
    const res = await fn(data);
    result = res.data;
  } else {
    const base = (netlifyApiBaseUrl || "/.netlify/functions/api").replace(/\/+$/, "");
    const headers = { "Content-Type": "application/json" };
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const resp = await fetch(`${base}/${encodeURIComponent(name)}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ data: data || {} })
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json.error) {
      const err = new Error(json?.error?.message || `Backend request failed (${resp.status}).`);
      err.code = `functions/${json?.error?.code || "internal"}`;
      throw err;
    }
    result = json.result;
  }
  if (
    name.startsWith("admin") &&
    name !== "adminGetDashboardStats" &&
    name !== "adminLogActivity"
  ) {
    triggerLocalEmulatorSync();
  }
  return result;
}

export async function verifyAdminSession(recordLogin = false) {
  const { auth } = await getAdminFirebase();
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in first.");
  }
  let tokenResult = await user.getIdTokenResult(false);
  if (!tokenResult?.claims?.admin) {
    tokenResult = await user.getIdTokenResult(true);
  }

  try {
    const res = await callFn("verifyAdminSession", { recordLogin });
    if (res?.authorized && res.admin) {
      setCachedAdminSession(user.uid, res.admin);
    }
    return res;
  } catch (err) {
    const code = err?.code || "";
    const msg = String(err?.message || "").toLowerCase();
    const isBackendUnreachable =
      code.includes("functions/internal") ||
      code.includes("functions/unavailable") ||
      code.includes("functions/not-found") ||
      msg === "internal";

    if (isBackendUnreachable) {
      if (tokenResult?.claims?.admin !== true) {
        throw new Error(
          "Backend Cloud Functions are not deployed on 'rahulkumar-7ac70' yet, and this account does not have Super Admin custom claims. Please deploy Cloud Functions & Firestore rules and run scripts/create-super-admin.js."
        );
      }
      throw new Error(
        "Backend API (verifyAdminSession) is unreachable. On Netlify, verify FIREBASE_SERVICE_ACCOUNT_JSON & Cloudinary env vars are set in Site Settings -> Environment Variables."
      );
    }
    throw err;
  }
}

export function logAdminAction(action, entityType, entityId = "", details = "") {
  // Non-blocking fire-and-forget audit log so admin UI updates are instant
  return callFn("adminLogActivity", { action, entityType, entityId, details }).catch((err) => {
    console.warn("Activity log warning:", err);
  });
}

function clearPublicCacheIfSharedOrigin(collectionName) {
  try {
    if (collectionName === "settings") {
      localStorage.removeItem("asha_pub_v1_settings_site");
    } else if (collectionName) {
      localStorage.removeItem(`asha_pub_v1_col_${collectionName}`);
    }
  } catch {
    // Ignore
  }
}

/* ==========================================================================
   Site Settings & Generic Collection Helpers
   ========================================================================== */

export async function fetchSiteSettings() {
  const { db, firestoreMod } = await getAdminFirebase();
  const snap = await firestoreMod.getDoc(firestoreMod.doc(db, "settings", "site"));
  return snap.exists() ? snap.data() : {};
}

export async function saveSiteSettings(payload) {
  const { db, firestoreMod } = await getAdminFirebase();
  const { doc, setDoc, serverTimestamp } = firestoreMod;
  await setDoc(
    doc(db, "settings", "site"),
    { ...payload, updatedAt: serverTimestamp() },
    { merge: true }
  );
  clearPublicCacheIfSharedOrigin("settings");
  triggerLocalEmulatorSync();
  logAdminAction("UPDATE_SETTINGS", "settings", "site", "Updated website settings");
}

export async function fetchCollectionList(collectionName, { orderField = "order", orderDir = "asc", maxItems = 100 } = {}) {
  const { db, firestoreMod } = await getAdminFirebase();
  const { collection, query, limit, getDocs } = firestoreMod;
  const q = query(collection(db, collectionName), limit(maxItems));
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  items.sort((a, b) => {
    if (orderField === "date" || orderField === "createdAt" || orderField === "timestamp" || orderField === "submittedAt") {
      const am = toMs(a[orderField] || a.createdAt);
      const bm = toMs(b[orderField] || b.createdAt);
      return orderDir === "desc" ? bm - am : am - bm;
    }
    const ao = typeof a[orderField] === "number" ? a[orderField] : 9999;
    const bo = typeof b[orderField] === "number" ? b[orderField] : 9999;
    return orderDir === "desc" ? bo - ao : ao - bo;
  });

  return items;
}

export async function fetchPaginatedCollection(
  collectionName,
  {
    orderField = "createdAt",
    orderDir = "desc",
    pageSize = 15,
    cursorDoc = null,
    whereClauses = []
  } = {}
) {
  const { db, firestoreMod } = await getAdminFirebase();
  const { collection, query, where, orderBy, limit, startAfter, getDocs } = firestoreMod;

  const constraints = [];
  for (const [field, op, val] of whereClauses) {
    constraints.push(where(field, op, val));
  }
  constraints.push(orderBy(orderField, orderDir));
  if (cursorDoc) {
    constraints.push(startAfter(cursorDoc));
  }
  constraints.push(limit(pageSize + 1));

  const q = query(collection(db, collectionName), ...constraints);
  const snap = await getDocs(q);
  const hasMore = snap.docs.length > pageSize;
  const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: docs.map((d) => ({ id: d.id, ...d.data() })),
    lastDoc: docs.length ? docs[docs.length - 1] : null,
    hasMore
  };
}

export async function saveEntity(collectionName, id, payload, logLabel = "") {
  const { db, firestoreMod } = await getAdminFirebase();
  const { collection, doc, addDoc, setDoc, serverTimestamp } = firestoreMod;

  if (id) {
    await setDoc(
      doc(db, collectionName, id),
      { ...payload, updatedAt: serverTimestamp() },
      { merge: true }
    );
    clearPublicCacheIfSharedOrigin(collectionName);
    triggerLocalEmulatorSync();
    logAdminAction("UPDATE", collectionName, id, logLabel || `Updated ${collectionName} (${id})`);
    return id;
  } else {
    const ref = await addDoc(collection(db, collectionName), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    clearPublicCacheIfSharedOrigin(collectionName);
    triggerLocalEmulatorSync();
    logAdminAction("CREATE", collectionName, ref.id, logLabel || `Created ${collectionName} (${ref.id})`);
    return ref.id;
  }
}

export async function deleteEntity(
  collectionName,
  id,
  logLabel = "",
  cloudinaryPublicId = "",
  resourceType = "image"
) {
  const { db, firestoreMod } = await getAdminFirebase();
  const { doc, deleteDoc } = firestoreMod;
  await deleteDoc(doc(db, collectionName, id));
  clearPublicCacheIfSharedOrigin(collectionName);
  triggerLocalEmulatorSync();

  if (cloudinaryPublicId && cloudinaryPublicId.startsWith("asha-centre/")) {
    callFn("deleteCloudinaryAsset", { publicId: cloudinaryPublicId, resourceType }).catch(() => {});
  }

  logAdminAction("DELETE", collectionName, id, logLabel || `Deleted ${collectionName} (${id})`);
}

function toMs(v) {
  if (!v) return 0;
  if (typeof v.toMillis === "function") return v.toMillis();
  if (typeof v.toDate === "function") return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/* ==========================================================================
   Cloudinary Signed Upload (Secrets Stay in Cloud Functions)
   ========================================================================== */

async function uploadMediaToCloudinary(file, folder = "gallery", onProgress = () => {}, resourceType = "image") {
  if (!file) throw new Error("No file selected.");
  const isVideo = resourceType === "video";
  const allowedSet = isVideo ? ALLOWED_VIDEO_TYPES : ALLOWED_IMAGE_TYPES;
  const maxBytes = isVideo ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES;

  if (!allowedSet.has(file.type)) {
    throw new Error(
      isVideo
        ? "Unsupported video type. Please upload MP4, WebM, MOV, or OGG."
        : "Unsupported file type. Please upload JPG, PNG, WebP, GIF, SVG, or ICO."
    );
  }
  if (file.size > maxBytes) {
    throw new Error(isVideo ? "Video size must be 50 MB or less." : "Image / GIF size must be 10 MB or less.");
  }

  const sigData = await callFn("getCloudinaryUploadSignature", { folder });

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sigData.apiKey);
  formData.append("timestamp", String(sigData.timestamp));
  formData.append("signature", sigData.signature);
  formData.append("folder", sigData.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sigData.cloudName}/${isVideo ? "video" : "image"}/upload`);

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const res = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && res.secure_url) {
          resolve({ url: res.secure_url, publicId: res.public_id || "" });
        } else {
          reject(new Error(res.error?.message || "Cloudinary upload failed."));
        }
      } catch {
        reject(new Error("Invalid response from Cloudinary."));
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error during Cloudinary upload.")));
    xhr.send(formData);
  });
}

export function uploadImageToCloudinary(file, folder = "gallery", onProgress = () => {}) {
  return uploadMediaToCloudinary(file, folder, onProgress, "image");
}

export function uploadVideoToCloudinary(file, folder = "videos", onProgress = () => {}) {
  return uploadMediaToCloudinary(file, folder, onProgress, "video");
}

export function getAdminErrorMessage(err) {
  if (!err) return "Operation failed.";
  const code = err.code || "";
  const msg = String(err.message || "");
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "Invalid administrator email or password.";
  }
  if (code.includes("permission-denied")) {
    return msg || "Permission denied for your administrator role.";
  }
  if (code.includes("functions/failed-precondition")) {
    return msg || "Required backend configuration is missing.";
  }
  if (code.includes("functions/internal") || code.includes("functions/unavailable") || code.includes("functions/not-found") || msg.toLowerCase() === "internal") {
    return "Backend Cloud Functions are not deployed or unreachable on 'rahulkumar-7ac70'. Run local emulators or deploy with: firebase deploy --only firestore,functions,hosting";
  }
  return msg || "Unable to complete the request.";
}
