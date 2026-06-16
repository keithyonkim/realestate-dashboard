function openConsultationTab(tabName) {
  state.activeTab = tabName;
  els.tabs.forEach((button) => button.classList.toggle("active", button.dataset.tab === tabName));
  els.panels.forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === tabName));
}

function renderConsultationPage() {
  renderConsultationSummary();
  renderConsultationRecords();
  renderPhoneSelection();
  renderConsultationFollowups();
}

function renderConsultationSummary() {
  const today = getLocalDateKey(new Date());
  const now = Date.now();
  const followups = state.items.filter(hasOpenFollowup);
  const todayCount = followups.filter((item) => item.followUpAt.slice(0, 10) === today).length;
  const overdueCount = followups.filter((item) => new Date(item.followUpAt).getTime() < now).length;

  els.totalCount.textContent = state.items.length;
  els.activeCount.textContent = state.items.filter((item) => !terminalStatuses.has(item.status)).length;
  els.todayCount.textContent = todayCount;
  els.overdueCount.textContent = overdueCount;
  els.listBadge.textContent = state.items.length;
  els.phoneBadge.textContent = getPhoneConsultations().length;
  els.followupBadge.textContent = followups.length;
}

function renderConsultationRecords() {
  const query = els.searchInput.value.trim().toLowerCase();
  const status = els.statusFilter.value.trim().toLowerCase();
  const filtered = state.items.filter((item) => {
    const target = [
      item.phone, item.dealType, item.propertyType,
      item.complexName, item.budget, item.memo, item.mustHave, item.followUpNote,
    ].join(" ").toLowerCase();
    return (!query || target.includes(query)) && (!status || item.status.toLowerCase().includes(status));
  });

  els.recordsList.innerHTML = filtered.length
    ? filtered.map((item) => createConsultationCardHtml(item)).join("")
    : createEmptyStateHtml("조건에 맞는 상담 기록이 없습니다.");
}

function renderConsultationFollowups() {
  const followups = state.items
    .filter(hasOpenFollowup)
    .sort((left, right) => new Date(left.followUpAt) - new Date(right.followUpAt));

  els.followupList.innerHTML = followups.length
    ? followups.map((item) => createConsultationCardHtml(item, true)).join("")
    : createEmptyStateHtml("등록된 연락 일정이 없습니다.");
}

function renderPhoneSelection() {
  const items = getPhoneConsultations();
  const currentIds = new Set(items.map((item) => item.id));
  state.selectedPhoneIds = new Set([...state.selectedPhoneIds].filter((id) => currentIds.has(id)));
  const selectedCount = state.selectedPhoneIds.size;

  els.selectedPhoneCount.textContent = `${selectedCount}개 선택`;
  els.selectAllPhones.checked = items.length > 0 && selectedCount === items.length;
  els.selectAllPhones.indeterminate = selectedCount > 0 && selectedCount < items.length;
  els.copySelectedPhones.disabled = selectedCount === 0;
  els.clearPhoneSelection.disabled = selectedCount === 0;
  els.phoneList.innerHTML = items.length
    ? items.map((item) => createPhoneSelectionCardHtml(item)).join("")
    : createEmptyStateHtml("전화번호가 입력된 상담 기록이 없습니다.");
}

function getPhoneConsultations() {
  return state.items.filter((item) => item.phone);
}

function createPhoneSelectionCardHtml(item) {
  const title = item.complexName || "단지명 미입력";
  return `
    <label class="phone-select-card">
      <span class="phone-select-main">
        <input type="checkbox" data-phone-id="${item.id}" ${state.selectedPhoneIds.has(item.id) ? "checked" : ""} />
        <span>
          <strong>${escapeHtml(title)}</strong>
          <span class="phone-number">${escapeHtml(item.phone)}</span>
        </span>
      </span>
      <span class="pill">${escapeHtml(item.status)}</span>
    </label>
  `;
}

function hasOpenFollowup(item) {
  return Boolean(item.followUpAt) && !terminalStatuses.has(item.status);
}

function createConsultationCardHtml(item, showFollowup = false) {
  const cardTitle = item.complexName || item.phone || "미상 손님";
  const condition = [
    item.dealType,
    item.propertyType,
    item.complexName,
    item.budget,
  ].filter(Boolean).join(" · ");
  const detail = [
    item.desiredSize,
    item.roomCount,
    item.moveDate ? `입주 ${item.moveDate}` : "",
  ].filter(Boolean).join(" · ");
  const followupLabel = item.followUpAt ? getFollowupLabel(item.followUpAt) : "";
  const followupTone = item.followUpAt && new Date(item.followUpAt).getTime() < Date.now() ? "danger" : "warn";

  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <div class="record-title">
            <strong>${escapeHtml(cardTitle)}</strong>
            <span class="pill">${escapeHtml(item.status)}</span>
            ${followupLabel ? `<span class="pill ${followupTone}">${escapeHtml(followupLabel)}</span>` : ""}
          </div>
          <p class="record-meta">${escapeHtml(item.phone || "연락처 미입력")} · 상담 ${escapeHtml(formatConsultationDateOnly(item.consultationDate))}${item.source ? ` · ${escapeHtml(item.source)}` : ""}</p>
        </div>
        <div class="record-actions">
          ${item.followUpAt ? `<button class="text-button" type="button" data-calendar="${item.id}">캘린더 추가</button>` : ""}
          <button class="text-button" type="button" data-copy="${item.id}">카톡 복사</button>
          <button class="text-button" type="button" data-edit="${item.id}">수정</button>
          <button class="text-button danger" type="button" data-delete="${item.id}">삭제</button>
        </div>
      </div>
      <p class="record-condition">${escapeHtml(condition || "조건 미입력")}</p>
      ${detail ? `<p class="record-meta">${escapeHtml(detail)}</p>` : ""}
      ${item.mustHave ? `<p class="record-meta">필수: ${escapeHtml(item.mustHave)}</p>` : ""}
      ${item.memo ? `<p class="record-memo">${escapeHtml(item.memo)}</p>` : ""}
      ${showFollowup && item.followUpNote ? `<p class="followup-note">다음 할 일: ${escapeHtml(item.followUpNote)}</p>` : ""}
    </article>
  `;
}

function getFollowupLabel(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  const today = getLocalDateKey(new Date());
  const day = getLocalDateKey(date);
  if (date.getTime() < Date.now()) return `지난 연락 ${formatConsultationDateTime(value)}`;
  if (day === today) return `오늘 ${formatConsultationTime(date)}`;
  return `연락 ${formatConsultationDateTime(value)}`;
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatConsultationDateOnly(value) {
  if (!value) return "날짜 미입력";
  const [year, month, day] = value.split("-");
  return `${year}.${month}.${day}`;
}

function formatConsultationDateTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return `${getLocalDateKey(date).replaceAll("-", ".")} ${formatConsultationTime(date)}`;
}

function formatConsultationTime(date) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function createEmptyStateHtml(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}
