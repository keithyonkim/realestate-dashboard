const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

process.env.REAL_ESTATE_OFFICE_HOST = "127.0.0.1";
process.env.REAL_ESTATE_OFFICE_PORT = "4195";

const { server, database, DATABASE_PATH } = require("./server.js");
const BASE_URL = "http://127.0.0.1:4195";
const BACKUP_ROOT = path.join(path.dirname(DATABASE_PATH), "backups");
const LISTING_BACKUP_PATH = path.join(BACKUP_ROOT, "매물장_자동백업.csv");
const CONSULTATION_BACKUP_PATH = path.join(BACKUP_ROOT, "상담메모장_자동백업.csv");

async function request(pathname, options = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(`${response.status}: ${JSON.stringify(body)}`);
  }

  return body;
}

async function requestText(pathname) {
  const response = await fetch(`${BASE_URL}${pathname}`);
  assert.equal(response.status, 200);
  return response.text();
}

function readBackupFile(filePath) {
  assert.ok(fs.existsSync(filePath), `Backup file should exist: ${filePath}`);
  const text = fs.readFileSync(filePath, "utf8");
  assert.equal(text.charCodeAt(0), 0xfeff);
  return text;
}

function testCsvCompatibility() {
  const context = vm.createContext({
    console,
    Date,
    Math,
    String,
    window: {
      crypto: {
        randomUUID: () => "csv-test-id",
      },
    },
  });
  const files = ["config.js", "listing-data.js", "csv-utils.js", "csv-data.js"];
  const source = files
    .map((file) => fs.readFileSync(path.join(__dirname, file), "utf8"))
    .join("\n");

  vm.runInContext(
    `${source}
    globalThis.csvTestApi = { parseListingsFromCsvText, buildCsvText };`,
    context,
  );

  const legacyCsv = [
    '"등록날짜","물건종류","거래유형","단지명","평형","동","호","가격","이사일/만기일","집상태","거주","전입가능여부","부가세여부","사업자여부","상태","거래완료일","메모","물건지 부동산"',
    '"2026.06.02","아파트","매매","테스트단지","34평","101동","1203호","18억","","","주인거주","가능","부가세없음","없음","진행중","","CSV 호환 확인","테스트부동산"',
  ].join("\n");

  const imported = context.csvTestApi.parseListingsFromCsvText(legacyCsv);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].complexName, "테스트단지");
  assert.equal(imported[0].registrationDate, "2026-06-02");

  const exported = context.csvTestApi.buildCsvText(imported);
  assert.match(exported, /"테스트단지"/);
  assert.equal(context.csvTestApi.parseListingsFromCsvText(exported).length, 1);
}

function testConsultationCsvCompatibility() {
  const context = vm.createContext({
    console,
    Date,
    Math,
    String,
    Blob,
    TextEncoder,
    Uint8Array,
    DataView,
    window: {
      crypto: {
        randomUUID: () => "csv-test-id",
      },
    },
  });
  const files = [
    "config.js",
    "listing-data.js",
    "csv-utils.js",
    "csv-data.js",
    "xlsx-data.js",
    "consultation-data.js",
  ];
  const source = files
    .map((file) => fs.readFileSync(path.join(__dirname, file), "utf8"))
    .join("\n");

  vm.runInContext(
    `${source}
    globalThis.consultationCsvTestApi = {
      parseConsultationsFromCsvText,
      buildConsultationCsvText,
      buildConsultationXlsxBlob,
    };`,
    context,
  );

  const csv = [
    '"상담일","연락처","유입경로","거래유형","매물종류","단지명","금액조건","희망면적","방개수","입주희망일","꼭필요한조건","상담메모","진행상태","다음연락일시","다음에할일","개인정보동의"',
    '"2026.06.02","010-1234-5678","전화","매매","아파트","상담테스트단지","20억 이하","84㎡","3개","협의","남향","CSV 상담 호환 확인","신규 상담","2026.06.03 14:30","전화하기","동의"',
  ].join("\n");

  const imported = context.consultationCsvTestApi.parseConsultationsFromCsvText(csv);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].complexName, "상담테스트단지");
  assert.equal(imported[0].consultationDate, "2026-06-02");
  assert.equal(imported[0].followUpAt, "2026-06-03T14:30");
  assert.equal(imported[0].privacyConsent, true);

  const exported = context.consultationCsvTestApi.buildConsultationCsvText(imported);
  assert.match(exported, /"상담테스트단지"/);
  assert.equal(context.consultationCsvTestApi.parseConsultationsFromCsvText(exported).length, 1);

  const xlsxBlob = context.consultationCsvTestApi.buildConsultationXlsxBlob(imported);
  assert.equal(xlsxBlob.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.ok(xlsxBlob.size > 0);
}

function testSearchColumnSorting() {
  const context = vm.createContext({
    console,
    Date,
    Math,
    String,
    localStorage: {
      getItem: () => null,
      setItem: () => {},
    },
    window: {
      crypto: {
        randomUUID: () => "sort-test-id",
      },
    },
  });
  const files = ["config.js", "listing-data.js", "office-ui-utils.js", "search-ui.js"];
  const source = files
    .map((file) => fs.readFileSync(path.join(__dirname, file), "utf8"))
    .join("\n");

  vm.runInContext(
    `${source}
    globalThis.searchSortTestApi = { sortListingsByColumn, compareSmartSearchValues };`,
    context,
  );

  const items = [
    { complexName: "나래아파트", sizePyeong: "10", price: "3억", registrationDate: "2026-06-01", createdAt: 1 },
    { complexName: "가온아파트", sizePyeong: "2", price: "20억", registrationDate: "2026-06-02", createdAt: 2 },
    { complexName: "101동", sizePyeong: "34", price: "8억", registrationDate: "2026-06-03", createdAt: 3 },
  ];

  assert.deepEqual(
    [...items].sort((a, b) => context.searchSortTestApi.sortListingsByColumn(a, b, "complexName", "asc")).map((item) => item.complexName),
    ["가온아파트", "나래아파트", "101동"],
  );
  assert.deepEqual(
    [...items].sort((a, b) => context.searchSortTestApi.sortListingsByColumn(a, b, "complexName", "desc")).map((item) => item.complexName),
    ["나래아파트", "가온아파트", "101동"],
  );
  assert.deepEqual(
    [...items].sort((a, b) => context.searchSortTestApi.sortListingsByColumn(a, b, "sizePyeong", "asc")).map((item) => item.sizePyeong),
    ["2", "10", "34"],
  );
  assert.deepEqual(
    [...items].sort((a, b) => context.searchSortTestApi.sortListingsByColumn(a, b, "price", "desc")).map((item) => item.price),
    ["20억", "8억", "3억"],
  );
}

async function run() {
  if (!server.listening) {
    await new Promise((resolve) => server.once("listening", resolve));
  }

  const health = await request("/api/health");
  assert.equal(health.ok, true);
  assert.equal(path.resolve(health.database), path.resolve(DATABASE_PATH));
  assert.equal(path.resolve(health.backupFolder), path.resolve(BACKUP_ROOT));

  const listingPage = await requestText("/");
  assert.match(listingPage, /상담메모장/);
  assert.match(listingPage, /\/consultations\.html/);
  assert.match(listingPage, /\/data-management\.html/);
  assert.match(listingPage, /office-ui-utils\.js/);

  const consultationPage = await requestText("/consultations.html");
  assert.match(consultationPage, /간편 부동산 상담 메모장/);
  assert.match(consultationPage, /consultations\.css/);
  assert.match(consultationPage, /consultation-api\.js/);
  assert.match(consultationPage, /consultations-ui\.js/);
  assert.match(consultationPage, /consultations\.js/);
  assert.match(consultationPage, /\/data-management\.html/);

  const dataManagementPage = await requestText("/data-management.html");
  assert.match(dataManagementPage, /매물장 자료관리/);
  assert.match(dataManagementPage, /상담메모장 자료관리/);
  assert.match(dataManagementPage, /상담 엑셀 XLSX 출력/);
  assert.match(dataManagementPage, /csv-utils\.js/);

  for (const scriptPath of [
    "/office-ui-utils.js",
    "/csv-utils.js",
    "/consultation-api.js",
    "/consultations-ui.js",
  ]) {
    assert.ok((await requestText(scriptPath)).length > 0);
  }

  const testRunId = String(Date.now());
  const listingName = `backup-listing-${testRunId}`;
  const updatedListingNote = `updated-listing-note-${testRunId}`;
  const importedListingName = `backup-import-listing-${testRunId}`;
  const consultationName = `backup-consultation-${testRunId}`;
  const updatedFollowUpNote = `updated-followup-note-${testRunId}`;
  const importedConsultationName = `backup-import-consultation-${testRunId}`;

  const newListing = await request("/api/listings", {
    method: "POST",
    body: JSON.stringify({
      listing: {
        complexName: listingName,
        propertyType: "아파트",
        dealType: "매매",
        sizePyeong: "34",
        building: "101",
        unit: "1203",
        price: "18억",
        registrationDate: "2026-06-02",
      },
    }),
  });
  const listingId = newListing.item.id;
  assert.equal(newListing.item.complexName, listingName);
  const listingBackupAfterCreate = readBackupFile(LISTING_BACKUP_PATH);
  assert.ok(listingBackupAfterCreate.includes("등록날짜"));
  assert.ok(listingBackupAfterCreate.includes(listingName));

  const updatedListing = await request(`/api/listings/${listingId}`, {
    method: "PUT",
    body: JSON.stringify({ listing: { note: updatedListingNote } }),
  });
  assert.equal(updatedListing.item.note, updatedListingNote);
  assert.ok(readBackupFile(LISTING_BACKUP_PATH).includes(updatedListingNote));

  const completedListing = await request(`/api/listings/${listingId}/completed`, {
    method: "PATCH",
    body: JSON.stringify({ completed: true, completedAt: "2026-06-02" }),
  });
  assert.equal(completedListing.item.completed, true);
  await request(`/api/listings/${listingId}`, { method: "DELETE" });
  assert.equal(readBackupFile(LISTING_BACKUP_PATH).includes(listingName), false);

  const importedListings = await request("/api/listings/import", {
    method: "POST",
    body: JSON.stringify({
      listings: [
        {
          complexName: importedListingName,
          propertyType: "아파트",
          dealType: "매매",
          registrationDate: "2026-06-02",
        },
      ],
    }),
  });
  assert.equal(importedListings.items.length, 1);
  assert.ok(readBackupFile(LISTING_BACKUP_PATH).includes(importedListingName));
  await request(`/api/listings/${importedListings.items[0].id}`, { method: "DELETE" });
  assert.equal(readBackupFile(LISTING_BACKUP_PATH).includes(importedListingName), false);

  const newConsultation = await request("/api/consultations", {
    method: "POST",
    body: JSON.stringify({
      item: {
        phone: "010-0000-0000",
        consultationDate: "2026-06-02",
        complexName: consultationName,
        memo: "상담 저장 확인",
      },
    }),
  });
  const consultationId = newConsultation.item.id;
  assert.equal(newConsultation.item.status, "신규 상담");
  const consultationBackupAfterCreate = readBackupFile(CONSULTATION_BACKUP_PATH);
  assert.ok(consultationBackupAfterCreate.includes("상담일"));
  assert.ok(consultationBackupAfterCreate.includes(consultationName));

  const updatedConsultation = await request(`/api/consultations/${consultationId}`, {
    method: "PUT",
    body: JSON.stringify({ item: { followUpNote: updatedFollowUpNote } }),
  });
  assert.equal(updatedConsultation.item.followUpNote, updatedFollowUpNote);
  assert.ok(readBackupFile(CONSULTATION_BACKUP_PATH).includes(updatedFollowUpNote));
  await request(`/api/consultations/${consultationId}`, { method: "DELETE" });
  assert.equal(readBackupFile(CONSULTATION_BACKUP_PATH).includes(consultationName), false);

  const importedConsultations = await request("/api/consultations/import", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          phone: "010-1111-2222",
          consultationDate: "2026-06-02",
          complexName: importedConsultationName,
        },
      ],
    }),
  });
  assert.equal(importedConsultations.items.length, 1);
  assert.ok(readBackupFile(CONSULTATION_BACKUP_PATH).includes(importedConsultationName));
  await request(`/api/consultations/${importedConsultations.items[0].id}`, { method: "DELETE" });
  assert.equal(readBackupFile(CONSULTATION_BACKUP_PATH).includes(importedConsultationName), false);

  testCsvCompatibility();
  testConsultationCsvCompatibility();
  testSearchColumnSorting();

  const listings = await request("/api/listings");
  const consultations = await request("/api/consultations");
  assert.equal(listings.items.some((item) => item.id === listingId), false);
  assert.equal(consultations.items.some((item) => item.id === consultationId), false);

  console.log("Integration checks passed.");
  console.log(`Database listings: ${listings.items.length}`);
  console.log(`Database consultations: ${consultations.items.length}`);
}

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    server.close(() => database.close());
  });
