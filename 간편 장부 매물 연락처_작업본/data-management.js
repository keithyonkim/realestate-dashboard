const state = {
  listings: [],
  consultations: [],
};

const els = {
  serverStatus: document.querySelector("#serverStatus"),
  listingCount: document.querySelector("#listingCount"),
  consultationCount: document.querySelector("#consultationCount"),
  listingCsvExport: document.querySelector("#listingCsvExport"),
  listingXlsxExport: document.querySelector("#listingXlsxExport"),
  listingCsvImport: document.querySelector("#listingCsvImport"),
  consultationCsvExport: document.querySelector("#consultationCsvExport"),
  consultationXlsxExport: document.querySelector("#consultationXlsxExport"),
  consultationCsvImport: document.querySelector("#consultationCsvImport"),
  backupPath: document.querySelector("#backupPath"),
  openBackupFolder: document.querySelector("#openBackupFolder"),
  toast: document.querySelector("#toast"),
};

const showToast = createToastNotifier(els.toast);

async function loadData() {
  try {
    const health = await checkOfficeServerConnection();
    if (health && health.backupFolder) {
      els.backupPath.textContent = health.backupFolder;
    }
    const [listings, consultations] = await Promise.all([
      loadListingsFromDatabase(),
      loadConsultationsFromDatabase(),
    ]);
    state.listings = listings;
    state.consultations = consultations;
    updateServerStatus(els.serverStatus, "connected", "저장 서버 연결됨");
    render();
  } catch (error) {
    updateServerStatus(els.serverStatus, "error", "저장 서버 연결 필요");
    showToast(error.message, true);
  }
}

async function handleOpenBackupFolder() {
  try {
    const result = await requestOfficeJson("/open-backup-folder", { method: "POST" });
    if (result && result.folder) els.backupPath.textContent = result.folder;
    showToast("백업 폴더를 열었습니다.");
  } catch (error) {
    showToast(error.message || "백업 폴더를 열지 못했습니다.", true);
  }
}

function render() {
  els.listingCount.textContent = `${state.listings.length}건`;
  els.consultationCount.textContent = `${state.consultations.length}건`;
  els.listingCsvExport.disabled = state.listings.length === 0;
  els.listingXlsxExport.disabled = state.listings.length === 0;
  els.consultationCsvExport.disabled = state.consultations.length === 0;
  els.consultationXlsxExport.disabled = state.consultations.length === 0;
}

function downloadCsv(text, filename) {
  downloadCsvFile(text, filename);
  showToast("CSV 파일을 만들었습니다.");
}

function handleListingCsvExport() {
  if (!state.listings.length) return;
  downloadCsv(buildCsvText(state.listings), getCsvFilename());
}

function handleListingXlsxExport() {
  if (!state.listings.length) return;
  downloadBlob(buildXlsxBlob(state.listings), getXlsxFilename());
  showToast("매물장 엑셀 XLSX 파일을 만들었습니다.");
}

function handleConsultationCsvExport() {
  if (!state.consultations.length) return;
  downloadCsv(buildConsultationCsvText(state.consultations), getConsultationCsvFilename());
}

function handleConsultationXlsxExport() {
  if (!state.consultations.length) return;
  downloadBlob(buildConsultationXlsxBlob(state.consultations), getConsultationXlsxFilename());
  showToast("상담메모장 엑셀 XLSX 파일을 만들었습니다.");
}

async function handleListingCsvImport() {
  const file = els.listingCsvImport.files[0];
  if (!file) return;

  try {
    const listings = parseListingsFromCsvText(await file.text());
    if (listings.length) {
      await importListingsIntoDatabase(listings);
    }
    els.listingCsvImport.value = "";
    await loadData();
    showToast(listings.length ? `매물 ${listings.length}건을 불러왔습니다.` : "불러올 매물이 없습니다.");
  } catch (error) {
    els.listingCsvImport.value = "";
    showToast(error.message || "매물장 CSV를 불러오지 못했습니다.", true);
  }
}

async function handleConsultationCsvImport() {
  const file = els.consultationCsvImport.files[0];
  if (!file) return;

  try {
    const items = parseConsultationsFromCsvText(await file.text());
    if (items.length) {
      await importConsultationsIntoDatabase(items);
    }
    els.consultationCsvImport.value = "";
    await loadData();
    showToast(items.length ? `상담 기록 ${items.length}건을 불러왔습니다.` : "불러올 상담 기록이 없습니다.");
  } catch (error) {
    els.consultationCsvImport.value = "";
    showToast(error.message || "상담메모장 CSV를 불러오지 못했습니다.", true);
  }
}

els.listingCsvExport.addEventListener("click", handleListingCsvExport);
els.listingXlsxExport.addEventListener("click", handleListingXlsxExport);
els.listingCsvImport.addEventListener("change", handleListingCsvImport);
els.consultationCsvExport.addEventListener("click", handleConsultationCsvExport);
els.consultationXlsxExport.addEventListener("click", handleConsultationXlsxExport);
els.consultationCsvImport.addEventListener("change", handleConsultationCsvImport);
els.openBackupFolder.addEventListener("click", handleOpenBackupFolder);

loadData();
