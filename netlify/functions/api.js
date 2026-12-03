const { cert, getApp, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { createHandlers } = require("../../functions/handlers");

class HttpsError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "HttpsError";
    this.code = code || "internal";
  }
}

const ERROR_STATUS_MAP = {
  "invalid-argument": 400,
  "failed-precondition": 412,
  unauthenticated: 401,
  "permission-denied": 403,
  "not-found": 404,
  "already-exists": 409,
  "resource-exhausted": 429,
  internal: 500
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

let cachedHandlers = null;
let cachedAuthAdmin = null;

function parseServiceAccount(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    return JSON.parse(trimmed);
  }
  const decoded = Buffer.from(trimmed, "base64").toString("utf8");
  return JSON.parse(decoded);
}

function getRuntime() {
  if (!getApps().length) {
    const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
    if (rawSa) {
      const sa = parseServiceAccount(rawSa);
      initializeApp({ credential: cert(sa), projectId: sa.project_id });
    } else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      initializeApp({ projectId: process.env.GCLOUD_PROJECT || "rahulkumar-7ac70" });
    } else {
      initializeApp();
    }
  } else {
    getApp();
  }

  if (!cachedHandlers) {
    cachedAuthAdmin = getAuth();
    cachedHandlers = createHandlers({
      db: getFirestore(),
      authAdmin: cachedAuthAdmin,
      FieldValue,
      HttpsError
    });
  }

  return { handlers: cachedHandlers, authAdmin: cachedAuthAdmin };
}

function extractFunctionName(eventPath = "") {
  const cleaned = String(eventPath).split("?")[0].replace(/\/+$/, "");
  const parts = cleaned.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "";
  if (last === "api") return "";
  return last;
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(payload)
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return jsonResponse(405, {
      error: { code: "invalid-argument", message: "Only POST requests are supported." }
    });
  }

  const fnName = extractFunctionName(event.path);
  if (!fnName) {
    return jsonResponse(404, {
      error: { code: "not-found", message: "Function endpoint name is required." }
    });
  }

  let runtime;
  try {
    runtime = getRuntime();
  } catch (initErr) {
    console.error("Netlify API Firebase Admin init error:", initErr);
    return jsonResponse(500, {
      error: {
        code: "internal",
        message: "Server configuration missing FIREBASE_SERVICE_ACCOUNT_JSON environment variable."
      }
    });
  }

  const handlerFn = runtime.handlers[fnName];
  if (typeof handlerFn !== "function") {
    return jsonResponse(404, {
      error: { code: "not-found", message: `Unknown function: ${fnName}` }
    });
  }

  let body = {};
  if (event.body) {
    try {
      const raw = event.isBase64Encoded
        ? Buffer.from(event.body, "base64").toString("utf8")
        : event.body;
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return jsonResponse(400, {
        error: { code: "invalid-argument", message: "Invalid JSON request body." }
      });
    }
  }

  const data = body && typeof body === "object" && "data" in body ? body.data : body;

  let auth = null;
  const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  if (match && match[1]) {
    try {
      const decoded = await runtime.authAdmin.verifyIdToken(match[1].trim());
      auth = { uid: decoded.uid, token: decoded };
    } catch (tokenErr) {
      return jsonResponse(401, {
        error: { code: "unauthenticated", message: "Invalid or expired authentication token." }
      });
    }
  }

  try {
    const result = await handlerFn({ data: data || {}, auth });
    return jsonResponse(200, { result });
  } catch (err) {
    const code = err instanceof HttpsError ? err.code : "internal";
    const status = ERROR_STATUS_MAP[code] || 500;
    const message =
      err instanceof HttpsError
        ? err.message
        : process.env.NETLIFY_DEV
        ? err?.message || "Internal server error."
        : "Internal server error.";
    if (status >= 500) {
      console.error(`Error in ${fnName}:`, err);
    }
    return jsonResponse(status, { error: { code, message } });
  }
};
