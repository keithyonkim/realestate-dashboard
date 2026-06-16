const { randomUUID } = require("node:crypto");
const { asText, asTimestamp, runTransaction } = require("./server-data-utils.js");

function createConsultationRepository(database) {
  const selectAll = database.prepare(`
    SELECT * FROM consultations
    ORDER BY consultation_date DESC, updated_at DESC
  `);
  const selectById = database.prepare("SELECT * FROM consultations WHERE id = ?");
  const insert = database.prepare(`
    INSERT INTO consultations (
      id, phone, consultation_date, source, deal_type, property_type, complex_name,
      budget, desired_size, room_count, move_date, must_have, memo, status,
      follow_up_at, follow_up_note, privacy_consent, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);
  const update = database.prepare(`
    UPDATE consultations SET
      phone = ?, consultation_date = ?, source = ?, deal_type = ?,
      property_type = ?, complex_name = ?, budget = ?, desired_size = ?,
      room_count = ?, move_date = ?, must_have = ?, memo = ?, status = ?,
      follow_up_at = ?, follow_up_note = ?, privacy_consent = ?, updated_at = ?
    WHERE id = ?
  `);
  const deleteById = database.prepare("DELETE FROM consultations WHERE id = ?");

  function normalizeIncoming(item, id = "") {
    const now = Date.now();

    return {
      id: id || asText(item.id).trim() || randomUUID(),
      phone: asText(item.phone).trim(),
      consultationDate: asText(item.consultationDate).trim(),
      source: asText(item.source).trim(),
      dealType: asText(item.dealType).trim() || "매매",
      propertyType: asText(item.propertyType).trim() || "아파트",
      complexName: asText(item.complexName || item.area).trim(),
      budget: asText(item.budget).trim(),
      desiredSize: asText(item.desiredSize).trim(),
      roomCount: asText(item.roomCount).trim(),
      moveDate: asText(item.moveDate).trim(),
      mustHave: asText(item.mustHave).trim(),
      memo: asText(item.memo).trim(),
      status: asText(item.status).trim() || "신규 상담",
      followUpAt: asText(item.followUpAt).trim(),
      followUpNote: asText(item.followUpNote).trim(),
      privacyConsent: Boolean(item.privacyConsent),
      createdAt: asTimestamp(item.createdAt, now),
      updatedAt: now,
    };
  }

  function mapRow(row) {
    return {
      id: row.id,
      phone: row.phone,
      consultationDate: row.consultation_date,
      source: row.source,
      dealType: row.deal_type,
      propertyType: row.property_type,
      complexName: row.complex_name,
      budget: row.budget,
      desiredSize: row.desired_size,
      roomCount: row.room_count,
      moveDate: row.move_date,
      mustHave: row.must_have,
      memo: row.memo,
      status: row.status,
      followUpAt: row.follow_up_at,
      followUpNote: row.follow_up_note,
      privacyConsent: Boolean(row.privacy_consent),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function getInsertArguments(item) {
    return [
      item.id, item.phone, item.consultationDate, item.source, item.dealType,
      item.propertyType, item.complexName, item.budget, item.desiredSize,
      item.roomCount, item.moveDate, item.mustHave, item.memo, item.status,
      item.followUpAt, item.followUpNote, item.privacyConsent ? 1 : 0,
      item.createdAt, item.updatedAt,
    ];
  }

  function getUpdateArguments(item) {
    return [
      item.phone, item.consultationDate, item.source, item.dealType,
      item.propertyType, item.complexName, item.budget, item.desiredSize,
      item.roomCount, item.moveDate, item.mustHave, item.memo, item.status,
      item.followUpAt, item.followUpNote, item.privacyConsent ? 1 : 0,
      item.updatedAt, item.id,
    ];
  }

  function createWithUniqueId(item) {
    let nextItem = normalizeIncoming(item);

    while (selectById.get(nextItem.id)) {
      nextItem = { ...nextItem, id: randomUUID() };
    }

    insert.run(...getInsertArguments(nextItem));
    return mapRow(selectById.get(nextItem.id));
  }

  return {
    list() {
      return selectAll.all().map(mapRow);
    },

    create(item) {
      return createWithUniqueId(item);
    },

    importMany(items) {
      return runTransaction(database, () => items.map(createWithUniqueId));
    },

    update(id, changes) {
      const current = selectById.get(id);
      if (!current) return null;

      const item = normalizeIncoming({ ...mapRow(current), ...changes }, id);
      update.run(...getUpdateArguments(item));
      return mapRow(selectById.get(id));
    },

    delete(id) {
      return deleteById.run(id).changes > 0;
    },
  };
}

module.exports = { createConsultationRepository };
