function getDealType() {
  return form.elements.dealType.value;
}

function getPropertyType() {
  return form.elements.propertyType.value;
}

function setToday() {
  const today = toDateInputValue(new Date());

  if (!fields.registrationDate.value) fields.registrationDate.value = today;
}

async function loadGlobalMemo() {
  const databaseMemo = await loadGlobalMemoFromDatabase();
  const legacyMemo = localStorage.getItem(GLOBAL_MEMO_STORAGE_KEY) || "";
  globalMemo.value = databaseMemo || legacyMemo;

  if (!databaseMemo && legacyMemo) {
    await saveGlobalMemoToDatabase(legacyMemo);
    localStorage.removeItem(GLOBAL_MEMO_STORAGE_KEY);
  }
}

function saveGlobalMemo() {
  globalMemoStatus.textContent = "저장 중";
  window.clearTimeout(saveGlobalMemo.timer);
  saveGlobalMemo.timer = window.setTimeout(saveGlobalMemoNow, 350);
}

async function saveGlobalMemoNow() {
  try {
    await saveGlobalMemoToDatabase(globalMemo.value);
    globalMemoStatus.textContent = "저장됨";
  } catch (error) {
    console.error(error);
    globalMemoStatus.textContent = "저장 실패";
    showToast("전체 메모를 저장하지 못했습니다.");
  }
}

const showToast = createToastNotifier(toast, 1800);

async function copyText(text) {
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    showToast("복사되었습니다.");
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    showToast("복사되었습니다.");
  }
}

function switchTab(panelId) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === panelId);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === panelId);
  });
}

function createSummaryColumn(type) {
  const column = document.createElement("section");
  column.className = "deal-column summary-column";
  const items = listings.filter((listing) => listing.dealType === type);

  column.innerHTML = `
    <h3>${type}<span>${items.length}건</span></h3>
    <div class="summary-body"></div>
    <button class="small-button summary-button" type="button" data-action="view-search" data-type="${type}">전체보기</button>
  `;

  const body = column.querySelector(".summary-body");
  if (items.length === 0) {
    body.innerHTML = `<div class="summary-empty">${type} 매물이 없습니다.</div>`;
    return column;
  }

  body.replaceChildren(
    ...items.map((listing) => {
      const item = document.createElement("div");
      item.className = "summary-item";
      const summaryText = [
        listing.complexName || "-",
        normalizePropertyType(listing.propertyType),
        formatPyeongDisplay(listing),
        formatBuilding(listing.building),
        formatUnit(listing.unit),
        listing.price || "-",
        formatDate(listing.date),
        getOccupancyText(listing),
        listing.completed ? "거래완료" : "",
      ].filter(Boolean).join(" ");
      item.title = summaryText;
      item.innerHTML = `
        <span class="summary-name">${escapeHtml(listing.complexName || "-")}</span>
        <span class="summary-detail">${escapeHtml(normalizePropertyType(listing.propertyType))} · ${escapeHtml(formatPyeongDisplay(listing))} · ${escapeHtml(formatBuilding(listing.building))} ${escapeHtml(formatUnit(listing.unit))}</span>
        <span class="summary-price">${escapeHtml(listing.price || "-")} · ${escapeHtml(formatDate(listing.date))}</span>
        <span class="summary-state ${listing.completed ? "done" : ""}">${listing.completed ? "완료" : escapeHtml(getOccupancyText(listing))}</span>
      `;
      return item;
    })
  );

  return column;
}

function renderSummary() {
  dealSummary.replaceChildren(...dealTypes.map(createSummaryColumn));
}

function renderLatest() {
  totalCount.textContent = `총 ${listings.length}건`;

  if (listings.length === 0) {
    latestPreview.className = "empty-state";
    latestPreview.textContent = "아직 등록된 매물이 없습니다.";
    return;
  }

  const listing = listings[0];
  latestPreview.className = "latest-card";
  latestPreview.innerHTML = `
    <span class="badge ${badgeClasses[listing.dealType]}">${listing.dealType}</span>
    <strong>${escapeHtml(listing.complexName)}</strong>
    <dl>
      <dt>물건종류</dt><dd>${escapeHtml(normalizePropertyType(listing.propertyType))}</dd>
      <dt>분양평형</dt><dd>${escapeHtml(formatPyeong(listing.sizePyeong))}</dd>
      <dt>전용평형</dt><dd>${escapeHtml(formatPyeong(listing.exclusivePyeong))}</dd>
      <dt>동호</dt><dd>${escapeHtml(formatBuilding(listing.building))} ${escapeHtml(formatUnit(listing.unit))}</dd>
      <dt>${dealLabels[listing.dealType]}</dt><dd>${escapeHtml(listing.price)}</dd>
      <dt>등록날짜</dt><dd>${escapeHtml(formatDate(getRegistrationDate(listing)))}</dd>
      <dt>이사/만기</dt><dd>${escapeHtml(formatDate(listing.date))}</dd>
      <dt>집상태</dt><dd>${escapeHtml(getConditionText(listing))}</dd>
      <dt>거주</dt><dd>${escapeHtml(getOccupancyText(listing))}</dd>
      ${usesRegistrationField(listing) ? `<dt>전입</dt><dd>${escapeHtml(getRegistrationAvailableText(listing))}</dd>` : ""}
      ${usesBusinessPropertyFields(listing) && listing.dealType === "월세" ? `<dt>부가세</dt><dd>${escapeHtml(getVatStatusText(listing))}</dd>` : ""}
      ${usesBusinessPropertyFields(listing) && listing.dealType === "매매" ? `<dt>사업자</dt><dd>${escapeHtml(getBusinessTypeText(listing))}</dd>` : ""}
      ${listing.propertyOffice ? `<dt>물건지 부동산</dt><dd>${escapeHtml(listing.propertyOffice)}</dd>` : ""}
    </dl>
  `;
}

function renderCounts() {
  saleCount.textContent = listings.filter((listing) => listing.dealType === "매매").length;
  leaseCount.textContent = listings.filter((listing) => listing.dealType === "전세").length;
  monthlyCount.textContent = listings.filter((listing) => listing.dealType === "월세").length;
}

function renderDetailSection(title, rows, isWide = false) {
  return `
    <section class="detail-section ${isWide ? "wide" : ""}">
      <h3>${escapeHtml(title)}</h3>
      <dl>
        ${rows.map(([label, value]) => `
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value || "-")}</dd>
        `).join("")}
      </dl>
    </section>
  `;
}

function renderDetailTextSection(title, value) {
  return `
    <section class="detail-section wide">
      <h3>${escapeHtml(title)}</h3>
      <div class="detail-text">${escapeHtml(value || "-")}</div>
    </section>
  `;
}

function openDetailModal(listing) {
  const completedDate = formatDate(getCompletedDate(listing));
  const statusText = listing.completed ? `거래완료${completedDate ? ` ${completedDate}` : ""}` : "진행중";

  detailModalBadge.className = `badge ${badgeClasses[listing.dealType]}`;
  detailModalBadge.textContent = listing.dealType;
  detailModalTitle.textContent = listing.complexName || "매물 상세";
  detailModalSubtitle.textContent = [
    normalizePropertyType(listing.propertyType),
    formatPyeongDisplay(listing),
    `${formatBuilding(listing.building)} ${formatUnit(listing.unit)}`.trim(),
    listing.price || "",
  ].filter(Boolean).join(" · ");

  const pyeongRows = [
    ["분양평형", formatPyeong(listing.sizePyeong)],
    ["전용평형", formatPyeong(listing.exclusivePyeong)],
  ];

  const statusRows = [
    ["집상태", getConditionText(listing)],
    ["거주", getOccupancyText(listing)],
  ];
  if (usesRegistrationField(listing)) statusRows.push(["전입가능", getRegistrationAvailableText(listing)]);
  statusRows.push(["부가세", getVatStatusText(listing)]);
  statusRows.push(["사업자", getBusinessTypeText(listing)]);

  detailModalBody.innerHTML = [
    renderDetailSection("기본 정보", [
      ["물건종류", normalizePropertyType(listing.propertyType)],
      ["거래유형", listing.dealType],
      ["등록날짜", formatDate(getRegistrationDate(listing))],
      ["이사/만기", formatDate(listing.date)],
      ["가격", listing.price],
      ["상태", statusText],
    ]),
    renderDetailSection("위치/면적", [
      ["단지명", listing.complexName],
      ...pyeongRows,
      ["동", formatBuilding(listing.building)],
      ["호", formatUnit(listing.unit)],
      ["물건지 부동산", getPropertyOfficeValue(listing)],
    ]),
    renderDetailSection("상태 확인", statusRows),
    renderDetailTextSection("메모", listing.note),
    renderDetailTextSection("카톡복사 내용", getCopyMessage(listing)),
  ].join("");

  detailModal.classList.remove("hidden");
  detailModalClose.focus();
}

function closeDetailModal() {
  detailModal.classList.add("hidden");
}

function render() {
  renderCounts();
  renderLatest();
  renderSummary();
  renderSearch();
  clearAllButton.disabled = listings.length === 0;
  clearAllCount.textContent = `${listings.length}건`;
}

function resetForm() {
  form.reset();
  editingId = "";
  setToday();
  updatePriceLabel();
  updateConditionalFields();
  updateEditMode();
  fields.complexName.focus();
}

function updateEditMode() {
  const isEditing = Boolean(editingId);
  formTitle.textContent = isEditing ? "매물 수정" : "매물 입력";
  listingSubmitButton.textContent = isEditing ? "수정 저장" : "매물장 생성";
  editCancelButton.classList.toggle("hidden", !isEditing);
}

function updatePriceLabel() {
  priceLabel.textContent = dealLabels[getDealType()];
  fields.price.placeholder = getDealType() === "월세" ? "예: 1억 / 450" : "예: 23억 5,000";
}

function updateConditionalFields() {
  const propertyType = getPropertyType();
  const usesBusinessFields = usesBusinessPropertyFields(propertyType);
  const isCommercial = isCommercialPropertyType(propertyType);
  const dealType = getDealType();

  document.querySelectorAll(".officetel-field").forEach((field) => {
    field.classList.toggle("hidden", !usesBusinessFields);
  });
  document.querySelectorAll(".registration-available-field").forEach((field) => {
    field.classList.toggle("hidden", !usesBusinessFields || isCommercial);
  });
  document.querySelectorAll(".officetel-monthly-field").forEach((field) => {
    field.classList.toggle("hidden", !(usesBusinessFields && dealType === "월세"));
  });
  document.querySelectorAll(".officetel-sale-field").forEach((field) => {
    field.classList.toggle("hidden", !(usesBusinessFields && dealType === "매매"));
  });
}

function getFormListingValues() {
  const propertyType = getPropertyType();
  return {
    propertyType,
    dealType: getDealType(),
    complexName: trimValue(fields.complexName),
    sizePyeong: trimValue(fields.sizePyeong),
    exclusivePyeong: trimValue(fields.exclusivePyeong),
    building: trimValue(fields.building),
    unit: trimValue(fields.unit),
    price: trimValue(fields.price),
    registrationDate: fields.registrationDate.value,
    date: fields.date.value,
    condition: trimValue(fields.condition),
    clearance: trimValue(fields.clearance),
    registrationAvailable: isCommercialPropertyType(propertyType) ? "불가" : fields.registrationAvailable.value,
    vatStatus: fields.vatStatus.value,
    businessType: fields.businessType.value,
    note: trimValue(fields.note),
    propertyOffice: trimValue(fields.propertyOffice),
  };
}

function startEdit(listing) {
  editingId = listing.id;
  document.querySelectorAll("[name='propertyType']").forEach((radio) => {
    radio.checked = radio.value === normalizePropertyType(listing.propertyType);
  });
  document.querySelectorAll("[name='dealType']").forEach((radio) => {
    radio.checked = radio.value === listing.dealType;
  });

  updatePriceLabel();
  updateConditionalFields();

  fields.complexName.value = listing.complexName;
  fields.sizePyeong.value = listing.sizePyeong;
  fields.exclusivePyeong.value = listing.exclusivePyeong || "";
  fields.building.value = listing.building;
  fields.unit.value = listing.unit;
  fields.price.value = listing.price;
  fields.registrationDate.value = getRegistrationDate(listing);
  fields.date.value = listing.date;
  fields.condition.value = getConditionText(listing);
  fields.clearance.value = getOccupancyText(listing);
  fields.registrationAvailable.value = normalizeRegistrationAvailable(listing.registrationAvailable);
  fields.vatStatus.value = normalizeVatStatus(listing.vatStatus);
  fields.businessType.value = normalizeBusinessType(listing.businessType);
  fields.note.value = listing.note;
  fields.propertyOffice.value = listing.propertyOffice;

  updateConditionalFields();
  updateEditMode();
  switchTab("registerPanel");
  fields.complexName.focus();
  showToast("수정할 매물을 불러왔습니다.");
}
