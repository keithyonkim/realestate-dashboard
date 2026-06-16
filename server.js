const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const { createListingRepository } = require("./listing-repository.js");
const { createConsultationRepository } = require("./consultation-repository.js");
const { createBackupService } = require("./backup-service.js");

const APP_ROOT = __dirname;
const DATA_ROOT = path.join(APP_ROOT, "data");
const DATABASE_PATH = path.join(DATA_ROOT, "real-estate-office.sqlite");
const HOST = getArgumentValue("--host") || process.env.REAL_ESTATE_OFFICE_HOST || "127.0.0.1";
const PORT = Number(getArgumentValue("--port") || process.env.REAL_ESTATE_OFFICE_PORT || 4173);
const OPEN_BROWSER = process.argv.includes("--open-browser");
const AUTO_SHUTDOWN = process.argv.includes("--auto-shutdown");
const HEARTBEAT_TIMEOUT_MS = 6000;
const HEARTBEAT_CHECK_INTERVAL_MS = 2000;
const STATIC_FILES = new Set([
  "index.html",
  "styles.css",
  "config.js",
  "listing-data.js",
  "csv-utils.js",
  "csv-data.js",
  "xlsx-data.js",
  "office-ui-utils.js",
  "database-api.js",
  "dom-elements.js",
  "app-ui.js",
  "search-ui.js",
  "app.js",
  "keepalive.js",
  "consultations.html",
  "consultations.css",
  "consultation-api.js",
  "consultations-ui.js",
  "consultations.js",
  "consultation-data.js",
  "data-management.html",
  "data-management.css",
  "data-management.js",
]);
const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function getArgumentValue(name) {
  const prefix = `${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : "";
}

function openLocalBrowser() {
  const url = `http://127.0.0.1:${PORT}`;

  if (process.platform === "win32") {
    execFile("cmd.exe", ["/c", "start", "", url], { windowsHide: true });
    return;
  }

  console.log(`브라우저에서 열어 주세요: ${url}`);
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 5 * 1024 * 1024) {
      throw new Error("요청 데이터가 너무 큽니다.");
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function sendError(response, statusCode, error) {
  sendJson(response, statusCode, {
    error: error instanceof Error ? error.message : String(error),
  });
}

function sendNotFound(response, message) {
  sendJson(response, 404, { error: message });
}

function sendStaticFile(response, pathname) {
  const fileName = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");

  if (!STATIC_FILES.has(fileName)) {
    sendNotFound(response, "파일을 찾을 수 없습니다.");
    return;
  }

  const filePath = path.join(APP_ROOT, fileName);
  const contentType = CONTENT_TYPES[path.extname(fileName)] || "application/octet-stream";

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendNotFound(response, "파일을 찾을 수 없습니다.");
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
    });
    response.end(content);
  });
}

fs.mkdirSync(DATA_ROOT, { recursive: true });

const database = new DatabaseSync(DATABASE_PATH);
database.exec(fs.readFileSync(path.join(APP_ROOT, "schema.sql"), "utf8"));
migrateDatabase(database);

// 기존 데이터베이스에 새 컬럼이 없으면 데이터 손실 없이 추가한다.
function migrateDatabase(db) {
  ensureColumn(db, "listings", "exclusive_pyeong", "TEXT NOT NULL DEFAULT ''");
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (columns.some((info) => info.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

const listings = createListingRepository(database);
const consultations = createConsultationRepository(database);
const backups = createBackupService({
  backupRoot: path.join(DATA_ROOT, "backups"),
  listings,
  consultations,
});

fs.mkdirSync(backups.getBackupRoot(), { recursive: true });

function createAutomaticBackup() {
  try {
    return backups.writeAllBackups();
  } catch (error) {
    console.error("Automatic backup failed:", error);
    return null;
  }
}

async function handleListingRequest(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/listings") {
    sendJson(response, 200, { items: listings.list() });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/listings") {
    const body = await readJsonBody(request);
    const item = listings.create(body.listing || {});
    const backup = createAutomaticBackup();
    sendJson(response, 201, { item, backup });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/listings/import") {
    const body = await readJsonBody(request);
    const items = Array.isArray(body.listings) ? body.listings : [];
    const importedItems = listings.importMany(items);
    const backup = createAutomaticBackup();
    sendJson(response, 201, { items: importedItems, backup });
    return true;
  }

  if (request.method === "DELETE" && url.pathname === "/api/listings") {
    listings.deleteAll();
    const backup = createAutomaticBackup();
    sendJson(response, 200, { ok: true, backup });
    return true;
  }

  const completedMatch = url.pathname.match(/^\/api\/listings\/([^/]+)\/completed$/);
  if (completedMatch && request.method === "PATCH") {
    const id = decodeURIComponent(completedMatch[1]);
    const body = await readJsonBody(request);
    const item = listings.setCompleted(id, Boolean(body.completed), body.completedAt);

    if (!item) {
      sendNotFound(response, "매물을 찾을 수 없습니다.");
      return true;
    }

    const backup = createAutomaticBackup();
    sendJson(response, 200, { item, backup });
    return true;
  }

  const listingMatch = url.pathname.match(/^\/api\/listings\/([^/]+)$/);
  if (listingMatch && request.method === "PUT") {
    const id = decodeURIComponent(listingMatch[1]);
    const body = await readJsonBody(request);
    const item = listings.update(id, body.listing || {});

    if (!item) {
      sendNotFound(response, "매물을 찾을 수 없습니다.");
      return true;
    }

    const backup = createAutomaticBackup();
    sendJson(response, 200, { item, backup });
    return true;
  }

  if (listingMatch && request.method === "DELETE") {
    const id = decodeURIComponent(listingMatch[1]);

    if (!listings.delete(id)) {
      sendNotFound(response, "매물을 찾을 수 없습니다.");
      return true;
    }

    const backup = createAutomaticBackup();
    sendJson(response, 200, { ok: true, backup });
    return true;
  }

  return false;
}

async function handleConsultationRequest(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/consultations") {
    sendJson(response, 200, { items: consultations.list() });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/consultations") {
    const body = await readJsonBody(request);
    const item = consultations.create(body.item || {});
    const backup = createAutomaticBackup();
    sendJson(response, 201, { item, backup });
    return true;
  }

  if (request.method === "POST" && url.pathname === "/api/consultations/import") {
    const body = await readJsonBody(request);
    const items = Array.isArray(body.items) ? body.items : [];
    const importedItems = consultations.importMany(items);
    const backup = createAutomaticBackup();
    sendJson(response, 201, { items: importedItems, backup });
    return true;
  }

  const consultationMatch = url.pathname.match(/^\/api\/consultations\/([^/]+)$/);
  if (consultationMatch && request.method === "PUT") {
    const id = decodeURIComponent(consultationMatch[1]);
    const body = await readJsonBody(request);
    const item = consultations.update(id, body.item || {});

    if (!item) {
      sendNotFound(response, "상담 기록을 찾을 수 없습니다.");
      return true;
    }

    const backup = createAutomaticBackup();
    sendJson(response, 200, { item, backup });
    return true;
  }

  if (consultationMatch && request.method === "DELETE") {
    const id = decodeURIComponent(consultationMatch[1]);

    if (!consultations.delete(id)) {
      sendNotFound(response, "상담 기록을 찾을 수 없습니다.");
      return true;
    }

    const backup = createAutomaticBackup();
    sendJson(response, 200, { ok: true, backup });
    return true;
  }

  return false;
}

async function handleApiRequest(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true, database: DATABASE_PATH, backupFolder: backups.getBackupRoot() });
    return;
  }

  if (url.pathname === "/api/heartbeat") {
    markHeartbeat();
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/settings/global-memo") {
    sendJson(response, 200, { value: listings.getGlobalMemo() });
    return;
  }

  if (request.method === "PUT" && url.pathname === "/api/settings/global-memo") {
    const body = await readJsonBody(request);
    listings.saveGlobalMemo(body.value);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (await handleListingRequest(request, response, url)) return;
  if (await handleConsultationRequest(request, response, url)) return;

  sendNotFound(response, "지원하지 않는 요청입니다.");
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);

    if (url.pathname.startsWith("/api/")) {
      await handleApiRequest(request, response, url);
      return;
    }

    if (request.method !== "GET") {
      sendJson(response, 405, { error: "지원하지 않는 요청입니다." });
      return;
    }

    sendStaticFile(response, decodeURIComponent(url.pathname));
  } catch (error) {
    console.error(error);
    sendError(response, error instanceof SyntaxError ? 400 : 500, error);
  }
});

let lastHeartbeat = 0;
let heartbeatSeen = false;

function markHeartbeat() {
  lastHeartbeat = Date.now();
  heartbeatSeen = true;
}

// --auto-shutdown(EXE 실행)일 때: 브라우저 창을 닫아 heartbeat가 끊기면 서버를 스스로 종료한다.
function startAutoShutdownWatcher() {
  const timer = setInterval(() => {
    if (!heartbeatSeen) return;
    if (Date.now() - lastHeartbeat <= HEARTBEAT_TIMEOUT_MS) return;

    clearInterval(timer);
    console.log("브라우저 창이 닫혀 서버를 종료합니다.");
    server.close(() => {
      try {
        database.close();
      } catch {
        // 이미 닫혔거나 종료 중인 경우 무시한다.
      }
      process.exit(0);
    });
    // 연결이 남아 close가 지연되더라도 확실히 종료한다.
    setTimeout(() => process.exit(0), 1500).unref();
  }, HEARTBEAT_CHECK_INTERVAL_MS);
  timer.unref();
}

server.listen(PORT, HOST, () => {
  console.log(`간편 부동산 장부 SQLite 서버가 실행되었습니다: http://${HOST}:${PORT}`);
  console.log(`데이터베이스 파일: ${DATABASE_PATH}`);
  if (AUTO_SHUTDOWN) startAutoShutdownWatcher();
  if (OPEN_BROWSER) openLocalBrowser();
});

module.exports = { server, database, DATABASE_PATH };
