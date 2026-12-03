import {
  firebaseConfig,
  functionsRegion,
  INSTITUTE_DEFAULTS,
  isFirebaseConfigured,
  netlifyApiBaseUrl
} from "./firebase-config.js";

const FIREBASE_CDN = "https://www.gstatic.com/firebasejs/11.4.0";
const CACHE_PREFIX = "asha_pub_v1_";

export class FirebaseNotConfiguredError extends Error {
  constructor(message = "Firebase is not configured. Update public/js/firebase-config.js to connect your backend.") {
    super(message);
    this.name = "FirebaseNotConfiguredError";
  }
}

let cachedContext = null;
let cachedContextPromise = null;
let cachedEmulatorFlag = null;

/* ==========================================================================
   Fast Local SWR Cache (Instant Paint on Repeat Loads & Page Transitions)
   ========================================================================== */
export function readPublicCache(key, maxAgeMs = 1000 * 60 * 60 * 12) {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== "number") return null;
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writePublicCache(key, data) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedSiteSettings() {
  const cached = readPublicCache("settings_site");
  if (!cached) return null;
  return { ...INSTITUTE_DEFAULTS, ...cached, _configured: isFirebaseConfigured(), _fromCache: true };
}

export function getCachedPublishedCollection(collectionName) {
  return readPublicCache(`col_${collectionName}`);
}

async function isLocalEmulatorRunning() {
  if (cachedEmulatorFlag !== null) return cachedEmulatorFlag;
  const host = window.location.hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    cachedEmulatorFlag = false;
    return false;
  }

  try {
    const ssVal = sessionStorage.getItem("asha_emu_probe");
    if (ssVal) {
      const parsed = JSON.parse(ssVal);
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

async function getFirebaseContext() {
  if (!isFirebaseConfigured()) {
    throw new FirebaseNotConfiguredError();
  }
  if (cachedContext) return cachedContext;
  if (cachedContextPromise) return cachedContextPromise;

  cachedContextPromise = (async () => {
    const [appMod, firestoreMod, authMod, functionsMod, useEmulator] = await Promise.all([
      import(`${FIREBASE_CDN}/firebase-app.js`),
      import(`${FIREBASE_CDN}/firebase-firestore.js`),
      import(`${FIREBASE_CDN}/firebase-auth.js`),
      import(`${FIREBASE_CDN}/firebase-functions.js`),
      isLocalEmulatorRunning()
    ]);

    const app = appMod.getApps().length
      ? appMod.getApp()
      : appMod.initializeApp(firebaseConfig);

    const db = firestoreMod.getFirestore(app);
    const auth = authMod.getAuth(app);
    const functions = functionsMod.getFunctions(app, functionsRegion);

    if (useEmulator) {
      authMod.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      firestoreMod.connectFirestoreEmulator(db, "127.0.0.1", 8080);
      functionsMod.connectFunctionsEmulator(functions, "127.0.0.1", 5001);
    }

    cachedContext = {
      app,
      db,
      auth,
      functions,
      useEmulator,
      firestoreMod,
      authMod,
      functionsMod
    };

    return cachedContext;
  })();

  return cachedContextPromise;
}

// Pre-warm Firebase SDK module imports immediately in the background
if (isFirebaseConfigured()) {
  getFirebaseContext().catch(() => {});
}

/**
 * Fetches site-wide settings from `settings/site` merged with INSTITUTE_DEFAULTS.
 */
export async function fetchSiteSettings() {
  if (!isFirebaseConfigured()) {
    return { ...INSTITUTE_DEFAULTS, _configured: false };
  }

  const { db, firestoreMod } = await getFirebaseContext();
  const { doc, getDoc } = firestoreMod;

  const snap = await getDoc(doc(db, "settings", "site"));
  const remote = snap.exists() ? snap.data() : {};
  writePublicCache("settings_site", remote);

  return {
    ...INSTITUTE_DEFAULTS,
    ...remote,
    _configured: true,
    _hasRemoteSettings: snap.exists()
  };
}

/**
 * Fetches published documents from a public Firestore collection.
 * Always filters `where("published", "==", true)` to satisfy Firestore security rules.
 */
export async function fetchPublishedCollection(collectionName, { maxItems = 50, sortBy = "order", sortDir = "asc" } = {}) {
  const { db, firestoreMod } = await getFirebaseContext();
  const { collection, query, where, limit, getDocs } = firestoreMod;

  const q = query(
    collection(db, collectionName),
    where("published", "==", true),
    limit(maxItems)
  );

  const snap = await getDocs(q);
  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  items.sort((a, b) => {
    if (sortBy === "date") {
      const da = toMillis(a.date || a.createdAt);
      const dbMs = toMillis(b.date || b.createdAt);
      return sortDir === "desc" ? dbMs - da : da - dbMs;
    }
    const oa = typeof a.order === "number" ? a.order : 9999;
    const ob = typeof b.order === "number" ? b.order : 9999;
    return sortDir === "desc" ? ob - oa : oa - ob;
  });

  writePublicCache(`col_${collectionName}`, items);
  return items;
}

function toMillis(val) {
  if (!val) return 0;
  if (typeof val.toMillis === "function") return val.toMillis();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  if (val.seconds) return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Fetches a single published course by document ID or slug.
 */
export async function fetchCourseByIdOrSlug(idOrSlug) {
  const { db, firestoreMod } = await getFirebaseContext();
  const { doc, getDoc, collection, query, where, limit, getDocs } = firestoreMod;

  if (!idOrSlug) return null;

  // Check cached courses list first for instant hit
  const cachedList = getCachedPublishedCollection("courses");
  const fromList = Array.isArray(cachedList)
    ? cachedList.find((c) => c.id === idOrSlug || c.slug === idOrSlug)
    : null;

  try {
    const byId = await getDoc(doc(db, "courses", idOrSlug));
    if (byId.exists() && byId.data().published === true) {
      return { id: byId.id, ...byId.data() };
    }
  } catch {
    // Fallback to slug query
  }

  const q = query(
    collection(db, "courses"),
    where("published", "==", true),
    where("slug", "==", idOrSlug),
    limit(1)
  );
  const snap = await getDocs(q);
  if (!snap.empty) {
    const first = snap.docs[0];
    return { id: first.id, ...first.data() };
  }
  return fromList || null;
}

function shouldUseNetlifyApi(useEmulator) {
  if (useEmulator) return false;
  const host = window.location.hostname || "";
  if (host.endsWith(".web.app") || host.endsWith(".firebaseapp.com")) {
    return false;
  }
  return true;
}

async function callBackendFunction(name, payload) {
  const { auth, functions, functionsMod, useEmulator } = await getFirebaseContext();
  if (!shouldUseNetlifyApi(useEmulator)) {
    const fn = functionsMod.httpsCallable(functions, name);
    const response = await fn(payload);
    return response.data;
  }

  const base = (netlifyApiBaseUrl || "/.netlify/functions/api").replace(/\/+$/, "");
  const headers = { "Content-Type": "application/json" };
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch(`${base}/${encodeURIComponent(name)}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ data: payload || {} })
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok || json.error) {
    const err = new Error(json?.error?.message || `Backend request failed (${resp.status}).`);
    err.code = `functions/${json?.error?.code || "internal"}`;
    throw err;
  }
  return json.result;
}

export async function submitApplication(payload) {
  return callBackendFunction("submitApplication", payload);
}

export async function checkApplicationStatus(payload) {
  return callBackendFunction("checkApplicationStatus", payload);
}

export async function verifyCertificate(payload) {
  return callBackendFunction("verifyCertificate", payload);
}

export async function submitContactMessage(payload) {
  return callBackendFunction("submitContactMessage", payload);
}

export async function fetchStudentPortalData() {
  return callBackendFunction("getStudentPortalData", {});
}

export async function registerStudentPortalProfile(payload) {
  return callBackendFunction("registerStudentPortalProfile", payload);
}

/* ==========================================================================
   Student Authentication (Firebase Auth)
   ========================================================================== */
export async function loginStudent(email, password) {
  const { auth, authMod } = await getFirebaseContext();
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

let pendingRegistrationPromise = null;

export function awaitPendingStudentRegistration() {
  return pendingRegistrationPromise || Promise.resolve();
}

export async function registerStudentAccount(name, email, password, mobileNumber) {
  const { auth, authMod } = await getFirebaseContext();
  pendingRegistrationPromise = (async () => {
    const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await authMod.updateProfile(cred.user, { displayName: name }).catch(() => {});
    }
    await registerStudentPortalProfile({ name, mobileNumber });
    return cred.user;
  })();
  try {
    return await pendingRegistrationPromise;
  } finally {
    pendingRegistrationPromise = null;
  }
}

export async function sendStudentPasswordReset(email) {
  const { auth, authMod } = await getFirebaseContext();
  await authMod.sendPasswordResetEmail(auth, email);
}

export async function logoutStudent() {
  const { auth, authMod } = await getFirebaseContext();
  await authMod.signOut(auth);
}

export async function observeStudentAuth(callback) {
  const { auth, authMod } = await getFirebaseContext();
  return authMod.onAuthStateChanged(auth, callback);
}

export function getFriendlyErrorMessage(err) {
  if (!err) return "Something went wrong. Please try again.";
  if (err instanceof FirebaseNotConfiguredError) return err.message;

  const code = err.code || "";
  if (code.includes("user-disabled")) {
    return "Your student account has been disabled by the institute. Please contact the office.";
  }
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "Invalid email or password. Please check your credentials.";
  }
  if (code.includes("email-already-in-use")) {
    return "An account with this email already exists. Please sign in or reset your password.";
  }
  if (code.includes("weak-password")) {
    return "Password is too weak. Please use at least 6 characters.";
  }
  if (code.includes("too-many-requests")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (code.includes("functions/not-found") || code.includes("not-found")) {
    return err.message || "Record not found.";
  }
  if (
    code.includes("functions/unavailable") ||
    code.includes("functions/internal") ||
    String(err.message || "").toLowerCase() === "internal"
  ) {
    return "Backend service is currently unavailable. Ensure Firebase Cloud Functions (or local emulators) are running.";
  }
  if (code.includes("permission-denied")) {
    return err.message || "Access denied by security policy.";
  }
  return err.message || "Unable to process your request right now.";
}
