const SEARCH_COLUMN_DEFINITIONS = [
  { id: "dealType", label: "거래", className: "column-deal" },
  { id: "propertyType", label: "종류", className: "column-property-type" },
  { id: "registrationDate", label: "등록날짜", className: "column-registration-date" },
  { id: "complexName", label: "단지명", className: "column-complex-name" },
  { id: "sizePyeong", label: "분양평형", className: "column-size" },
  { id: "exclusivePyeong", label: "전용평형", className: "column-size" },
  { id: "buildingUnit", label: "동호", className: "column-building-unit" },
  { id: "price", label: "가격", className: "column-price" },
  { id: "moveDate", label: "이사/만기", className: "column-move-date" },
  { id: "status", label: "상태", className: "column-status" },
  { id: "note", label: "메모", className: "column-note" },
  { id: "propertyOffice", label: "물건지 부동산", className: "column-office" },
  { id: "actions", label: "관리", className: "column-actions", sortable: false },
];

let searchColumnSettings = loadSearchColumnSettings();

function getDefaultSearchColumnSettings() {
  return SEARCH_COLUMN_DEFINITIONS.map((column) => ({ id: column.id, visible: true }));
}

function normalizeSearchColumnSettings(settings) {
  const knownIds = new Set(SEARCH_COLUMN_DEFINITIONS.map((column) => column.id));
  const normalized = [];

  if (Array.isArray(settings)) {
    settings.forEach((setting) => {
      if (!setting || !knownIds.has(setting.id) || normalized.some((item) => item.id === setting.id)) return;
      normalized.push({ id: setting.id, visible: setting.visible !== false });
    });
  }

  SEARCH_COLUMN_DEFINITIONS.forEach((column) => {
    if (!normalized.some((setting) => setting.id === column.id)) {
      normalized.push({ id: column.id, visible: true });
    }
  });

  return normalized;
}

function loadSearchColumnSettings() {
  try {
    return normalizeSearchColumnSettings(JSON.parse(localStorage.getItem(SEARCH_COLUMNS_STORAGE_KEY)));
  } catch {
    return getDefaultSearchColumnSettings();
  }
}

function saveSearchColumnSettings() {
  localStorage.setItem(SEARCH_COLUMNS_STORAGE_KEY, JSON.stringify(searchColumnSettings));
}

function getSearchColumnDefinition(id) {
  return SEARCH_COLUMN_DEFINITIONS.find((column) => column.id === id);
}

function getVisibleSearchColumns() {
  return searchColumnSettings
    .filter((setting) => setting.visible)
    .map((setting) => getSearchColumnDefinition(setting.id))
    .filter(Boolean);
}

function isSearchColumnSortable(column) {
  return column.sortable !== false;
}

function renderSearchColumnOptions() {
  searchColumnsList.replaceChildren(
    ...searchColumnSettings.map((setting, index) => {
      const column = getSearchColumnDefinition(setting.id);
      const item = document.createElement("div");
      item.className = "search-column-option";
      item.innerHTML = `
        <label class="search-column-toggle">
          <input type="checkbox" data-action="toggle-column" data-column-id="${column.id}" ${setting.visible ? "checked" : ""} />
          <span>${escapeHtml(column.label)}</span>
        </label>
        <div class="column-order-actions">
          <button class="icon-button" type="button" data-action="move-column" data-column-id="${column.id}" data-direction="up" title="위로 이동" aria-label="${escapeHtml(column.label)} 위로 이동" ${index === 0 ? "disabled" : ""}>↑</button>
          <button class="icon-button" type="button" data-action="move-column" data-column-id="${column.id}" data-direction="down" title="아래로 이동" aria-label="${escapeHtml(column.label)} 아래로 이동" ${index === searchColumnSettings.length - 1 ? "disabled" : ""}>↓</button>
        </div>
      `;
      return item;
    })
  );
}

function toggleSearchColumnVisibility(id, visible) {
  const visibleCount = searchColumnSettings.filter((setting) => setting.visible).length;
  if (!visible && visibleCount === 1) {
    showToast("최소 1개 항목은 표시해야 합니다.");
    renderSearchColumnOptions();
    return;
  }

  searchColumnSettings = searchColumnSettings.map((setting) => (
    setting.id === id ? { ...setting, visible } : setting
  ));
  saveSearchColumnSettings();
  renderSearchColumnOptions();
  renderSearch();
}

function moveSearchColumn(id, direction) {
  const currentIndex = searchColumnSettings.findIndex((setting) => setting.id === id);
  const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= searchColumnSettings.length) return;

  const nextSettings = [...searchColumnSettings];
  [nextSettings[currentIndex], nextSettings[nextIndex]] = [nextSettings[nextIndex], nextSettings[currentIndex]];
  searchColumnSettings = nextSettings;
  saveSearchColumnSettings();
  renderSearchColumnOptions();
  renderSearch();
}

function resetSearchColumnSettings() {
  searchColumnSettings = getDefaultSearchColumnSettings();
  saveSearchColumnSettings();
  renderSearchColumnOptions();
  renderSearch();
  showToast("표시 옵션을 기본값으로 바꿨습니다.");
}

function getSearchText(listing) {
  return [
    listing.dealType,
    normalizePropertyType(listing.propertyType),
    listing.complexName,
    formatPyeongDisplay(listing),
    formatBuilding(listing.building),
    formatUnit(listing.unit),
    listing.price,
    formatDate(getRegistrationDate(listing)),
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
  ]
    .join(" ")
    .toLowerCase();
}

function getFilteredListings() {
  const keyword = searchKeyword.value.trim().toLowerCase();
  const propertyType = searchPropertyType.value;
  const dealType = searchDealType.value;
  const condition = searchCondition.value;
  const clearance = searchClearance.value;
  const registrationAvailable = searchRegistrationAvailable.value;
  const vatStatus = searchVatStatus.value;
  const businessType = searchBusinessType.value;

  return listings
    .filter((listing) => {
      if (keyword && !getSearchText(listing).includes(keyword)) return false;
      if (propertyType && normalizePropertyType(listing.propertyType) !== propertyType) return false;
      if (dealType && listing.dealType !== dealType) return false;
      if (condition && getConditionText(listing) !== condition) return false;
      if (clearance && getOccupancyText(listing) !== clearance) return false;
      if (registrationAvailable && getRegistrationAvailableText(listing) !== registrationAvailable) return false;
      if (vatStatus && getVatStatusText(listing) !== vatStatus) return false;
      if (businessType && getBusinessTypeText(listing) !== businessType) return false;
      return true;
    })
    .sort(sortListings);
}

function sortListings(a, b) {
  if (searchState.sortColumn) {
    return sortListingsByColumn(a, b, searchState.sortColumn, searchState.sortDirection);
  }

  if (searchSort.value === "moveDate") {
    return String(a.date || "").localeCompare(String(b.date || ""));
  }

  if (searchSort.value === "complex") {
    return String(a.complexName || "").localeCompare(String(b.complexName || ""), "ko");
  }

  if (searchSort.value === "priceDesc") {
    return getSortablePrice(b) - getSortablePrice(a);
  }

  if (searchSort.value === "priceAsc") {
    return getSortablePrice(a) - getSortablePrice(b);
  }

  return String(getRegistrationDate(b)).localeCompare(String(getRegistrationDate(a))) || (b.createdAt || 0) - (a.createdAt || 0);
}

function sortListingsByColumn(a, b, columnId, direction) {
  const result = compareListingColumn(a, b, columnId, direction);
  return result || String(getRegistrationDate(b)).localeCompare(String(getRegistrationDate(a))) || (b.createdAt || 0) - (a.createdAt || 0);
}

function compareListingColumn(a, b, columnId, direction) {
  if (columnId === "price") {
    return compareSearchNumbers(getSortablePrice(a), getSortablePrice(b), direction);
  }

  if (columnId === "sizePyeong") {
    return compareSearchNumbers(parseSearchNumber(a.sizePyeong), parseSearchNumber(b.sizePyeong), direction);
  }

  if (columnId === "exclusivePyeong") {
    return compareSearchNumbers(parseSearchNumber(a.exclusivePyeong), parseSearchNumber(b.exclusivePyeong), direction);
  }

  if (columnId === "buildingUnit") {
    return compareSearchNumbers(parseSearchNumber(a.building), parseSearchNumber(b.building), direction)
      || compareSearchNumbers(parseSearchNumber(a.unit), parseSearchNumber(b.unit), direction)
      || compareSmartSearchValues(formatBuilding(a.building), formatBuilding(b.building), direction)
      || compareSmartSearchValues(formatUnit(a.unit), formatUnit(b.unit), direction);
  }

  if (columnId === "registrationDate") {
    return compareSearchDates(getRegistrationDate(a), getRegistrationDate(b), direction);
  }

  if (columnId === "moveDate") {
    return compareSearchDates(a.date, b.date, direction);
  }

  return compareSmartSearchValues(getListingColumnSortText(a, columnId), getListingColumnSortText(b, columnId), direction);
}

function getListingColumnSortText(listing, columnId) {
  if (columnId === "dealType") return listing.dealType;
  if (columnId === "propertyType") return normalizePropertyType(listing.propertyType);
  if (columnId === "complexName") return listing.complexName;
  if (columnId === "status") return listing.completed ? "거래완료" : "진행중";
  if (columnId === "note") return listing.note;
  if (columnId === "propertyOffice") return getPropertyOfficeValue(listing);
  return "";
}

function parseSearchNumber(value) {
  const match = String(value ?? "").replaceAll(",", "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

function compareSearchNumbers(left, right, direction) {
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  const leftEmpty = !Number.isFinite(leftNumber);
  const rightEmpty = !Number.isFinite(rightNumber);

  if (leftEmpty || rightEmpty) {
    if (leftEmpty && rightEmpty) return 0;
    return leftEmpty ? 1 : -1;
  }

  const result = leftNumber - rightNumber;
  return direction === "asc" ? result : -result;
}

function compareSearchDates(left, right, direction) {
  const leftDate = normalizeSearchDate(left);
  const rightDate = normalizeSearchDate(right);
  const leftEmpty = !leftDate;
  const rightEmpty = !rightDate;

  if (leftEmpty || rightEmpty) {
    if (leftEmpty && rightEmpty) return 0;
    return leftEmpty ? 1 : -1;
  }

  const result = leftDate.localeCompare(rightDate);
  return direction === "asc" ? result : -result;
}

function normalizeSearchDate(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (!match) return text;

  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function getSearchValueCategory(value) {
  const text = String(value ?? "").trim();
  if (!text) return 2;
  if (/^-?\d/.test(text)) return 1;
  if (/[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z]/.test(text)) return 0;
  return 0;
}

function compareSmartSearchValues(left, right, direction) {
  const leftText = String(left ?? "").trim();
  const rightText = String(right ?? "").trim();
  const leftCategory = getSearchValueCategory(leftText);
  const rightCategory = getSearchValueCategory(rightText);
  const categoryDiff = leftCategory - rightCategory;

  if (categoryDiff !== 0) return categoryDiff;

  if (leftCategory === 1) {
    return compareSearchNumbers(parseSearchNumber(leftText), parseSearchNumber(rightText), direction);
  }

  const result = leftText.localeCompare(rightText, "ko-KR", { numeric: true, sensitivity: "base" });
  return direction === "asc" ? result : -result;
}

function renderSearch() {
  const filtered = getFilteredListings();
  const visibleColumns = getVisibleSearchColumns();
  const pageSize = Number(searchPageSize.value) || 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  searchState.page = Math.min(searchState.page, totalPages);

  const start = (searchState.page - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize);

  searchCount.textContent = `${filtered.length}건`;
  searchCopyAllButton.disabled = filtered.length === 0;
  renderSearchTableHeader(visibleColumns);

  if (pageItems.length === 0) {
    searchTableBody.innerHTML = `<tr><td colspan="${visibleColumns.length}" class="table-empty">검색 결과가 없습니다.</td></tr>`;
  } else {
    searchTableBody.replaceChildren(...pageItems.map((listing) => createSearchRow(listing, visibleColumns)));
  }

  renderPagination(totalPages);
}

function renderSearchTableHeader(columns) {
  searchTableHeadRow.replaceChildren(
    ...columns.map((column) => {
      const header = document.createElement("th");
      header.className = column.className;
      const isActive = searchState.sortColumn === column.id;
      header.setAttribute("aria-sort", isActive ? (searchState.sortDirection === "asc" ? "ascending" : "descending") : "none");

      if (isSearchColumnSortable(column)) {
        const button = document.createElement("button");
        button.className = "search-sort-button";
        button.type = "button";
        button.dataset.action = "sort-column";
        button.dataset.columnId = column.id;
        button.title = `${column.label} 정렬`;
        button.innerHTML = `
          <span>${escapeHtml(column.label)}</span>
          <span class="sort-indicator">${isActive ? (searchState.sortDirection === "asc" ? "▲" : "▼") : ""}</span>
        `;
        header.append(button);
      } else {
        header.textContent = column.label;
      }
      return header;
    })
  );
}

function createSearchRow(listing, columns = getVisibleSearchColumns()) {
  const row = document.createElement("tr");
  row.dataset.id = listing.id;
  row.className = "detail-row";
  row.title = "더블클릭하면 상세창이 열립니다.";
  row.innerHTML = columns.map((column) => renderSearchCell(column, listing)).join("");
  return row;
}

function renderSearchCell(column, listing) {
  const className = column.className;

  if (column.id === "dealType") {
    return `<td class="${className}"><span class="badge ${badgeClasses[listing.dealType]}">${listing.dealType}</span></td>`;
  }

  if (column.id === "propertyType") {
    return `<td class="${className}">${escapeHtml(normalizePropertyType(listing.propertyType))}</td>`;
  }

  if (column.id === "registrationDate") {
    return `<td class="${className}">${escapeHtml(formatDate(getRegistrationDate(listing)))}</td>`;
  }

  if (column.id === "complexName") {
    return `<td class="${className} strong-cell">${escapeHtml(listing.complexName || "-")}</td>`;
  }

  if (column.id === "sizePyeong") {
    return `<td class="${className}">${escapeHtml(formatPyeong(listing.sizePyeong))}</td>`;
  }

  if (column.id === "exclusivePyeong") {
    return `<td class="${className}">${escapeHtml(formatPyeong(listing.exclusivePyeong))}</td>`;
  }

  if (column.id === "buildingUnit") {
    return `<td class="${className}">${escapeHtml(formatBuilding(listing.building))} ${escapeHtml(formatUnit(listing.unit))}</td>`;
  }

  if (column.id === "price") {
    return `<td class="${className} price-cell">${escapeHtml(listing.price || "-")}</td>`;
  }

  if (column.id === "moveDate") {
    return `<td class="${className}">${escapeHtml(formatDate(listing.date))}</td>`;
  }

  if (column.id === "status") {
    const completedDate = formatDate(getCompletedDate(listing));
    return `<td class="${className}"><span class="status-pill ${listing.completed ? "done" : "active"}">${listing.completed ? `거래완료${completedDate ? `<small>${escapeHtml(completedDate)}</small>` : ""}` : "진행중"}</span></td>`;
  }

  if (column.id === "note") {
    return `<td class="${className}" title="${escapeHtml(listing.note || "")}">${escapeHtml(listing.note || "-")}</td>`;
  }

  if (column.id === "propertyOffice") {
    const propertyOffice = getPropertyOfficeValue(listing);
    return `<td class="${className}" title="${escapeHtml(propertyOffice)}">${escapeHtml(propertyOffice || "-")}</td>`;
  }

  if (column.id === "actions") {
    return `
      <td class="${className}">
        <div class="row-actions">
          <button class="small-button action-edit" type="button" data-action="edit" data-id="${listing.id}">수정</button>
          <button class="small-button action-complete" type="button" data-action="complete" data-id="${listing.id}">${listing.completed ? "완료해제" : "거래완료"}</button>
          <button class="small-button action-copy" type="button" data-action="copy" data-id="${listing.id}">복사</button>
          <button class="small-button action-delete" type="button" data-action="delete" data-id="${listing.id}">삭제</button>
        </div>
      </td>
    `;
  }

  return "";
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    searchPagination.replaceChildren();
    return;
  }

  searchPagination.innerHTML = `
    <button class="small-button" type="button" data-page="prev" ${searchState.page === 1 ? "disabled" : ""}>이전</button>
    <span>${searchState.page} / ${totalPages}</span>
    <button class="small-button" type="button" data-page="next" ${searchState.page === totalPages ? "disabled" : ""}>다음</button>
  `;
}
