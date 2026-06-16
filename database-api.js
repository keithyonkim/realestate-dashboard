async function loadListingsFromDatabase() {
  const result = await requestOfficeJson("/listings");
  return result.items.map(normalizeListing);
}

async function createListingInDatabase(listing) {
  const result = await requestOfficeJson("/listings", {
    method: "POST",
    body: JSON.stringify({ listing }),
  });
  return normalizeListing(result.item);
}

async function updateListingInDatabase(id, listing) {
  const result = await requestOfficeJson(`/listings/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ listing }),
  });
  return normalizeListing(result.item);
}

async function setListingCompletedInDatabase(id, completed, completedAt) {
  const result = await requestOfficeJson(`/listings/${encodeURIComponent(id)}/completed`, {
    method: "PATCH",
    body: JSON.stringify({ completed, completedAt }),
  });
  return normalizeListing(result.item);
}

async function deleteListingFromDatabase(id) {
  await requestOfficeJson(`/listings/${encodeURIComponent(id)}`, { method: "DELETE" });
}

async function deleteAllListingsFromDatabase() {
  await requestOfficeJson("/listings", { method: "DELETE" });
}

async function importListingsIntoDatabase(items) {
  const result = await requestOfficeJson("/listings/import", {
    method: "POST",
    body: JSON.stringify({ listings: items }),
  });
  return result.items.map(normalizeListing);
}

async function loadGlobalMemoFromDatabase() {
  const result = await requestOfficeJson("/settings/global-memo");
  return result.value || "";
}

async function saveGlobalMemoToDatabase(value) {
  await requestOfficeJson("/settings/global-memo", {
    method: "PUT",
    body: JSON.stringify({ value }),
  });
}
