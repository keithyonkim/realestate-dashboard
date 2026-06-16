const CONSULTATION_XLSX_COLUMN_WIDTHS = [
  13, 16, 12, 10, 12, 20, 20, 16, 12, 18, 24, 36, 16, 19, 28, 14,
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

function formatConsultationDateTimeForExport(value) {
  return String(value || "").replace("T", " ");
}

function parseConsultationDateTime(value) {
  const text = String(value || "").trim();
  if (!text) return "";

  const match = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2}))?$/);
  if (!match) return text;

  const [, year, month, day, hour, minute] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return hour === undefined ? date : `${date}T${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
}

function parsePrivacyConsent(value) {
  return ["1", "true", "y", "yes", "예", "동의"].includes(String(value || "").trim().toLowerCase());
}

function createConsultationFromCsvRow(row, headers) {
  return {
    consultationDate: parseDateForInput(getCsvCell(row, headers, "상담일")),
    phone: getCsvCell(row, headers, "연락처"),
    source: getCsvCell(row, headers, "유입경로"),
    dealType: getCsvCell(row, headers, "거래유형") || "매매",
    propertyType: getCsvCell(row, headers, "매물종류") || "아파트",
    complexName: getCsvCell(row, headers, "단지명"),
    budget: getCsvCell(row, headers, "금액조건"),
    desiredSize: getCsvCell(row, headers, "희망면적"),
    roomCount: getCsvCell(row, headers, "방개수"),
    moveDate: getCsvCell(row, headers, "입주희망일"),
    mustHave: getCsvCell(row, headers, "꼭필요한조건"),
    memo: getCsvCell(row, headers, "상담메모"),
    status: getCsvCell(row, headers, "진행상태") || "신규 상담",
    followUpAt: parseConsultationDateTime(getCsvCell(row, headers, "다음연락일시")),
    followUpNote: getCsvCell(row, headers, "다음에할일"),
    privacyConsent: parsePrivacyConsent(getCsvCell(row, headers, "개인정보동의")),
  };
}

function parseConsultationsFromCsvText(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => String(header || "").replace(/^\ufeff/, "").trim());
  if (!headers.includes("상담일") || !headers.includes("연락처")) {
    throw new Error("지원하지 않는 상담메모장 CSV 형식입니다.");
  }

  return rows
    .slice(1)
    .filter((row) => row.some((cell) => String(cell).trim() !== ""))
    .map((row) => createConsultationFromCsvRow(row, headers));
}

function getConsultationExportRows(items) {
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
      formatConsultationDateTimeForExport(item.followUpAt),
      item.followUpNote,
      item.privacyConsent ? "동의" : "미동의",
    ]),
  ];
}

function buildConsultationCsvText(items) {
  return buildCsvTextFromRows(getConsultationExportRows(items));
}

function getConsultationCsvFilename() {
  return `상담메모장_${getExportDateStamp()}.csv`;
}

function getConsultationXlsxFilename() {
  return `상담메모장_${getExportDateStamp()}.xlsx`;
}

function buildConsultationXlsxBlob(items) {
  return buildSpreadsheetXlsxBlob({
    rows: getConsultationExportRows(items),
    columnWidths: CONSULTATION_XLSX_COLUMN_WIDTHS,
    applicationName: "간편 부동산 장부",
    creator: "간편 부동산 장부",
    sheetName: "상담메모장",
  });
}
