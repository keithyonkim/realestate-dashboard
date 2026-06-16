const { randomUUID } = require("node:crypto");
const { asText, asTimestamp, runTransaction } = require("./server-data-utils.js");

function createListingRepository(database) {
  const selectAll = database.prepare(`
    SELECT * FROM listings
    ORDER BY registration_date DESC, created_at DESC
  `);
  const selectById = database.prepare("SELECT * FROM listings WHERE id = ?");
  const insert = database.prepare(`
    INSERT INTO listings (
      id, property_type, deal_type, complex_name, size_pyeong, exclusive_pyeong,
      building, unit, price, registration_date, move_date, condition, occupancy,
      registration_available, vat_status, business_type, completed, completed_at,
      note, property_office, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);
  const update = database.prepare(`
    UPDATE listings SET
      property_type = ?, deal_type = ?, complex_name = ?, size_pyeong = ?,
      exclusive_pyeong = ?, building = ?, unit = ?, price = ?, registration_date = ?,
      move_date = ?, condition = ?, occupancy = ?, registration_available = ?,
      vat_status = ?, business_type = ?, completed = ?, completed_at = ?, note = ?,
      property_office = ?, created_at = ?, updated_at = ?
    WHERE id = ?
  `);
  const updateCompleted = database.prepare(`
    UPDATE listings
    SET completed = ?, completed_at = ?, updated_at = ?
    WHERE id = ?
  `);
  const deleteById = database.prepare("DELETE FROM listings WHERE id = ?");
  const deleteAll = database.prepare("DELETE FROM listings");
  const selectSetting = database.prepare("SELECT value FROM settings WHERE key = ?");
  const upsertSetting = database.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `);

  function normalizeIncoming(listing, id = "") {
    const propertyType = asText(listing.propertyType || listing.buildingType || "아파트");
    const isCommercial = propertyType === "상가/사무실";
    const now = Date.now();

    return {
      id: id || asText(listing.id) || randomUUID(),
      propertyType,
      dealType: asText(listing.dealType || "매매"),
      complexName: asText(listing.complexName),
      sizePyeong: asText(listing.sizePyeong),
      exclusivePyeong: asText(listing.exclusivePyeong),
      building: asText(listing.building),
      unit: asText(listing.unit),
      price: asText(listing.price),
      registrationDate: asText(listing.registrationDate),
      date: asText(listing.date),
      condition: asText(listing.condition),
      clearance: asText(listing.clearance),
      registrationAvailable: isCommercial ? "불가" : asText(listing.registrationAvailable || "가능"),
      vatStatus: asText(listing.vatStatus || "부가세없음"),
      businessType: asText(listing.businessType || "없음"),
      completed: Boolean(listing.completed),
      completedAt: Boolean(listing.completed) ? asText(listing.completedAt) : "",
      note: asText(listing.note),
      propertyOffice: asText(listing.propertyOffice || listing.office || listing.brokerage || listing.realEstate),
      createdAt: asTimestamp(listing.createdAt, now),
      updatedAt: now,
    };
  }

  function mapRow(row) {
    return {
      id: row.id,
      propertyType: row.property_type,
      dealType: row.deal_type,
      complexName: row.complex_name,
      sizePyeong: row.size_pyeong,
      exclusivePyeong: row.exclusive_pyeong,
      building: row.building,
      unit: row.unit,
      price: row.price,
      registrationDate: row.registration_date,
      date: row.move_date,
      condition: row.condition,
      clearance: row.occupancy,
      registrationAvailable: row.registration_available,
      vatStatus: row.vat_status,
      businessType: row.business_type,
      completed: Boolean(row.completed),
      completedAt: row.completed_at,
      note: row.note,
      propertyOffice: row.property_office,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function getInsertArguments(listing) {
    return [
      listing.id, listing.propertyType, listing.dealType, listing.complexName,
      listing.sizePyeong, listing.exclusivePyeong, listing.building, listing.unit, listing.price,
      listing.registrationDate, listing.date, listing.condition, listing.clearance,
      listing.registrationAvailable, listing.vatStatus, listing.businessType,
      listing.completed ? 1 : 0, listing.completedAt, listing.note,
      listing.propertyOffice, listing.createdAt, listing.updatedAt,
    ];
  }

  function getUpdateArguments(listing) {
    return [
      listing.propertyType, listing.dealType, listing.complexName,
      listing.sizePyeong, listing.exclusivePyeong, listing.building, listing.unit, listing.price,
      listing.registrationDate, listing.date, listing.condition, listing.clearance,
      listing.registrationAvailable, listing.vatStatus, listing.businessType,
      listing.completed ? 1 : 0, listing.completedAt, listing.note,
      listing.propertyOffice, listing.createdAt, listing.updatedAt, listing.id,
    ];
  }

  function createWithUniqueId(listing) {
    let nextListing = normalizeIncoming(listing);

    while (selectById.get(nextListing.id)) {
      nextListing = { ...nextListing, id: randomUUID() };
    }

    insert.run(...getInsertArguments(nextListing));
    return mapRow(selectById.get(nextListing.id));
  }

  return {
    list() {
      return selectAll.all().map(mapRow);
    },

    create(listing) {
      return createWithUniqueId(listing);
    },

    importMany(items) {
      return runTransaction(database, () => items.map(createWithUniqueId));
    },

    deleteAll() {
      deleteAll.run();
    },

    getGlobalMemo() {
      const row = selectSetting.get("global-memo");
      return row ? row.value : "";
    },

    saveGlobalMemo(value) {
      upsertSetting.run("global-memo", asText(value), Date.now());
    },

    setCompleted(id, completed, completedAt) {
      const result = updateCompleted.run(completed ? 1 : 0, completed ? asText(completedAt) : "", Date.now(), id);
      return result.changes === 0 ? null : mapRow(selectById.get(id));
    },

    update(id, changes) {
      const current = selectById.get(id);
      if (!current) return null;

      const listing = normalizeIncoming({ ...mapRow(current), ...changes }, id);
      update.run(...getUpdateArguments(listing));
      return mapRow(selectById.get(id));
    },

    delete(id) {
      return deleteById.run(id).changes > 0;
    },
  };
}

module.exports = { createListingRepository };
