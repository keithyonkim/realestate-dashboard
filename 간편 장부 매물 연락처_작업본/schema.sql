PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  property_type TEXT NOT NULL DEFAULT '아파트',
  deal_type TEXT NOT NULL DEFAULT '매매',
  complex_name TEXT NOT NULL DEFAULT '',
  size_pyeong TEXT NOT NULL DEFAULT '',
  exclusive_pyeong TEXT NOT NULL DEFAULT '',
  building TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  registration_date TEXT NOT NULL DEFAULT '',
  move_date TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT '',
  occupancy TEXT NOT NULL DEFAULT '',
  registration_available TEXT NOT NULL DEFAULT '가능',
  vat_status TEXT NOT NULL DEFAULT '부가세없음',
  business_type TEXT NOT NULL DEFAULT '없음',
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  property_office TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS listings_registration_date_index
  ON listings (registration_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS consultations (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL DEFAULT '',
  consultation_date TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  deal_type TEXT NOT NULL DEFAULT '매매',
  property_type TEXT NOT NULL DEFAULT '아파트',
  complex_name TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  desired_size TEXT NOT NULL DEFAULT '',
  room_count TEXT NOT NULL DEFAULT '',
  move_date TEXT NOT NULL DEFAULT '',
  must_have TEXT NOT NULL DEFAULT '',
  memo TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '신규 상담',
  follow_up_at TEXT NOT NULL DEFAULT '',
  follow_up_note TEXT NOT NULL DEFAULT '',
  privacy_consent INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS consultations_date_index
  ON consultations (consultation_date DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS consultations_follow_up_index
  ON consultations (follow_up_at, status);
