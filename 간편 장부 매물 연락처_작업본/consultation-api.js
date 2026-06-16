async function loadConsultationsFromDatabase() {
  const result = await requestOfficeJson("/consultations");
  return result.items || [];
}

async function createConsultationInDatabase(item) {
  const result = await requestOfficeJson("/consultations", {
    method: "POST",
    body: JSON.stringify({ item }),
  });
  return result.item;
}

async function updateConsultationInDatabase(id, item) {
  const result = await requestOfficeJson(`/consultations/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ item }),
  });
  return result.item;
}

async function deleteConsultationFromDatabase(id) {
  await requestOfficeJson(`/consultations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

async function importConsultationsIntoDatabase(items) {
  const result = await requestOfficeJson("/consultations/import", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  return result.items || [];
}
