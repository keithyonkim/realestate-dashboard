function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadLegacyListingsFromStorage() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    return stored.map(normalizeListing);
  } catch {
    return [];
  }
}

function normalizeListing(listing) {
  const propertyType = normalizePropertyType(listing.propertyType || listing.buildingType);
  const isCommercial = isCommercialPropertyType(propertyType);
  const registrationAvailable = isCommercial ? "불가" : normalizeRegistrationAvailable(listing.registrationAvailable);

  return {
    id: listing.id || createId(),
    propertyType,
    dealType: listing.dealType || "매매",
    complexName: listing.complexName || "",
    sizePyeong: listing.sizePyeong || "",
    exclusivePyeong: listing.exclusivePyeong || "",
    building: listing.building || "",
    unit: listing.unit || "",
    price: listing.price || "",
    registrationDate: listing.registrationDate || "",
    date: listing.date || "",
    condition: normalizeCondition(listing.condition),
    clearance: normalizeOccupancy(listing.clearance || getLegacyOccupancy(listing.condition)),
    registrationAvailable,
    vatStatus: normalizeVatStatus(listing.vatStatus),
    businessType: normalizeBusinessType(listing.businessType),
    completed: Boolean(listing.completed),
    completedAt: listing.completedAt || "",
    note: listing.note || "",
    propertyOffice: getPropertyOfficeValue(listing),
    createdAt: listing.createdAt || Date.now(),
  };
}

function normalizePropertyType(value) {
  return propertyTypes.includes(value) ? value : "아파트";
}

function usesBusinessPropertyFields(value) {
  const propertyType = typeof value === "string" ? normalizePropertyType(value) : normalizePropertyType(value?.propertyType);
  return businessPropertyTypes.includes(propertyType);
}

function isCommercialPropertyType(value) {
  const propertyType = typeof value === "string" ? normalizePropertyType(value) : normalizePropertyType(value?.propertyType);
  return propertyType === "상가/사무실";
}

// 전입 정보는 오피스텔에만 사용하고 상가/사무실에서는 사용하지 않는다.
function usesRegistrationField(value) {
  return usesBusinessPropertyFields(value) && !isCommercialPropertyType(value);
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function trimValue(input) {
  return input.value.trim();
}

function formatPyeong(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith("평") ? trimmed : `${trimmed}평`;
}

// 평형 표시: 모든 물건종류에서 분양/전용을 함께 보여준다. 입력이 없으면 있는 값만 표시한다.
function formatPyeongDisplay(listing) {
  const supply = formatPyeong(listing.sizePyeong);
  const exclusive = formatPyeong(listing.exclusivePyeong);
  if (supply && exclusive) return `분양 ${supply} / 전용 ${exclusive}`;
  if (supply) return `분양 ${supply}`;
  if (exclusive) return `전용 ${exclusive}`;
  return "";
}

function formatBuilding(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith("동") ? trimmed : `${trimmed}동`;
}

function formatUnit(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith("호") ? trimmed : `${trimmed}호`;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return year && month && day ? `${year}.${month}.${day}` : value;
}

function parseDateForInput(value) {
  const text = String(value || "").trim();
  if (!text) return "";

  const match = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (!match) return text;

  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function getRegistrationDate(listing) {
  if (listing.registrationDate) return listing.registrationDate;
  if (listing.createdAt) return toDateInputValue(new Date(listing.createdAt));
  return "";
}

function getCompletedDate(listing) {
  return listing.completed ? listing.completedAt || "" : "";
}

function getLegacyOccupancy(condition) {
  if (condition === "세입자거주") return "세입자거주";
  if (condition === "세입자있음") return "세입자거주";
  if (condition === "공실") return "공가";
  if (condition === "공가") return "공가";
  if (condition === "주인거주") return "주인거주";
  return "";
}

function normalizeCondition(value) {
  return String(value || "").replace("(미확인)", "").trim();
}

function normalizeOccupancy(value) {
  const occupancyAliases = {
    세입자있음: "세입자거주",
    공실: "공가",
  };

  const text = String(value || "").trim();
  return occupancyAliases[text] || text;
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

function getConditionText(listing) {
  return normalizeCondition(listing.condition);
}

function getOccupancyText(listing) {
  return normalizeOccupancy(listing.clearance || getLegacyOccupancy(listing.condition));
}

function getRegistrationAvailableText(listing) {
  return usesRegistrationField(listing) ? normalizeRegistrationAvailable(listing.registrationAvailable) : "-";
}

function getVatStatusText(listing) {
  return usesBusinessPropertyFields(listing) && listing.dealType === "월세" ? normalizeVatStatus(listing.vatStatus) : "-";
}

function getBusinessTypeText(listing) {
  return usesBusinessPropertyFields(listing) && listing.dealType === "매매" ? normalizeBusinessType(listing.businessType) : "-";
}

function getPropertyOfficeValue(listing) {
  return String(listing.propertyOffice || listing.office || listing.brokerage || listing.realEstate || "").trim();
}

function parseMoneyPartToManwon(value) {
  const text = String(value || "").trim();
  if (!/\d/.test(text)) return text;

  const normalized = text.replaceAll(",", "").replace(/\s/g, "").replace(/만원/g, "");
  const eokIndex = normalized.indexOf("억");

  if (eokIndex >= 0) {
    const eokText = normalized.slice(0, eokIndex);
    const restText = normalized.slice(eokIndex + 1).replace(/[^\d.]/g, "");
    const eokAmount = Number(eokText) || 0;
    const restAmount = Number(restText) || 0;
    return String(Math.round(eokAmount * 10000 + restAmount));
  }

  const numericText = normalized.replace(/[^\d.]/g, "");
  if (!numericText) return text;
  return String(Number(numericText));
}

function formatPriceForCopy(value) {
  return String(value || "").trim();
}

function getSortablePrice(listing) {
  const firstPrice = String(listing.price || "").split("/")[0];
  const parsed = Number(parseMoneyPartToManwon(firstPrice));
  return Number.isFinite(parsed) ? parsed : 0;
}

function getCopyPropertyLabel(listing) {
  const propertyType = normalizePropertyType(listing.propertyType);

  // 상가/사무실: "상가/사무실" 종류 표기는 빼고 분양/전용 평형은 그대로 둔다.
  if (propertyType === "상가/사무실") {
    return [listing.complexName, formatPyeongDisplay(listing)].filter(Boolean).join(" ");
  }

  // 아파트/오피스텔: 종류 표기 없이 단지명 우측에 분양평형(숫자+평)만 표시한다.
  // "분양" 글자는 빼고, 전용평형은 금액 뒤에 따로 붙인다.
  return [listing.complexName, formatPyeong(listing.sizePyeong)].filter(Boolean).join(" ");
}

// 모든 종목에서 가격 앞에 거래종류(매매/전세/월세)를 띄어쓰기 없이 붙인다. 예: 매매23억
function getCopyPriceWithDealType(listing) {
  return `${listing.dealType}${formatPriceForCopy(listing.price)}`;
}

// 아파트/오피스텔에서 전용평형이 있으면 금액 뒤에 붙일 문자열. 없으면 빈 문자열을 반환한다.
function getCopyExclusiveSuffix(listing) {
  if (isCommercialPropertyType(listing)) return "";
  const exclusive = formatPyeong(listing.exclusivePyeong);
  return exclusive ? `전용 ${exclusive}` : "";
}

function getCopyMessage(listing) {
  const mainLine = [
    getCopyPropertyLabel(listing),
    formatBuilding(listing.building),
    formatUnit(listing.unit),
    getCopyPriceWithDealType(listing),
    getCopyExclusiveSuffix(listing),
    getOccupancyText(listing),
    formatDate(listing.date),
    getConditionText(listing),
    ...getCopyExtraFields(listing),
  ].filter(Boolean).join(" ");

  const memoLines = [mainLine];
  const propertyOffice = getPropertyOfficeValue(listing);
  if (propertyOffice) memoLines.push(`- ${propertyOffice}`);
  if (listing.note) memoLines.push(`- ${listing.note}`);
  return memoLines.join("\n");
}

function getCopyExtraFields(listing) {
  if (!usesBusinessPropertyFields(listing)) {
    return [];
  }

  const extras = [];
  if (usesRegistrationField(listing)) extras.push(`전입${getRegistrationAvailableText(listing)}`);
  if (listing.dealType === "월세") extras.push(getVatStatusText(listing));
  if (listing.dealType === "매매") extras.push(`사업자${getBusinessTypeText(listing)}`);
  return extras;
}
