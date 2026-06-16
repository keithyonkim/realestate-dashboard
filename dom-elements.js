const form = document.querySelector("#listingForm");
const fields = {
  propertyType: document.querySelectorAll("[name='propertyType']"),
  complexName: document.querySelector("#complexName"),
  sizePyeong: document.querySelector("#sizePyeong"),
  exclusivePyeong: document.querySelector("#exclusivePyeong"),
  building: document.querySelector("#building"),
  unit: document.querySelector("#unit"),
  price: document.querySelector("#price"),
  registrationDate: document.querySelector("#registrationDate"),
  date: document.querySelector("#date"),
  condition: document.querySelector("#condition"),
  clearance: document.querySelector("#clearance"),
  registrationAvailable: document.querySelector("#registrationAvailable"),
  vatStatus: document.querySelector("#vatStatus"),
  businessType: document.querySelector("#businessType"),
  note: document.querySelector("#note"),
  propertyOffice: document.querySelector("#propertyOffice"),
};

const priceLabel = document.querySelector("#priceLabel");
const sizePyeongLabel = document.querySelector("#sizePyeongLabel");
const dealSummary = document.querySelector("#dealSummary");
const latestPreview = document.querySelector("#latestPreview");
const totalCount = document.querySelector("#totalCount");
const saleCount = document.querySelector("#saleCount");
const leaseCount = document.querySelector("#leaseCount");
const monthlyCount = document.querySelector("#monthlyCount");
const formTitle = document.querySelector("#formTitle");
const globalMemo = document.querySelector("#globalMemo");
const globalMemoStatus = document.querySelector("#globalMemoStatus");
const clearFormButton = document.querySelector("#clearFormButton");
const editCancelButton = document.querySelector("#editCancelButton");
const listingSubmitButton = document.querySelector("#listingSubmitButton");
const clearAllButton = document.querySelector("#clearAllButton");
const clearAllCount = document.querySelector("#clearAllCount");
const searchKeyword = document.querySelector("#searchKeyword");
const searchPropertyType = document.querySelector("#searchPropertyType");
const searchDealType = document.querySelector("#searchDealType");
const searchCondition = document.querySelector("#searchCondition");
const searchClearance = document.querySelector("#searchClearance");
const searchRegistrationAvailable = document.querySelector("#searchRegistrationAvailable");
const searchVatStatus = document.querySelector("#searchVatStatus");
const searchBusinessType = document.querySelector("#searchBusinessType");
const searchSort = document.querySelector("#searchSort");
const searchPageSize = document.querySelector("#searchPageSize");
const searchClearButton = document.querySelector("#searchClearButton");
const searchCopyAllButton = document.querySelector("#searchCopyAllButton");
const searchCount = document.querySelector("#searchCount");
const searchTableHeadRow = document.querySelector("#searchTableHeadRow");
const searchTableBody = document.querySelector("#searchTableBody");
const searchPagination = document.querySelector("#searchPagination");
const searchColumnsResetButton = document.querySelector("#searchColumnsResetButton");
const searchColumnsList = document.querySelector("#searchColumnsList");
const toast = document.querySelector("#toast");
const detailModal = document.querySelector("#detailModal");
const detailModalBadge = document.querySelector("#detailModalBadge");
const detailModalTitle = document.querySelector("#detailModalTitle");
const detailModalSubtitle = document.querySelector("#detailModalSubtitle");
const detailModalBody = document.querySelector("#detailModalBody");
const detailModalClose = document.querySelector("#detailModalClose");
