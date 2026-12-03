/**
 * Fast Local Development Web Server for ASHA COMPUTER EDUCATION CENTER
 * Serves Public Website (port 5000) and Separate Admin Panel (port 5002).
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const PUBLIC_DIR = path.resolve(__dirname, "../public");
const ADMIN_DIR = path.resolve(__dirname, "../admin");
const EMULATOR_DATA_DIR = path.resolve(__dirname, "../emulator-data");

let exportInFlight = false;
let exportQueued = false;
let exportTimer = null;

async function exportEmulatorSnapshot() {
  if (exportInFlight) {
    exportQueued = true;
    return false;
  }
  exportInFlight = true;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch("http://127.0.0.1:4400/_admin/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: EMULATOR_DATA_DIR, initiatedBy: "dev-server" }),
      signal: controller.signal
    });
    clearTimeout(t);
    return resp.ok;
  } catch {
    return false;
  } finally {
    exportInFlight = false;
    if (exportQueued) {
      exportQueued = false;
      setTimeout(() => { exportEmulatorSnapshot(); }, 400);
    }
  }
}

function scheduleEmulatorExport(delayMs = 1200) {
  if (exportTimer) clearTimeout(exportTimer);
  exportTimer = setTimeout(() => {
    exportTimer = null;
    exportEmulatorSnapshot();
  }, delayMs);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

function createStaticServer(rootDir, { fallbackAssetsDir = null, notFoundFile = "404.html" } = {}) {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    let relPath = decodeURIComponent(reqUrl.pathname);

    if (relPath === "/__sync-emulator" && req.method === "POST") {
      scheduleEmulatorExport(800);
      res.writeHead(202, { "Content-Type": "application/json; charset=utf-8" });
      res.end('{"scheduled":true}');
      return;
    }

    if (relPath === "/") relPath = "/index.html";

    // Prevent path traversal
    const safeRel = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
    let filePath = path.join(rootDir, safeRel);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // cleanUrls support (/status -> /status.html)
      if (!path.extname(filePath) && fs.existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      } else if (fallbackAssetsDir && relPath.startsWith("/assets/")) {
        const assetPath = path.join(fallbackAssetsDir, safeRel.replace(/^[/\\]?assets[/\\]?/, ""));
        if (fs.existsSync(assetPath) && fs.statSync(assetPath).isFile()) {
          filePath = assetPath;
        }
      }
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const notFoundPath = path.join(rootDir, notFoundFile);
      if (fs.existsSync(notFoundPath)) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        fs.createReadStream(notFoundPath).pipe(res);
      } else {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const isHtml = ext === ".html";
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": isHtml ? "no-cache" : "public, max-age=300"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const publicServer = createStaticServer(PUBLIC_DIR);
const adminServer = createStaticServer(ADMIN_DIR, {
  fallbackAssetsDir: path.join(PUBLIC_DIR, "assets"),
  notFoundFile: "index.html"
});

publicServer.listen(5000, "127.0.0.1", () => {
  console.log("Public Website running at: http://127.0.0.1:5000/");
});

adminServer.listen(5002, "127.0.0.1", () => {
  console.log("Admin Panel running at:    http://127.0.0.1:5002/");
});

// Periodically snapshot emulator data so local Admin uploads persist across restarts
setInterval(() => {
  exportEmulatorSnapshot();
}, 45000);

process.on("SIGINT", async () => {
  await exportEmulatorSnapshot();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await exportEmulatorSnapshot();
  process.exit(0);
});
