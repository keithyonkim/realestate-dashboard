const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const APP_ROOT = __dirname;
const TARGET_PATH = path.join(APP_ROOT, "data", "real-estate-office.sqlite");
const listingSourcePath = process.argv[2];
const consultationSourcePath = process.argv[3];

if (!listingSourcePath || !consultationSourcePath) {
  throw new Error("Usage: node migrate-existing-data.js <listing-db> <consultation-db>");
}

for (const sourcePath of [listingSourcePath, consultationSourcePath]) {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Database file not found: ${sourcePath}`);
  }
}

fs.mkdirSync(path.dirname(TARGET_PATH), { recursive: true });

const database = new DatabaseSync(TARGET_PATH);
database.exec(fs.readFileSync(path.join(APP_ROOT, "schema.sql"), "utf8"));
database.prepare("ATTACH DATABASE ? AS listing_source").run(path.resolve(listingSourcePath));
database.prepare("ATTACH DATABASE ? AS consultation_source").run(path.resolve(consultationSourcePath));
database.exec("BEGIN IMMEDIATE");

try {
  database.exec(`
    INSERT OR IGNORE INTO listings
    SELECT * FROM listing_source.listings;

    INSERT OR IGNORE INTO settings
    SELECT * FROM listing_source.settings;
  `);

  database.exec(`
    INSERT OR IGNORE INTO consultations (
      id, phone, consultation_date, source, deal_type, property_type,
      complex_name, budget, desired_size, room_count, move_date, must_have,
      memo, status, follow_up_at, follow_up_note, privacy_consent,
      created_at, updated_at
    )
    SELECT
      id, phone, consultation_date, source, deal_type, property_type,
      complex_name, budget, desired_size, room_count, move_date, must_have,
      memo, status, follow_up_at, follow_up_note, privacy_consent,
      created_at, updated_at
    FROM consultation_source.consultations;
  `);
  database.exec("COMMIT");
} catch (error) {
  database.exec("ROLLBACK");
  throw error;
}

database.exec("DETACH DATABASE listing_source");
database.exec("DETACH DATABASE consultation_source");
const listingCount = database.prepare("SELECT COUNT(*) AS count FROM listings").get().count;
const consultationCount = database.prepare("SELECT COUNT(*) AS count FROM consultations").get().count;
database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
database.close();

console.log(`Integrated database ready: ${TARGET_PATH}`);
console.log(`Listings: ${listingCount}`);
console.log(`Consultations: ${consultationCount}`);
