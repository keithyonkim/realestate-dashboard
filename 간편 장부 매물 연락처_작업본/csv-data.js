function createListingFromCsvRow(row, headers, rowIndex) {
  const status = getCsvCell(row, headers, "상태");
  const completed = status === "거래완료";
  const completedAt = completed ? parseDateForInput(getCsvCell(row, headers, "거래완료일")) : "";
  const dealType = getCsvCell(row, headers, "거래유형");
  const occupancy = getCsvCell(row, headers, "거주") || getCsvCell(row, headers, "명도");
  const propertyType = normalizePropertyType(getCsvCell(row, headers, "물건종류") || getCsvCell(row, headers, "종류"));

  return normalizeListing({
    id: createId(),
    propertyType,
    dealType: dealTypes.includes(dealType) ? dealType : "매매",
    complexName: getCsvCell(row, headers, "단지명"),
    sizePyeong: getCsvCell(row, headers, "평형") || getCsvCell(row, headers, "분양평형"),
    exclusivePyeong: getCsvCell(row, headers, "전용평형"),
    building: getCsvCell(row, headers, "동"),
    unit: getCsvCell(row, headers, "호"),
    price: getCsvCell(row, headers, "가격"),
    registrationDate: parseDateForInput(getCsvCell(row, headers, "등록날짜")) || toDateInputValue(new Date()),
    date: getCsvCell(row, headers, "이사일/만기일"),
    condition: normalizeCondition(getCsvCell(row, headers, "집상태")),
    clearance: normalizeOccupancy(occupancy),
    registrationAvailable: normalizeRegistrationAvailable(getCsvCell(row, headers, "전입가능여부") || getCsvCell(row, headers, "전입")),
    vatStatus: normalizeVatStatus(getCsvCell(row, headers, "부가세여부") || getCsvCell(row, headers, "부가세")),
    businessType: normalizeBusinessType(getCsvCell(row, headers, "사업자여부") || getCsvCell(row, headers, "사업자")),
    completed,
    completedAt,
    note: getCsvCell(row, headers, "메모"),
    propertyOffice: getCsvCell(row, headers, "물건지 부동산"),
    createdAt: Date.now() + rowIndex,
  });
}

function parseListingsFromCsvText(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => String(header || "").replace(/^\ufeff/, "").trim());
  if (!headers.includes("단지명") || !headers.includes("거래유형")) {
    throw new Error("지원하지 않는 CSV 형식입니다.");
  }

  return rows
    .slice(1)
    .filter((row) => row.some((cell) => String(cell).trim() !== ""))
    .map((row, index) => createListingFromCsvRow(row, headers, index));
}

function getListingExportRows(items) {
  return [
    ["등록날짜", "물건종류", "거래유형", "단지명", "분양평형", "전용평형", "동", "호", "가격", "이사일/만기일", "집상태", "거주", "전입가능여부", "부가세여부", "사업자여부", "상태", "거래완료일", "메모", "물건지 부동산"],
    ...items.map((listing) => [
      formatDate(getRegistrationDate(listing)),
      normalizePropertyType(listing.propertyType),
      listing.dealType,
      listing.complexName,
      formatPyeong(listing.sizePyeong),
      formatPyeong(listing.exclusivePyeong),
      formatBuilding(listing.building),
      formatUnit(listing.unit),
      listing.price,
      formatDate(listing.date),
      getConditionText(listing),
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

function buildCsvText(items) {
  return buildCsvTextFromRows(getListingExportRows(items));
}

function getCsvFilename() {
  return `간편매물장부_${getExportDateStamp()}.csv`;
}
