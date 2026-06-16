let searchState = { page: 1, sortColumn: "", sortDirection: "" };
let editingId = "";
let listings = [];

async function refreshListingsFromDatabase({ renderAfter = true } = {}) {
  listings = await loadListingsFromDatabase();
  if (renderAfter) render();
}

async function migrateLegacyBrowserListingsIfNeeded() {
  if (listings.length > 0) return;

  const legacyListings = loadLegacyListingsFromStorage();
  if (legacyListings.length === 0) return;

  await importListingsIntoDatabase(legacyListings);
  localStorage.removeItem(STORAGE_KEY);
  listings = await loadListingsFromDatabase();
}

function showDatabaseError(error) {
  console.error(error);
  showToast(error.message || "데이터베이스 연결을 확인해 주세요.");
}

function getListingById(id) {
  return listings.find((listing) => listing.id === id);
}

async function deleteListing(id) {
  const listing = getListingById(id);
  const label = listing ? `${listing.complexName || "이 매물"} ${formatBuilding(listing.building)} ${formatUnit(listing.unit)}` : "이 매물";
  if (!confirm(`${label}을 삭제할까요?`)) return;

  try {
    await deleteListingFromDatabase(id);
    if (editingId === id) resetForm();
    await refreshListingsFromDatabase();
    showToast("매물이 삭제되었습니다.");
  } catch (error) {
    showDatabaseError(error);
  }
}

async function toggleCompleted(id) {
  const current = getListingById(id);
  if (!current) return;

  try {
    const completed = !current.completed;
    const completedAt = completed ? toDateInputValue(new Date()) : "";
    await setListingCompletedInDatabase(id, completed, completedAt);
    await refreshListingsFromDatabase();
    const listing = getListingById(id);
    showToast(listing?.completed ? `거래완료로 표시했습니다. ${formatDate(getCompletedDate(listing))}` : "거래완료 표시를 해제했습니다.");
  } catch (error) {
    showDatabaseError(error);
  }
}

function handleListingSubmit(event) {
  event.preventDefault();

  const values = getFormListingValues();

  if (editingId) {
    updateListing(values);
    return;
  }

  createListing(values);
}

async function updateListing(values) {
  const existing = getListingById(editingId);
  if (!existing) {
    resetForm();
    showToast("수정할 매물을 찾을 수 없습니다.");
    return;
  }

  try {
    await updateListingInDatabase(editingId, {
      ...existing,
      ...values,
      id: existing.id,
      completed: existing.completed,
      completedAt: existing.completedAt,
      createdAt: existing.createdAt,
    });
    await refreshListingsFromDatabase();
    resetForm();
    showToast("매물이 수정되었습니다.");
  } catch (error) {
    showDatabaseError(error);
  }
}

async function createListing(values) {
  const listing = {
    id: createId(),
    ...values,
    completed: false,
    completedAt: "",
    createdAt: Date.now(),
  };

  try {
    await createListingInDatabase(listing);
    await refreshListingsFromDatabase({ renderAfter: false });
    searchState.page = 1;
    render();
    resetForm();
    showToast("매물장이 생성되었습니다.");
  } catch (error) {
    showDatabaseError(error);
  }
}

async function clearAllListings() {
  if (listings.length === 0) return;
  if (!confirm(`등록된 매물 ${listings.length}건을 모두 삭제할까요?\n삭제한 매물은 되돌릴 수 없습니다.`)) return;

  try {
    await deleteAllListingsFromDatabase();
    listings = [];
    searchState.page = 1;
    render();
    showToast("전체 매물이 삭제되었습니다.");
  } catch (error) {
    showDatabaseError(error);
  }
}

function showDealTypeInSearch(type) {
  searchDealType.value = type;
  searchKeyword.value = "";
  searchState.page = 1;
  switchTab("searchPanel");
  renderSearch();
}

function handleDealSummaryClick(event) {
  const button = event.target.closest("button[data-action='view-search']");
  if (!button) return;

  showDealTypeInSearch(button.dataset.type);
}

function resetSearchFilters() {
  searchKeyword.value = "";
  searchPropertyType.value = "";
  searchDealType.value = "";
  searchCondition.value = "";
  searchClearance.value = "";
  searchRegistrationAvailable.value = "";
  searchVatStatus.value = "";
  searchBusinessType.value = "";
  searchSort.value = "latest";
  searchPageSize.value = "10";
  searchState = { ...searchState, page: 1, sortColumn: "", sortDirection: "" };
  renderSearch();
}

function refreshSearchResults(event) {
  if (event?.currentTarget === searchSort) {
    searchState.sortColumn = "";
    searchState.sortDirection = "";
  }
  searchState.page = 1;
  renderSearch();
}

function copyAllSearchResults() {
  const filtered = getFilteredListings();
  if (filtered.length === 0) return;

  copyText(filtered.map(getCopyMessage).join("\n\n"));
}

function handleSearchColumnOptionsClick(event) {
  const button = event.target.closest("button[data-action='move-column']");
  if (!button) return;

  moveSearchColumn(button.dataset.columnId, button.dataset.direction);
}

function handleSearchColumnOptionsChange(event) {
  const input = event.target.closest("input[data-action='toggle-column']");
  if (!input) return;

  toggleSearchColumnVisibility(input.dataset.columnId, input.checked);
}

function handleSearchHeaderClick(event) {
  const button = event.target.closest("button[data-action='sort-column']");
  if (!button) return;

  const columnId = button.dataset.columnId;
  const nextDirection = searchState.sortColumn === columnId && searchState.sortDirection === "desc" ? "asc" : "desc";
  searchState.sortColumn = columnId;
  searchState.sortDirection = nextDirection;
  searchState.page = 1;
  renderSearch();
}

function handleSearchAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const listing = getListingById(button.dataset.id);
  if (!listing) return;

  if (button.dataset.action === "copy") {
    copyText(getCopyMessage(listing));
  }

  if (button.dataset.action === "edit") {
    startEdit(listing);
  }

  if (button.dataset.action === "complete") {
    toggleCompleted(listing.id);
  }

  if (button.dataset.action === "delete") {
    deleteListing(listing.id);
  }
}

function handleSearchRowDoubleClick(event) {
  if (event.target.closest("button")) return;

  const row = event.target.closest("tr[data-id]");
  if (!row) return;

  const listing = getListingById(row.dataset.id);
  if (listing) openDetailModal(listing);
}

function handlePaginationClick(event) {
  const button = event.target.closest("button[data-page]");
  if (!button) return;

  searchState.page += button.dataset.page === "next" ? 1 : -1;
  renderSearch();
}

function handleDetailBackdropClick(event) {
  if (event.target === detailModal) closeDetailModal();
}

function handleEscapeKey(event) {
  if (event.key === "Escape" && !detailModal.classList.contains("hidden")) {
    closeDetailModal();
  }
}

function bindEvents() {
  form.addEventListener("submit", handleListingSubmit);

  document.querySelectorAll("[name='dealType']").forEach((radio) => {
    radio.addEventListener("change", () => {
      updatePriceLabel();
      updateConditionalFields();
    });
  });

  document.querySelectorAll("[name='propertyType']").forEach((radio) => {
    radio.addEventListener("change", updateConditionalFields);
  });

  clearFormButton.addEventListener("click", resetForm);
  editCancelButton.addEventListener("click", resetForm);
  clearAllButton.addEventListener("click", clearAllListings);
  dealSummary.addEventListener("click", handleDealSummaryClick);
  searchClearButton.addEventListener("click", resetSearchFilters);
  searchCopyAllButton.addEventListener("click", copyAllSearchResults);
  searchColumnsResetButton.addEventListener("click", resetSearchColumnSettings);
  searchColumnsList.addEventListener("click", handleSearchColumnOptionsClick);
  searchColumnsList.addEventListener("change", handleSearchColumnOptionsChange);
  searchTableHeadRow.addEventListener("click", handleSearchHeaderClick);
  searchTableBody.addEventListener("click", handleSearchAction);
  searchTableBody.addEventListener("dblclick", handleSearchRowDoubleClick);
  searchPagination.addEventListener("click", handlePaginationClick);
  detailModalClose.addEventListener("click", closeDetailModal);
  detailModal.addEventListener("click", handleDetailBackdropClick);
  document.addEventListener("keydown", handleEscapeKey);
  globalMemo.addEventListener("input", saveGlobalMemo);

  const searchInputs = [searchKeyword, searchPropertyType, searchDealType, searchCondition, searchClearance, searchRegistrationAvailable, searchVatStatus, searchBusinessType, searchSort, searchPageSize];
  searchInputs.forEach((input) => {
    const eventType = [searchKeyword, searchCondition, searchClearance].includes(input) ? "input" : "change";
    input.addEventListener(eventType, refreshSearchResults);
  });

  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });
}

async function initializeApp() {
  bindEvents();
  setToday();
  updatePriceLabel();
  updateConditionalFields();
  renderSearchColumnOptions();
  render();

  try {
    await refreshListingsFromDatabase({ renderAfter: false });
    await migrateLegacyBrowserListingsIfNeeded();
    await loadGlobalMemo();
    render();
  } catch (error) {
    showDatabaseError(error);
  }
}

initializeApp();
