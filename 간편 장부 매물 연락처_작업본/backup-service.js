const fs = require("node:fs");
const path = require("node:path");

const LISTING_BACKUP_FILE = "매물장_자동백업.csv";
const CONSULTATION_BACKUP_FILE = "상담메모장_자동백업.csv";

const LISTING_CSV_HEADERS = [
  "등록날짜",
  "물건종류",
  "거래유형",
  "단지명",
  "분양평형",
  "전용평형",
  "동",
  "호",
  "가격",
  "이사일/만기일",
  "집상태",
  "거주",
  "전입가능여부",
  "부가세여부",
  "사업자여부",
  "상태",
  "거래완료일",
  "메모",
  "물건지 부동산",
];

const CONSULTATION_CSV_HEADERS = [
  "상담일",
  "연락처",
  "유입경로",
  "거래유형",
  "매물종류",
  "단지명",
  "금액조건",
  "희망면적",
  "방개수",
  "입주희망일",
  "꼭필요한조건",
  "상담메모",
  "진행상태",
  "다음연락일시",
  "다음에할일",
  "개인정보동의",
];

const PROPERTY_TYPES = ["아파트", "오피스텔", "상가/사무실"];
const BUSINESS_PROPERTY_TYPES = new Set(["오피스텔", "상가/사무실"]);

function escapeCsv(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function buildCsvText(rows) {
  return `\ufeff${rows.map((row) => row.map(escapeCsv).join(",")).join("\n")}`;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = String(value).split("-");
  return year && month && day ? `${year}.${month}.${day}` : String(value);
}

function formatDateTime(value) {
  return String(value || "").replace("T", " ");
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function appendSuffix(value, suffix) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith(suffix) ? trimmed : `${trimmed}${suffix}`;
}

function normalizePropertyType(value) {
  return PROPERTY_TYPES.includes(value) ? value : "아파트";
}

function usesBusinessPropertyFields(listing) {
  return BUSINESS_PROPERTY_TYPES.has(normalizePropertyType(listing.propertyType));
}

function isCommercialPropertyType(listing) {
  return normalizePropertyType(listing.propertyType) === "상가/사무실";
}

function normalizeCondition(value) {
  return String(value || "").replace("(미확인)", "").trim();
}

function normalizeOccupancy(value) {
  const text = String(value || "").trim();
  if (text === "세입자있음") return "세입자거주";
  if (text === "공실") return "공가";
  return text;
}

function normalizeRegistrationAvailable(value) {
  return String(value || "").trim() === "불가" ? "불가" : "가능";
}

function normalizeVatStatus(value) {
  return String(value || "").trim() === "부가세있음" ? "부가세있음" : "부가세없음";
}

function normalizeBusinessType(value) {
  const text = String(value || "").trim();
  return ["없음", "일반", "주택"].includes(text) ? text : "없음";
}

function getRegistrationDate(listing) {
  if (listing.registrationDate) return listing.registrationDate;
  if (listing.createdAt) return toDateInputValue(new Date(listing.createdAt));
  return "";
}

function getCompletedDate(listing) {
  return listing.completed ? listing.completedAt || "" : "";
}

function getOccupancyText(listing) {
  return normalizeOccupancy(listing.clearance || listing.condition);
}

function getRegistrationAvailableText(listing) {
  if (isCommercialPropertyType(listing)) return "-";
  return usesBusinessPropertyFields(listing)
    ? normalizeRegistrationAvailable(listing.registrationAvailable)
    : "-";
}

function getVatStatusText(listing) {
  return usesBusinessPropertyFields(listing) && listing.dealType === "월세"
    ? normalizeVatStatus(listing.vatStatus)
    : "-";
}

function getBusinessTypeText(listing) {
  return usesBusinessPropertyFields(listing) && listing.dealType === "매매"
    ? normalizeBusinessType(listing.businessType)
    : "-";
}

function getListingRows(items) {
  return [
    LISTING_CSV_HEADERS,
    ...items.map((listing) => [
      formatDate(getRegistrationDate(listing)),
      normalizePropertyType(listing.propertyType),
      listing.dealType,
      listing.complexName,
      appendSuffix(listing.sizePyeong, "평"),
      appendSuffix(listing.exclusivePyeong, "평"),
      appendSuffix(listing.building, "동"),
      appendSuffix(listing.unit, "호"),
      listing.price,
      formatDate(listing.date),
      normalizeCondition(listing.condition),
      getOccupancyText(listing),
      getRegistrationAvailableText(listing),
      getVatStatusText(listing),
      getBusinessTypeText(listing),
      listing.completed ? "거래완료" : "진행중",
      formatDate(getCompletedDate(listing)),
      listing.note,
      listing.propertyOffice,
    ]),
  ];
}

function getConsultationRows(items) {
  return [
    CONSULTATION_CSV_HEADERS,
    ...items.map((item) => [
      formatDate(item.consultationDate),
      item.phone,
      item.source,
      item.dealType,
      item.propertyType,
      item.complexName,
      item.budget,
      item.desiredSize,
      item.roomCount,
      item.moveDate,
      item.mustHave,
      item.memo,
      item.status,
      formatDateTime(item.followUpAt),
      item.followUpNote,
      item.privacyConsent ? "동의" : "미동의",
    ]),
  ];
}

function createBackupService(options) {
  const backupRoot = options.backupRoot;
  const listings = options.listings;
  const consultations = options.consultations;

  function ensureBackupFolder() {
    fs.mkdirSync(backupRoot, { recursive: true });
  }

  function writeFile(fileName, rows) {
    ensureBackupFolder();
    const filePath = path.join(backupRoot, fileName);
    fs.writeFileSync(filePath, buildCsvText(rows), "utf8");
    return filePath;
  }

  return {
    getBackupRoot() {
      return backupRoot;
    },

    writeAllBackups() {
      const listingItems = listings.list();
      const consultationItems = consultations.list();

      return {
        folder: backupRoot,
        listings: {
          file: writeFile(LISTING_BACKUP_FILE, getListingRows(listingItems)),
          count: listingItems.length,
        },
        consultations: {
          file: writeFile(CONSULTATION_BACKUP_FILE, getConsultationRows(consultationItems)),
          count: consultationItems.length,
        },
      };
    },
  };
}

module.exports = { createBackupService };
