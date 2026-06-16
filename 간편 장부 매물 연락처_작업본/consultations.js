const terminalStatuses = new Set(["계약 완료", "종료"]);

const state = {
  items: [],
  activeTab: "form",
  selectedPhoneIds: new Set(),
};

const els = {
  serverStatus: document.querySelector("#serverStatus"),
  totalCount: document.querySelector("#totalCount"),
  activeCount: document.querySelector("#activeCount"),
  todayCount: document.querySelector("#todayCount"),
  overdueCount: document.querySelector("#overdueCount"),
  listBadge: document.querySelector("#listBadge"),
  phoneBadge: document.querySelector("#phoneBadge"),
  followupBadge: document.querySelector("#followupBadge"),
  tabs: document.querySelectorAll("[data-tab]"),
  panels: document.querySelectorAll("[data-panel]"),
  form: document.querySelector("#consultationForm"),
  formTitle: document.querySelector("#formTitle"),
  resetForm: document.querySelector("#resetForm"),
  searchInput: document.querySelector("#searchInput"),
  statusFilter: document.querySelector("#statusFilter"),
  recordsList: document.querySelector("#recordsList"),
  phoneList: document.querySelector("#phoneList"),
  selectAllPhones: document.querySelector("#selectAllPhones"),
  selectedPhoneCount: document.querySelector("#selectedPhoneCount"),
  clearPhoneSelection: document.querySelector("#clearPhoneSelection"),
  copySelectedPhones: document.querySelector("#copySelectedPhones"),
  followupList: document.querySelector("#followupList"),
  addFormToCalendar: document.querySelector("#addFormToCalendar"),
  toast: document.querySelector("#toast"),
};

const showToast = createToastNotifier(els.toast);
const formFields = [
  "recordId", "phone", "consultationDate", "source",
  "dealType", "propertyType", "status", "complexName", "budget", "moveDate",
  "desiredSize", "roomCount", "mustHave", "memo", "followUpAt",
  "followUpNote", "privacyConsent",
];

function bindConsultationEvents() {
  els.tabs.forEach((button) => {
    button.addEventListener("click", () => openConsultationTab(button.dataset.tab));
  });

  document.querySelectorAll("[data-open-form]").forEach((button) => {
    button.addEventListener("click", () => {
      resetConsultationForm();
      openConsultationTab("form");
    });
  });

  els.form.addEventListener("submit", saveConsultation);
  els.resetForm.addEventListener("click", resetConsultationForm);
  els.searchInput.addEventListener("input", renderConsultationRecords);
  els.statusFilter.addEventListener("input", renderConsultationRecords);
  els.recordsList.addEventListener("click", handleConsultationCardAction);
  els.phoneList.addEventListener("change", handlePhoneSelection);
  els.selectAllPhones.addEventListener("change", toggleAllPhones);
  els.clearPhoneSelection.addEventListener("click", clearPhoneSelection);
  els.copySelectedPhones.addEventListener("click", copySelectedPhoneNumbers);
  els.followupList.addEventListener("click", handleConsultationCardAction);
  els.addFormToCalendar.addEventListener("click", () => openGoogleCalendar(getConsultationFormValues()));
}

async function loadConsultations() {
  try {
    await checkOfficeServerConnection();
    state.items = await loadConsultationsFromDatabase();
    updateServerStatus(els.serverStatus, "connected", "저장 서버 연결됨");
    renderConsultationPage();
  } catch (error) {
    updateServerStatus(els.serverStatus, "error", "저장 서버 연결 필요");
    showToast(error.message, true);
  }
}

async function saveConsultation(event) {
  event.preventDefault();
  const item = getConsultationFormValues();

  try {
    if (item.id) {
      const updatedItem = await updateConsultationInDatabase(item.id, item);
      state.items = state.items.map((current) => current.id === updatedItem.id ? updatedItem : current);
      showToast("상담 메모를 수정했습니다.");
    } else {
      state.items.unshift(await createConsultationInDatabase(item));
      showToast("상담 메모를 저장했습니다.");
    }

    resetConsultationForm();
    renderConsultationPage();
    openConsultationTab("list");
  } catch (error) {
    showToast(error.message, true);
  }
}

function getConsultationFormValues() {
  return {
    id: getTrimmedFieldValue("recordId"),
    phone: getTrimmedFieldValue("phone"),
    consultationDate: getTrimmedFieldValue("consultationDate"),
    source: getTrimmedFieldValue("source"),
    dealType: getTrimmedFieldValue("dealType"),
    propertyType: getTrimmedFieldValue("propertyType"),
    status: getTrimmedFieldValue("status"),
    complexName: getTrimmedFieldValue("complexName"),
    budget: getTrimmedFieldValue("budget"),
    moveDate: getTrimmedFieldValue("moveDate"),
    desiredSize: getTrimmedFieldValue("desiredSize"),
    roomCount: getTrimmedFieldValue("roomCount"),
    mustHave: getTrimmedFieldValue("mustHave"),
    memo: getTrimmedFieldValue("memo"),
    followUpAt: getTrimmedFieldValue("followUpAt"),
    followUpNote: getTrimmedFieldValue("followUpNote"),
    privacyConsent: document.querySelector("#privacyConsent").checked,
  };
}

function getTrimmedFieldValue(id) {
  return document.querySelector(`#${id}`).value.trim();
}

function resetConsultationForm() {
  els.form.reset();
  document.querySelector("#recordId").value = "";
  document.querySelector("#consultationDate").value = getLocalDateKey(new Date());
  els.formTitle.textContent = "새 상담 메모";
}

function handlePhoneSelection(event) {
  const id = event.target.dataset.phoneId;
  if (!id) return;

  if (event.target.checked) {
    state.selectedPhoneIds.add(id);
  } else {
    state.selectedPhoneIds.delete(id);
  }
  renderPhoneSelection();
}

function toggleAllPhones() {
  state.selectedPhoneIds = els.selectAllPhones.checked
    ? new Set(getPhoneConsultations().map((item) => item.id))
    : new Set();
  renderPhoneSelection();
}

function clearPhoneSelection() {
  state.selectedPhoneIds = new Set();
  renderPhoneSelection();
}

async function copySelectedPhoneNumbers() {
  const phoneNumbers = getPhoneConsultations()
    .filter((item) => state.selectedPhoneIds.has(item.id))
    .map((item) => item.phone.trim())
    .filter(Boolean);

  if (!phoneNumbers.length) {
    showToast("복사할 전화번호를 선택해 주세요.", true);
    return;
  }

  const text = phoneNumbers.join(",");
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${phoneNumbers.length}개의 전화번호를 복사했습니다.`);
  } catch {
    window.prompt("아래 전화번호를 복사해 주세요.", text);
  }
}

async function handleConsultationCardAction(event) {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  const copyId = event.target.dataset.copy;
  const calendarId = event.target.dataset.calendar;

  if (editId) editConsultation(editId);
  if (deleteId) await deleteConsultation(deleteId);
  if (copyId) await copyConsultation(copyId);
  if (calendarId) openGoogleCalendar(state.items.find((item) => item.id === calendarId));
}

function editConsultation(id) {
  const item = state.items.find((current) => current.id === id);
  if (!item) return;

  formFields.forEach((field) => {
    const input = document.querySelector(`#${field}`);
    if (field === "recordId") {
      input.value = item.id;
    } else if (field === "privacyConsent") {
      input.checked = Boolean(item.privacyConsent);
    } else {
      input.value = item[field] || "";
    }
  });

  els.formTitle.textContent = `${item.complexName || item.phone || "미상 손님"} 상담 수정`;
  openConsultationTab("form");
  document.querySelector("#phone").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteConsultation(id) {
  const item = state.items.find((current) => current.id === id);
  if (!item || !confirm(`${item.complexName || item.phone || "미상 손님"} 상담 기록을 삭제할까요?`)) return;

  try {
    await deleteConsultationFromDatabase(id);
    state.items = state.items.filter((current) => current.id !== id);
    renderConsultationPage();
    showToast("상담 기록을 삭제했습니다.");
  } catch (error) {
    showToast(error.message, true);
  }
}

async function copyConsultation(id) {
  const item = state.items.find((current) => current.id === id);
  if (!item) return;

  const text = [
    "[손님 상담 메모]",
    `상담일: ${formatConsultationDateOnly(item.consultationDate)}`,
    `연락처: ${item.phone || "-"}`,
    `단지명: ${item.complexName || "-"}`,
    `금액 조건: ${item.budget || "-"}`,
    `상담 메모: ${item.memo || "-"}`,
  ].join("\n");

  try {
    await navigator.clipboard.writeText(text);
    showToast("상담 메모를 복사했습니다.");
  } catch {
    window.prompt("아래 내용을 복사해 주세요.", text);
  }
}

function openGoogleCalendar(item) {
  if (!item?.followUpAt) {
    showToast("다음 연락 일시를 먼저 입력해 주세요.", true);
    return;
  }

  const start = new Date(item.followUpAt);
  if (!Number.isFinite(start.getTime())) {
    showToast("다음 연락 일시를 확인해 주세요.", true);
    return;
  }

  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `[부동산 상담 연락] ${item.complexName || "손님 확인"}`,
    dates: `${formatGoogleCalendarDate(start)}/${formatGoogleCalendarDate(end)}`,
    details: item.followUpNote || "손님에게 후속 연락",
  });

  window.open(`https://calendar.google.com/calendar/render?${params}`, "_blank", "noopener");
}

function formatGoogleCalendarDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}${month}${day}T${hours}${minutes}00`;
}

bindConsultationEvents();
resetConsultationForm();
loadConsultations();
