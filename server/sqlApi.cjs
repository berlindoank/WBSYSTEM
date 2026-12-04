const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

function createEmptyFruitGrading(defaultPercent = 0) {
  return {
    airHujanPercent: defaultPercent,
    sampahTangkaiPercent: 0,
    pasirLumpurPercent: 0,
    buahMentahJanjang: 0,
    buahMentahPercent: 0,
    buahMengkalJanjang: 0,
    buahMengkalPercent: 0,
    buahBusukJanjang: 0,
    buahBusukPercent: 0,
    tangkaiPanjangJanjang: 0,
    tangkaiPanjangPercent: 0,
    potonganLainPercent: 0,
    potonganTetapKg: 0,
    totalJanjang: 0,
    bjrKg: 0,
    keteranganSortasi: '',
  };
}

function calculateTicketWeights({ firstWeightKg, secondWeightKg, grading, unitPriceRp }) {
  const w1 = Math.max(0, Number(firstWeightKg) || 0);
  const w2 =
    secondWeightKg !== null && secondWeightKg !== undefined
      ? Math.max(0, Number(secondWeightKg) || 0)
      : null;

  const brutoKg = w2 !== null ? Math.max(w1, w2) : w1;
  const taraKg = w2 !== null ? Math.min(w1, w2) : 0;
  const nettoAwalKg = w2 !== null ? Math.max(0, brutoKg - taraKg) : 0;

  const g = grading || createEmptyFruitGrading(0);
  const totalDeductionPercent = Number(
    (
      (Number(g.airHujanPercent) || 0) +
      (Number(g.sampahTangkaiPercent) || 0) +
      (Number(g.pasirLumpurPercent) || 0) +
      (Number(g.buahMentahPercent) || 0) +
      (Number(g.buahMengkalPercent) || 0) +
      (Number(g.buahBusukPercent) || 0) +
      (Number(g.tangkaiPanjangPercent) || 0) +
      (Number(g.potonganLainPercent) || 0)
    ).toFixed(2)
  );

  const percentDeductionKg = Math.round((nettoAwalKg * totalDeductionPercent) / 100);
  const fixedKg = Math.max(0, Math.round(Number(g.potonganTetapKg) || 0));
  const totalDeductionKg = w2 !== null ? Math.min(nettoAwalKg, percentDeductionKg + fixedKg) : 0;
  const nettoBersihKg = w2 !== null ? Math.max(0, nettoAwalKg - totalDeductionKg) : 0;

  const totalJanjang = Math.max(0, Number(g.totalJanjang) || 0);
  const bjrKg =
    w2 !== null && totalJanjang > 0 ? Number((nettoAwalKg / totalJanjang).toFixed(2)) : 0;

  const price = Math.max(0, Number(unitPriceRp) || 0);
  const totalValueRp = Math.round(nettoBersihKg * price);

  return {
    brutoKg,
    taraKg,
    nettoAwalKg,
    totalDeductionPercent,
    totalDeductionKg,
    nettoBersihKg,
    bjrKg,
    totalValueRp,
  };
}

const VALID_RUBBER_FORMS = [
  'Slab Kebun',
  'Lump Mangkok',
  'Cup Lump',
  'Sheet / Angin (USS/RSS)',
  'Lateks Cair',
  'Crumb Rubber (SIR 10/20)',
];

function createEmptyRubberGrading(defaultDrc = 60) {
  const safeDrc = Math.min(100, Math.max(0, Number(defaultDrc) || 60));
  return {
    rubberForm: 'Slab Kebun',
    calcMode: 'DRY_BASIS',
    sampleWetGram: 1000,
    sampleDryGram: Math.round((1000 * safeDrc) / 100),
    drcPercent: safeDrc,
    targetDrcPercent: 60,
    waterDeductionPercent: 0,
    contaminantWoodPercent: 0,
    contaminantSoilPercent: 0,
    penaltyKg: 0,
    wetNetKg: 0,
    dryWeightKg: 0,
    qcStatus: 'Lulus',
    qcInspector: 'Analis Lab QC',
    gradingBay: 'Bak Sortasi 01 - Slab',
    drcNotes: '',
  };
}

function normalizeRubberGrading(raw, defaultDrc = 60) {
  const base = createEmptyRubberGrading(defaultDrc);
  const src = raw && typeof raw === 'object' ? raw : {};
  const rubberForm = VALID_RUBBER_FORMS.includes(src.rubberForm)
    ? src.rubberForm
    : String(src.rubberForm || base.rubberForm).trim() || base.rubberForm;
  const calcMode = src.calcMode === 'WET_BASIS' ? 'WET_BASIS' : 'DRY_BASIS';
  const qcStatus =
    src.qcStatus === 'Ditolak' || src.qcStatus === 'Bersyarat' ? src.qcStatus : 'Lulus';

  return {
    rubberForm,
    calcMode,
    sampleWetGram: Math.max(0, Number(src.sampleWetGram) || 0),
    sampleDryGram: Math.max(0, Number(src.sampleDryGram) || 0),
    drcPercent: Math.min(100, Math.max(0, Number(src.drcPercent ?? base.drcPercent) || 0)),
    targetDrcPercent: Math.min(100, Math.max(0, Number(src.targetDrcPercent ?? base.targetDrcPercent) || 0)),
    waterDeductionPercent: Math.min(100, Math.max(0, Number(src.waterDeductionPercent) || 0)),
    contaminantWoodPercent: Math.min(100, Math.max(0, Number(src.contaminantWoodPercent) || 0)),
    contaminantSoilPercent: Math.min(100, Math.max(0, Number(src.contaminantSoilPercent) || 0)),
    penaltyKg: Math.max(0, Number(src.penaltyKg) || 0),
    wetNetKg: Math.max(0, Number(src.wetNetKg) || 0),
    dryWeightKg: Math.max(0, Number(src.dryWeightKg) || 0),
    qcStatus,
    qcInspector: String(src.qcInspector ?? base.qcInspector).trim().slice(0, 120),
    gradingBay: String(src.gradingBay ?? base.gradingBay).trim().slice(0, 120),
    drcNotes: String(src.drcNotes ?? '').trim().slice(0, 500),
  };
}

function calculateRubberWeights({ firstWeightKg, secondWeightKg, rubber, unitPriceRp }) {
  const w1 = Math.max(0, Number(firstWeightKg) || 0);
  const w2 =
    secondWeightKg !== null && secondWeightKg !== undefined
      ? Math.max(0, Number(secondWeightKg) || 0)
      : null;

  const brutoKg = w2 !== null ? Math.max(w1, w2) : w1;
  const taraKg = w2 !== null ? Math.min(w1, w2) : 0;
  const nettoAwalKg = w2 !== null ? Math.max(0, brutoKg - taraKg) : 0;

  const r = normalizeRubberGrading(rubber);
  const totalDeductionPercent = Number(
    (
      r.waterDeductionPercent +
      r.contaminantWoodPercent +
      r.contaminantSoilPercent
    ).toFixed(2)
  );

  const percentDeductionKg = Math.round((nettoAwalKg * totalDeductionPercent) / 100);
  const penaltyKg = Math.max(0, Math.round(r.penaltyKg));
  const totalDeductionKg = w2 !== null ? Math.min(nettoAwalKg, percentDeductionKg + penaltyKg) : 0;
  const wetNetKg = w2 !== null ? Math.max(0, nettoAwalKg - totalDeductionKg) : 0;

  const drcPercent = Math.min(100, Math.max(0, Number(r.drcPercent) || 0));
  const dryWeightKg = w2 !== null ? Math.round((wetNetKg * drcPercent) / 100) : 0;

  const price = Math.max(0, Number(unitPriceRp) || 0);
  const payableWeightKg = r.calcMode === 'DRY_BASIS' ? dryWeightKg : wetNetKg;
  const totalValueRp = Math.round(payableWeightKg * price);

  return {
    brutoKg,
    taraKg,
    nettoAwalKg,
    totalDeductionPercent,
    totalDeductionKg,
    wetNetKg,
    nettoBersihKg: wetNetKg,
    dryWeightKg,
    drcPercent,
    bjrKg: 0,
    totalValueRp,
  };
}

function initSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS commodities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_label TEXT NOT NULL DEFAULT 'Kg',
      supports_fruit_grading INTEGER NOT NULL DEFAULT 0,
      supports_cpo_contract INTEGER NOT NULL DEFAULT 0,
      default_price_rp REAL NOT NULL DEFAULT 0,
      default_deduction_percent REAL NOT NULL DEFAULT 0,
      default_grade_options_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cpo_contracts (
      id TEXT PRIMARY KEY,
      contract_number TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      transporter_name TEXT NOT NULL,
      commodity_name TEXT NOT NULL DEFAULT 'CPO (Crude Palm Oil)',
      quota_kg REAL NOT NULL,
      price_per_kg REAL NOT NULL DEFAULT 0,
      transport_rate_per_kg REAL NOT NULL DEFAULT 0,
      tolerance_percent REAL NOT NULL DEFAULT 0.2,
      valid_from TEXT NOT NULL,
      valid_until TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Aktif',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cpo_delivery_orders (
      id TEXT PRIMARY KEY,
      do_number TEXT NOT NULL,
      contract_id TEXT NOT NULL REFERENCES cpo_contracts(id) ON DELETE RESTRICT,
      contract_number TEXT NOT NULL,
      transporter_name TEXT NOT NULL,
      destination_name TEXT NOT NULL,
      allocated_kg REAL NOT NULL,
      ffa_target_max REAL NOT NULL DEFAULT 3.5,
      moisture_target_max REAL NOT NULL DEFAULT 0.25,
      impurities_target_max REAL NOT NULL DEFAULT 0.05,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Berjalan',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weigh_tickets (
      id TEXT PRIMARY KEY,
      ticket_number TEXT NOT NULL UNIQUE,
      transaction_type TEXT NOT NULL,
      status TEXT NOT NULL,
      commodity_id TEXT NOT NULL REFERENCES commodities(id) ON DELETE RESTRICT,
      commodity_name TEXT NOT NULL,
      commodity_category TEXT NOT NULL,
      grade_or_variety TEXT NOT NULL DEFAULT '',
      plate_number TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT '',
      origin TEXT NOT NULL,
      destination_or_partner TEXT NOT NULL DEFAULT '',
      driver_name TEXT NOT NULL,
      driver_phone TEXT NOT NULL DEFAULT '',
      driver_license TEXT NOT NULL DEFAULT '',
      transporter_company TEXT NOT NULL DEFAULT '',
      surat_jalan_number TEXT NOT NULL DEFAULT '',
      weigh_in_at TEXT NOT NULL,
      weigh_out_at TEXT,
      first_weight_kg REAL NOT NULL DEFAULT 0,
      second_weight_kg REAL,
      bruto_kg REAL NOT NULL DEFAULT 0,
      tara_kg REAL NOT NULL DEFAULT 0,
      netto_awal_kg REAL NOT NULL DEFAULT 0,
      total_deduction_percent REAL NOT NULL DEFAULT 0,
      total_deduction_kg REAL NOT NULL DEFAULT 0,
      netto_bersih_kg REAL NOT NULL DEFAULT 0,
      unit_price_rp REAL NOT NULL DEFAULT 0,
      total_value_rp REAL NOT NULL DEFAULT 0,
      contract_id TEXT REFERENCES cpo_contracts(id) ON DELETE SET NULL,
      contract_number TEXT NOT NULL DEFAULT '',
      do_id TEXT REFERENCES cpo_delivery_orders(id) ON DELETE SET NULL,
      do_number TEXT NOT NULL DEFAULT '',
      seal_top_number TEXT NOT NULL DEFAULT '',
      seal_bottom_number TEXT NOT NULL DEFAULT '',
      loading_temp_c REAL,
      ffa_percent REAL,
      moisture_percent REAL,
      impurities_percent REAL,
      destination_weight_kg REAL,
      company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL DEFAULT '',
      company_address TEXT NOT NULL DEFAULT '',
      company_phone TEXT NOT NULL DEFAULT '',
      operator_name TEXT NOT NULL DEFAULT 'Operator Timbang',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fruit_gradings (
      ticket_id TEXT PRIMARY KEY REFERENCES weigh_tickets(id) ON DELETE CASCADE,
      air_hujan_percent REAL NOT NULL DEFAULT 0,
      sampah_tangkai_percent REAL NOT NULL DEFAULT 0,
      pasir_lumpur_percent REAL NOT NULL DEFAULT 0,
      buah_mentah_janjang INTEGER NOT NULL DEFAULT 0,
      buah_mentah_percent REAL NOT NULL DEFAULT 0,
      buah_mengkal_janjang INTEGER NOT NULL DEFAULT 0,
      buah_mengkal_percent REAL NOT NULL DEFAULT 0,
      buah_busuk_janjang INTEGER NOT NULL DEFAULT 0,
      buah_busuk_percent REAL NOT NULL DEFAULT 0,
      tangkai_panjang_janjang INTEGER NOT NULL DEFAULT 0,
      tangkai_panjang_percent REAL NOT NULL DEFAULT 0,
      potongan_lain_percent REAL NOT NULL DEFAULT 0,
      potongan_tetap_kg REAL NOT NULL DEFAULT 0,
      total_janjang INTEGER NOT NULL DEFAULT 0,
      bjr_kg REAL NOT NULL DEFAULT 0,
      keterangan_sortasi TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS rubber_gradings (
      ticket_id TEXT PRIMARY KEY REFERENCES weigh_tickets(id) ON DELETE CASCADE,
      rubber_form TEXT NOT NULL DEFAULT 'Slab Kebun',
      calc_mode TEXT NOT NULL DEFAULT 'DRY_BASIS',
      sample_wet_gram REAL NOT NULL DEFAULT 1000,
      sample_dry_gram REAL NOT NULL DEFAULT 600,
      drc_percent REAL NOT NULL DEFAULT 60,
      target_drc_percent REAL NOT NULL DEFAULT 60,
      water_deduction_percent REAL NOT NULL DEFAULT 0,
      contaminant_wood_percent REAL NOT NULL DEFAULT 0,
      contaminant_soil_percent REAL NOT NULL DEFAULT 0,
      penalty_kg REAL NOT NULL DEFAULT 0,
      wet_net_kg REAL NOT NULL DEFAULT 0,
      dry_weight_kg REAL NOT NULL DEFAULT 0,
      qc_status TEXT NOT NULL DEFAULT 'Lulus',
      qc_inspector TEXT NOT NULL DEFAULT 'Analis Lab QC',
      grading_bay TEXT NOT NULL DEFAULT 'Bak Sortasi 01 - Slab',
      drc_notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      id TEXT PRIMARY KEY,
      business_preset TEXT NOT NULL DEFAULT 'multi',
      default_commodity_id TEXT NOT NULL DEFAULT 'com-sawit-tbs',
      default_weigh_mode TEXT NOT NULL DEFAULT 'timbang1',
      auto_open_receipt INTEGER NOT NULL DEFAULT 1,
      enable_cpo_module INTEGER NOT NULL DEFAULT 1,
      enable_rubber_module INTEGER NOT NULL DEFAULT 1,
      default_operator_name TEXT NOT NULL DEFAULT 'Rudi Hartono',
      scale_mode TEXT NOT NULL DEFAULT 'default',
      rs232_port_label TEXT NOT NULL DEFAULT 'COM1',
      rs232_baud_rate INTEGER NOT NULL DEFAULT 9600,
      rs232_data_bits INTEGER NOT NULL DEFAULT 8,
      rs232_stop_bits INTEGER NOT NULL DEFAULT 1,
      rs232_parity TEXT NOT NULL DEFAULT 'none',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('superuser', 'supervisor', 'operator')),
      password_hash TEXT NOT NULL,
      permissions_json TEXT NOT NULL DEFAULT '{}',
      active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tickets_weigh_in ON weigh_tickets(weigh_in_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tickets_status ON weigh_tickets(status);
    CREATE INDEX IF NOT EXISTS idx_tickets_do ON weigh_tickets(do_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
  `);

  // Safe migration for existing weigh_tickets tables without company or audit columns
  const cols = db.prepare('PRAGMA table_info(weigh_tickets)').all().map((c) => c.name);
  if (!cols.includes('company_id')) {
    db.exec('ALTER TABLE weigh_tickets ADD COLUMN company_id TEXT REFERENCES companies(id) ON DELETE SET NULL');
  }
  if (!cols.includes('company_name')) {
    db.exec("ALTER TABLE weigh_tickets ADD COLUMN company_name TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('company_address')) {
    db.exec("ALTER TABLE weigh_tickets ADD COLUMN company_address TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('company_phone')) {
    db.exec("ALTER TABLE weigh_tickets ADD COLUMN company_phone TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('last_edited_by')) {
    db.exec("ALTER TABLE weigh_tickets ADD COLUMN last_edited_by TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('edit_reason')) {
    db.exec("ALTER TABLE weigh_tickets ADD COLUMN edit_reason TEXT NOT NULL DEFAULT ''");
  }

  const settingCols = db.prepare('PRAGMA table_info(app_settings)').all().map((c) => c.name);
  if (!settingCols.includes('scale_mode')) {
    db.exec("ALTER TABLE app_settings ADD COLUMN scale_mode TEXT NOT NULL DEFAULT 'default'");
  }
  if (!settingCols.includes('rs232_port_label')) {
    db.exec("ALTER TABLE app_settings ADD COLUMN rs232_port_label TEXT NOT NULL DEFAULT 'COM1'");
  }
  if (!settingCols.includes('rs232_baud_rate')) {
    db.exec('ALTER TABLE app_settings ADD COLUMN rs232_baud_rate INTEGER NOT NULL DEFAULT 9600');
  }
  if (!settingCols.includes('rs232_data_bits')) {
    db.exec('ALTER TABLE app_settings ADD COLUMN rs232_data_bits INTEGER NOT NULL DEFAULT 8');
  }
  if (!settingCols.includes('rs232_stop_bits')) {
    db.exec('ALTER TABLE app_settings ADD COLUMN rs232_stop_bits INTEGER NOT NULL DEFAULT 1');
  }
  if (!settingCols.includes('rs232_parity')) {
    db.exec("ALTER TABLE app_settings ADD COLUMN rs232_parity TEXT NOT NULL DEFAULT 'none'");
  }
}

function seedRubberIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM rubber_gradings').get();
  if (row && row.cnt > 0) return;

  const insertRubber = db.prepare(`
    INSERT OR IGNORE INTO rubber_gradings (
      ticket_id, rubber_form, calc_mode, sample_wet_gram, sample_dry_gram, drc_percent, target_drc_percent,
      water_deduction_percent, contaminant_wood_percent, contaminant_soil_percent, penalty_kg,
      wet_net_kg, dry_weight_kg, qc_status, qc_inspector, grading_bay, drc_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tkt004 = db.prepare("SELECT * FROM weigh_tickets WHERE id = 'tkt-004'").get();
  if (tkt004) {
    const dryKg = Math.round((Number(tkt004.netto_bersih_kg) || 7141) * 0.65);
    insertRubber.run(
      'tkt-004',
      'Slab Kebun',
      'DRY_BASIS',
      1000,
      650,
      65.0,
      60.0,
      2.5,
      1.0,
      0,
      0,
      Number(tkt004.netto_bersih_kg) || 7141,
      dryKg,
      'Lulus',
      'Agus Salim (Lab QC)',
      'Bak Sortasi 01 - Slab',
      'Sampel creper & oven KKK 65.0%, potongan air 2.5% + tatal kulit 1.0%.'
    );
  }

  const hasQueueRubber = db.prepare("SELECT 1 FROM weigh_tickets WHERE id = 'tkt-q3-karet'").get();
  const hasComKaret = db.prepare("SELECT 1 FROM commodities WHERE id = 'com-karet'").get();
  if (!hasQueueRubber && hasComKaret) {
    const nowIso = new Date(Date.now() - 25 * 60 * 1000).toISOString();
    const company = resolveCompanyForTicket(db, null);
    db.prepare(
      `INSERT INTO weigh_tickets (
        id, ticket_number, transaction_type, status, commodity_id, commodity_name, commodity_category,
        grade_or_variety, plate_number, vehicle_type, origin, destination_or_partner,
        driver_name, driver_phone, driver_license, transporter_company, surat_jalan_number,
        weigh_in_at, weigh_out_at, first_weight_kg, second_weight_kg, bruto_kg, tara_kg,
        netto_awal_kg, total_deduction_percent, total_deduction_kg, netto_bersih_kg,
        unit_price_rp, total_value_rp, company_id, company_name, company_address, company_phone,
        operator_name, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'tkt-q3-karet',
      'WB-20261202-011',
      'Penerimaan',
      'Timbang 1',
      'com-karet',
      'Karet (Bokar / Lateks)',
      'Karet',
      'Slab Basah',
      'BG 8710 KL',
      'Truk Cold Diesel',
      'Lapak Bokar Lubuk Linggau',
      'Bak Sortasi 02 - Slab Basah',
      'Darmawan Putra',
      '0813-6742-1190',
      'SIM B1 9108-7712-0041',
      'Koperasi Tani Karet Jaya',
      'SPK-KRT-1202-11',
      nowIso,
      null,
      12860,
      null,
      12860,
      0,
      0,
      3.0,
      0,
      0,
      17800,
      0,
      company.id,
      company.name,
      company.address,
      company.phone,
      'Rudi Hartono',
      'Menunggu bongkar di Bak 02 & pengambilan sampel Lab KKK.',
      nowIso,
      nowIso
    );

    insertRubber.run(
      'tkt-q3-karet',
      'Slab Kebun',
      'DRY_BASIS',
      1000,
      580,
      58.0,
      60.0,
      2.0,
      1.0,
      0,
      0,
      0,
      0,
      'Bersyarat',
      'Agus Salim (Lab QC)',
      'Bak Sortasi 02 - Slab Basah',
      'Estimasi awal KKK 58%, menunggu verifikasi giling sampel & timbang tara.'
    );
  }
}

function seedCompaniesIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get();
  if (row && row.cnt > 0) return;

  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO companies (id, name, unit_name, address, phone, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'comp-001',
    'PT TimbangNusa Agro Mandiri',
    'PKS & Jembatan Timbang Unit 01',
    'Jl. Lintas Sumatera Km. 42, Kec. Rokan IV Koto, Kab. Rokan Hulu, Riau',
    '(0762) 411-889',
    1,
    nowIso,
    nowIso
  );
}

function seedAppSettingsIfEmpty(db) {
  const row = db.prepare("SELECT 1 FROM app_settings WHERE id = 'default'").get();
  if (row) return;
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_settings (
      id, business_preset, default_commodity_id, default_weigh_mode,
      auto_open_receipt, enable_cpo_module, enable_rubber_module, default_operator_name,
      scale_mode, rs232_port_label, rs232_baud_rate, rs232_data_bits, rs232_stop_bits, rs232_parity, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('default', 'multi', 'com-sawit-tbs', 'timbang1', 1, 1, 1, 'Rudi Hartono', 'default', 'COM1', 9600, 8, 1, 'none', nowIso);
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM commodities').get();
  if (row && row.cnt > 0) return;

  const now = new Date();
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400 * 1000).toISOString();
  const todayDate = now.toISOString().slice(0, 10);
  const nextMonthDate = new Date(now.getTime() + 30 * 86400 * 1000).toISOString().slice(0, 10);

  const commodities = [
    {
      id: 'com-sawit-tbs',
      name: 'Kelapa Sawit (TBS)',
      category: 'Sawit',
      unitLabel: 'Kg',
      supportsFruitGrading: 1,
      supportsCpoContract: 0,
      defaultPriceRp: 2950,
      defaultDeductionPercent: 2.5,
      defaultGradeOptions: ['Tenera Super', 'Dura / Campuran', 'Buah Luar (Plasma)', 'Buah Inti Kebun'],
      active: 1,
    },
    {
      id: 'com-cpo',
      name: 'CPO (Crude Palm Oil)',
      category: 'CPO & Turunan',
      unitLabel: 'Kg',
      supportsFruitGrading: 0,
      supportsCpoContract: 1,
      defaultPriceRp: 13400,
      defaultDeductionPercent: 0,
      defaultGradeOptions: ['CPO Standar (FFA <= 3.5%)', 'CPO Ekspor (FFA <= 2.5%)', 'CPO High FFA'],
      active: 1,
    },
    {
      id: 'com-kernel',
      name: 'Inti Sawit (Kernel / PK)',
      category: 'CPO & Turunan',
      unitLabel: 'Kg',
      supportsFruitGrading: 0,
      supportsCpoContract: 1,
      defaultPriceRp: 8600,
      defaultDeductionPercent: 0.5,
      defaultGradeOptions: ['Kernel Kering', 'Kernel Curah'],
      active: 1,
    },
    {
      id: 'com-karet',
      name: 'Karet (Bokar / Lateks)',
      category: 'Karet',
      unitLabel: 'Kg',
      supportsFruitGrading: 1,
      supportsCpoContract: 0,
      defaultPriceRp: 11200,
      defaultDeductionPercent: 3.0,
      defaultGradeOptions: ['Bokar Bersih (KKK 65%)', 'Slab Basah', 'Lump Mangkok', 'Lateks Kebun'],
      active: 1,
    },
    {
      id: 'com-tambang',
      name: 'Tambang (Batubara / Mineral)',
      category: 'Tambang',
      unitLabel: 'Kg',
      supportsFruitGrading: 0,
      supportsCpoContract: 0,
      defaultPriceRp: 950,
      defaultDeductionPercent: 0,
      defaultGradeOptions: ['Batubara GAR 4200', 'Batubara GAR 5000', 'Nikel Ore', 'Bijih Besi'],
      active: 1,
    },
    {
      id: 'com-kayu',
      name: 'Kayu (Log / Woodchip)',
      category: 'Kayu',
      unitLabel: 'Kg',
      supportsFruitGrading: 1,
      supportsCpoContract: 0,
      defaultPriceRp: 1450,
      defaultDeductionPercent: 1.5,
      defaultGradeOptions: ['Akasia Mangium', 'Sengon / Albasia', 'Woodchip', 'Kayu Bulat Campuran'],
      active: 1,
    },
    {
      id: 'com-kertas',
      name: 'Kertas & Pulp',
      category: 'Kertas',
      unitLabel: 'Kg',
      supportsFruitGrading: 1,
      supportsCpoContract: 0,
      defaultPriceRp: 3200,
      defaultDeductionPercent: 1.0,
      defaultGradeOptions: ['OCC / Kardus Bekas', 'Kertas Putih HVS', 'Pulp Kering', 'Kertas Gulungan'],
      active: 1,
    },
    {
      id: 'com-batu',
      name: 'Batu (Split / Andesit)',
      category: 'Batu & Pasir',
      unitLabel: 'Kg',
      supportsFruitGrading: 0,
      supportsCpoContract: 0,
      defaultPriceRp: 185,
      defaultDeductionPercent: 0,
      defaultGradeOptions: ['Batu Split 1-2', 'Batu Split 2-3', 'Batu Kali / Belah', 'Abu Batu'],
      active: 1,
    },
    {
      id: 'com-pasir',
      name: 'Pasir (Cor / Silika)',
      category: 'Batu & Pasir',
      unitLabel: 'Kg',
      supportsFruitGrading: 0,
      supportsCpoContract: 0,
      defaultPriceRp: 145,
      defaultDeductionPercent: 0,
      defaultGradeOptions: ['Pasir Cuci Beton', 'Pasir Silika', 'Pasir Pasang'],
      active: 1,
    },
    {
      id: 'com-lainnya',
      name: 'Lain-lain (Cangkang / Pupuk / dll)',
      category: 'Lainnya',
      unitLabel: 'Kg',
      supportsFruitGrading: 1,
      supportsCpoContract: 0,
      defaultPriceRp: 1100,
      defaultDeductionPercent: 0,
      defaultGradeOptions: ['Cangkang Sawit (PKS)', 'Fiber Sawit', 'Tandan Kosong', 'Pupuk Curah'],
      active: 1,
    },
  ];

  const insertCom = db.prepare(`
    INSERT INTO commodities (
      id, name, category, unit_label, supports_fruit_grading, supports_cpo_contract,
      default_price_rp, default_deduction_percent, default_grade_options_json, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertContract = db.prepare(`
    INSERT INTO cpo_contracts (
      id, contract_number, buyer_name, transporter_name, commodity_name, quota_kg,
      price_per_kg, transport_rate_per_kg, tolerance_percent, valid_from, valid_until,
      status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertDo = db.prepare(`
    INSERT INTO cpo_delivery_orders (
      id, do_number, contract_id, contract_number, transporter_name, destination_name,
      allocated_kg, ffa_target_max, moisture_target_max, impurities_target_max,
      issue_date, due_date, status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTicket = db.prepare(`
    INSERT INTO weigh_tickets (
      id, ticket_number, transaction_type, status, commodity_id, commodity_name, commodity_category,
      grade_or_variety, plate_number, vehicle_type, origin, destination_or_partner,
      driver_name, driver_phone, driver_license, transporter_company, surat_jalan_number,
      weigh_in_at, weigh_out_at, first_weight_kg, second_weight_kg, bruto_kg, tara_kg,
      netto_awal_kg, total_deduction_percent, total_deduction_kg, netto_bersih_kg,
      unit_price_rp, total_value_rp, contract_id, contract_number, do_id, do_number,
      seal_top_number, seal_bottom_number, loading_temp_c, ffa_percent, moisture_percent,
      impurities_percent, destination_weight_kg, operator_name, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertGrading = db.prepare(`
    INSERT INTO fruit_gradings (
      ticket_id, air_hujan_percent, sampah_tangkai_percent, pasir_lumpur_percent,
      buah_mentah_janjang, buah_mentah_percent, buah_mengkal_janjang, buah_mengkal_percent,
      buah_busuk_janjang, buah_busuk_percent, tangkai_panjang_janjang, tangkai_panjang_percent,
      potongan_lain_percent, potongan_tetap_kg, total_janjang, bjr_kg, keterangan_sortasi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const c of commodities) {
      insertCom.run(
        c.id,
        c.name,
        c.category,
        c.unitLabel,
        c.supportsFruitGrading,
        c.supportsCpoContract,
        c.defaultPriceRp,
        c.defaultDeductionPercent,
        JSON.stringify(c.defaultGradeOptions),
        c.active,
        now.toISOString()
      );
    }

    insertContract.run(
      'ktr-001',
      'KTR-CPO/2026/XI/041',
      'PT Wilmar Nabati Indonesia (Dumai)',
      'PT Trans Sawit Mandiri',
      'CPO (Crude Palm Oil)',
      500000,
      13400,
      280,
      0.2,
      daysAgo(15).slice(0, 10),
      nextMonthDate,
      'Aktif',
      'Pengiriman tangki segel ganda, muat PKS Sei Rokan tujuan Pelabuhan Dumai.',
      daysAgo(15)
    );

    insertContract.run(
      'ktr-002',
      'KTR-CPO/2026/XI/042',
      'PT Musim Mas Refinery (Belawan)',
      'CV Riau Tangki Jaya',
      'CPO (Crude Palm Oil)',
      300000,
      13550,
      310,
      0.2,
      daysAgo(8).slice(0, 10),
      nextMonthDate,
      'Aktif',
      'Wajib lampirkan hasil lab FFA <= 3.0% dan Moisture <= 0.25%.',
      daysAgo(8)
    );

    insertDo.run(
      'do-001',
      'DO-CPO/2611/101',
      'ktr-001',
      'KTR-CPO/2026/XI/041',
      'PT Trans Sawit Mandiri',
      'Bulking Terminal Dumai Gate 2',
      150000,
      3.5,
      0.25,
      0.05,
      daysAgo(5).slice(0, 10),
      nextMonthDate,
      'Berjalan',
      'Prioritas shift pagi & sore.',
      daysAgo(5)
    );

    insertDo.run(
      'do-002',
      'DO-CPO/2611/102',
      'ktr-001',
      'KTR-CPO/2026/XI/041',
      'PT Trans Sawit Mandiri',
      'Bulking Terminal Dumai Gate 4',
      100000,
      3.0,
      0.2,
      0.05,
      todayDate,
      nextMonthDate,
      'Berjalan',
      'Batch pengiriman tahap kedua.',
      daysAgo(1)
    );

    insertDo.run(
      'do-003',
      'DO-CPO/2611/201',
      'ktr-002',
      'KTR-CPO/2026/XI/042',
      'CV Riau Tangki Jaya',
      'Refinery KIM II Medan',
      120000,
      3.0,
      0.25,
      0.04,
      daysAgo(3).slice(0, 10),
      nextMonthDate,
      'Berjalan',
      'Pengiriman tangki tronton 25-30 ton.',
      daysAgo(3)
    );

    const sampleTickets = [
      {
        id: 'tkt-q1',
        ticketNumber: 'WB-20261202-009',
        transactionType: 'Penerimaan',
        status: 'Timbang 1',
        commodityId: 'com-sawit-tbs',
        commodityName: 'Kelapa Sawit (TBS)',
        commodityCategory: 'Sawit',
        gradeOrVariety: 'Tenera Super',
        plateNumber: 'BM 8421 QU',
        vehicleType: 'Truk Cold Diesel',
        origin: 'Kebun Sei Rokan · Afdeling III',
        destinationOrPartner: 'PKS Indragiri Hulu (Ramp 1)',
        driverName: 'Hendra Wijaya',
        driverPhone: '0812-7640-2211',
        driverLicense: 'SIM B1 9012-0988-0041',
        transporterCompany: 'Angkutan KUD Makmur',
        suratJalanNumber: 'SPB-SRK-1202-09',
        weighInAt: hoursAgo(0.6),
        weighOutAt: null,
        firstWeightKg: 14680,
        secondWeightKg: null,
        brutoKg: 14680,
        taraKg: 0,
        nettoAwalKg: 0,
        totalDeductionPercent: 2.5,
        totalDeductionKg: 0,
        nettoBersihKg: 0,
        unitPriceRp: 2950,
        totalValueRp: 0,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Rudi Hartono',
        notes: 'Truk masuk ramp 1, kondisi muatan basah gerimis.',
        fg: { ...createEmptyFruitGrading(2.5), keteranganSortasi: 'Menunggu bongkar & sortasi di loading ramp' },
      },
      {
        id: 'tkt-q2',
        ticketNumber: 'WB-20261202-010',
        transactionType: 'Pengiriman',
        status: 'Timbang 1',
        commodityId: 'com-cpo',
        commodityName: 'CPO (Crude Palm Oil)',
        commodityCategory: 'CPO & Turunan',
        gradeOrVariety: 'CPO Standar (FFA <= 3.5%)',
        plateNumber: 'BK 9104 XF',
        vehicleType: 'Tangki Tronton 28T',
        origin: 'Storage Tank 02 · PKS Indragiri',
        destinationOrPartner: 'PT Wilmar Nabati Indonesia (Dumai)',
        driverName: 'Suherman Nasution',
        driverPhone: '0813-6102-8844',
        driverLicense: 'SIM B2 8811-1102-0076',
        transporterCompany: 'PT Trans Sawit Mandiri',
        suratJalanNumber: 'SJ-CPO-1202-04',
        weighInAt: hoursAgo(0.3),
        weighOutAt: null,
        firstWeightKg: 10450,
        secondWeightKg: null,
        brutoKg: 10450,
        taraKg: 0,
        nettoAwalKg: 0,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 0,
        unitPriceRp: 13400,
        totalValueRp: 0,
        contractId: 'ktr-001',
        contractNumber: 'KTR-CPO/2026/XI/041',
        doId: 'do-001',
        doNumber: 'DO-CPO/2611/101',
        sealTopNumber: 'SL-AT-88210',
        sealBottomNumber: 'SL-BW-88211',
        loadingTempC: 48.5,
        ffaPercent: 3.1,
        moisturePercent: 0.18,
        impuritiesPercent: 0.03,
        destinationWeightKg: null,
        operatorName: 'Rudi Hartono',
        notes: 'Timbang Tara kosong selesai, sedang pengisian CPO di bay 2.',
        fg: createEmptyFruitGrading(0),
      },
      {
        id: 'tkt-001',
        ticketNumber: 'WB-20261202-001',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-sawit-tbs',
        commodityName: 'Kelapa Sawit (TBS)',
        commodityCategory: 'Sawit',
        gradeOrVariety: 'Tenera Super',
        plateNumber: 'BM 9214 TP',
        vehicleType: 'Truk Fuso',
        origin: 'Kebun Tesso Nilo · Afdeling II',
        destinationOrPartner: 'PT Sawit Nusantara Mandiri',
        driverName: 'Ahmad Yani Siregar',
        driverPhone: '0821-7098-4412',
        driverLicense: 'SIM B1 8903-2219-0019',
        transporterCompany: 'CV Mitra Tani Transport',
        suratJalanNumber: 'SPB-TN-1202-01',
        weighInAt: hoursAgo(6.5),
        weighOutAt: hoursAgo(6.0),
        firstWeightKg: 18450,
        secondWeightKg: 6250,
        brutoKg: 18450,
        taraKg: 6250,
        nettoAwalKg: 12200,
        totalDeductionPercent: 4.5,
        totalDeductionKg: 549,
        nettoBersihKg: 11651,
        unitPriceRp: 2950,
        totalValueRp: 34370450,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Rudi Hartono',
        notes: 'Potongan sesuai BA Sortasi Ramp #011.',
        fg: {
          ...createEmptyFruitGrading(2.0),
          sampahTangkaiPercent: 0.5,
          buahMentahJanjang: 14,
          buahMentahPercent: 1.0,
          buahMengkalJanjang: 18,
          buahMengkalPercent: 0.5,
          buahBusukJanjang: 4,
          buahBusukPercent: 0.5,
          tangkaiPanjangJanjang: 9,
          totalJanjang: 642,
          bjrKg: 19.0,
          keteranganSortasi: 'Sortasi Mandor Dedi: 14 janjang mentah, buah cukup segar.',
        },
      },
      {
        id: 'tkt-002',
        ticketNumber: 'WB-20261202-002',
        transactionType: 'Pengiriman',
        status: 'Selesai',
        commodityId: 'com-cpo',
        commodityName: 'CPO (Crude Palm Oil)',
        commodityCategory: 'CPO & Turunan',
        gradeOrVariety: 'CPO Standar (FFA <= 3.5%)',
        plateNumber: 'BM 8832 LU',
        vehicleType: 'Tangki Tronton 25T',
        origin: 'Storage Tank 01 · PKS Indragiri',
        destinationOrPartner: 'PT Wilmar Nabati Indonesia (Dumai)',
        driverName: 'Budi Santoso',
        driverPhone: '0812-6501-9910',
        driverLicense: 'SIM B2 8705-3301-0112',
        transporterCompany: 'PT Trans Sawit Mandiri',
        suratJalanNumber: 'SJ-CPO-1202-01',
        weighInAt: hoursAgo(5.8),
        weighOutAt: hoursAgo(5.1),
        firstWeightKg: 9820,
        secondWeightKg: 34920,
        brutoKg: 34920,
        taraKg: 9820,
        nettoAwalKg: 25100,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 25100,
        unitPriceRp: 13400,
        totalValueRp: 336340000,
        contractId: 'ktr-001',
        contractNumber: 'KTR-CPO/2026/XI/041',
        doId: 'do-001',
        doNumber: 'DO-CPO/2611/101',
        sealTopNumber: 'SL-AT-88101',
        sealBottomNumber: 'SL-BW-88102',
        loadingTempC: 49.2,
        ffaPercent: 3.12,
        moisturePercent: 0.19,
        impuritiesPercent: 0.03,
        destinationWeightKg: 25060,
        operatorName: 'Rudi Hartono',
        notes: 'Sudah bongkar di Dumai, susut 40 kg (0.16% - dalam toleransi 0.20%).',
        fg: createEmptyFruitGrading(0),
      },
      {
        id: 'tkt-003',
        ticketNumber: 'WB-20261202-003',
        transactionType: 'Pengiriman',
        status: 'Selesai',
        commodityId: 'com-cpo',
        commodityName: 'CPO (Crude Palm Oil)',
        commodityCategory: 'CPO & Turunan',
        gradeOrVariety: 'CPO Ekspor (FFA <= 2.5%)',
        plateNumber: 'BK 8741 MM',
        vehicleType: 'Tangki Tronton 30T',
        origin: 'Storage Tank 02 · PKS Indragiri',
        destinationOrPartner: 'PT Musim Mas Refinery (Belawan)',
        driverName: 'M. Ridwan Lubis',
        driverPhone: '0852-7731-0023',
        driverLicense: 'SIM B2 8612-0041-0083',
        transporterCompany: 'CV Riau Tangki Jaya',
        suratJalanNumber: 'SJ-CPO-1202-02',
        weighInAt: hoursAgo(5.0),
        weighOutAt: hoursAgo(4.2),
        firstWeightKg: 10200,
        secondWeightKg: 38650,
        brutoKg: 38650,
        taraKg: 10200,
        nettoAwalKg: 28450,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 28450,
        unitPriceRp: 13550,
        totalValueRp: 385497500,
        contractId: 'ktr-002',
        contractNumber: 'KTR-CPO/2026/XI/042',
        doId: 'do-003',
        doNumber: 'DO-CPO/2611/201',
        sealTopNumber: 'SL-AT-88144',
        sealBottomNumber: 'SL-BW-88145',
        loadingTempC: 47.8,
        ffaPercent: 2.42,
        moisturePercent: 0.16,
        impuritiesPercent: 0.02,
        destinationWeightKg: 28370,
        operatorName: 'Siti Aminah',
        notes: 'Susut 80 kg (0.28% - melebihi toleransi 0.20%, klaim selisih 23 kg).',
        fg: createEmptyFruitGrading(0),
      },
      {
        id: 'tkt-004',
        ticketNumber: 'WB-20261202-004',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-karet',
        commodityName: 'Karet (Bokar / Lateks)',
        commodityCategory: 'Karet',
        gradeOrVariety: 'Bokar Bersih (KKK 65%)',
        plateNumber: 'BG 8129 KA',
        vehicleType: 'Truk Engkel',
        origin: 'Kebun Karet Kuansing · Blok C',
        destinationOrPartner: 'Gudang Crumb Rubber',
        driverName: 'Zulkifli Rahman',
        driverPhone: '0813-7890-3321',
        driverLicense: 'SIM B1 9102-4411-0021',
        transporterCompany: 'Koperasi Karet Sejahtera',
        suratJalanNumber: 'SJ-KRT-1202-03',
        weighInAt: hoursAgo(4.1),
        weighOutAt: hoursAgo(3.6),
        firstWeightKg: 11240,
        secondWeightKg: 3840,
        brutoKg: 11240,
        taraKg: 3840,
        nettoAwalKg: 7400,
        totalDeductionPercent: 3.5,
        totalDeductionKg: 259,
        nettoBersihKg: 7141,
        unitPriceRp: 11200,
        totalValueRp: 79979200,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Siti Aminah',
        notes: 'Kualitas bokar bersih, tanpa batu/pasir campuran.',
        fg: { ...createEmptyFruitGrading(2.5), sampahTangkaiPercent: 1.0, keteranganSortasi: 'Potongan kadar air slab 2.5% + tatal/kotoran 1.0%.' },
      },
      {
        id: 'tkt-005',
        ticketNumber: 'WB-20261202-005',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-tambang',
        commodityName: 'Tambang (Batubara / Mineral)',
        commodityCategory: 'Tambang',
        gradeOrVariety: 'Batubara GAR 4200',
        plateNumber: 'BA 9901 QU',
        vehicleType: 'Dump Truck Tronton',
        origin: 'Pit Timur · Tambang Ombilin',
        destinationOrPartner: 'Stockpile Boiler PKS',
        driverName: 'Dedi Kurniawan',
        driverPhone: '0822-8410-5501',
        driverLicense: 'SIM B2 8901-7712-0033',
        transporterCompany: 'PT Bara Logistik Andalas',
        suratJalanNumber: 'SJ-BB-1202-14',
        weighInAt: hoursAgo(3.2),
        weighOutAt: hoursAgo(2.9),
        firstWeightKg: 32400,
        secondWeightKg: 10900,
        brutoKg: 32400,
        taraKg: 10900,
        nettoAwalKg: 21500,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 21500,
        unitPriceRp: 950,
        totalValueRp: 20425000,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Siti Aminah',
        notes: 'Pengiriman bahan bakar boiler mingguan.',
        fg: createEmptyFruitGrading(0),
      },
      {
        id: 'tkt-006',
        ticketNumber: 'WB-20261202-006',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-kayu',
        commodityName: 'Kayu (Log / Woodchip)',
        commodityCategory: 'Kayu',
        gradeOrVariety: 'Akasia Mangium',
        plateNumber: 'BM 9044 AX',
        vehicleType: 'Logging Trailer',
        origin: 'HTI Pelalawan · Sektor IV',
        destinationOrPartner: 'PT Riau Pulp & Timber',
        driverName: 'Taufik Hidayat',
        driverPhone: '0812-7110-4900',
        driverLicense: 'SIM B2 8509-2211-0091',
        transporterCompany: 'PT Rimba Trans Nusantara',
        suratJalanNumber: 'SKSHH-2026-881',
        weighInAt: hoursAgo(2.5),
        weighOutAt: hoursAgo(2.1),
        firstWeightKg: 36800,
        secondWeightKg: 12300,
        brutoKg: 36800,
        taraKg: 12300,
        nettoAwalKg: 24500,
        totalDeductionPercent: 1.5,
        totalDeductionKg: 368,
        nettoBersihKg: 24132,
        unitPriceRp: 1450,
        totalValueRp: 34991400,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Rudi Hartono',
        notes: 'Dokumen SKSHH lengkap.',
        fg: { ...createEmptyFruitGrading(0), sampahTangkaiPercent: 1.5, keteranganSortasi: 'Potongan kulit kayu & ranting 1.5%.' },
      },
      {
        id: 'tkt-007',
        ticketNumber: 'WB-20261201-042',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-kertas',
        commodityName: 'Kertas & Pulp',
        commodityCategory: 'Kertas',
        gradeOrVariety: 'OCC / Kardus Bekas',
        plateNumber: 'B 9382 UXY',
        vehicleType: 'Truk Wingbox',
        origin: 'Gudang Sortir Pekanbaru',
        destinationOrPartner: 'Pabrik Kertas Perawang',
        driverName: 'Eko Prasetyo',
        driverPhone: '0815-3321-7765',
        driverLicense: 'SIM B1 9208-1122-0054',
        transporterCompany: 'PT Prima Kertas Logistik',
        suratJalanNumber: 'SJ-OCC-1201-08',
        weighInAt: daysAgo(1),
        weighOutAt: daysAgo(1),
        firstWeightKg: 19600,
        secondWeightKg: 8100,
        brutoKg: 19600,
        taraKg: 8100,
        nettoAwalKg: 11500,
        totalDeductionPercent: 1.0,
        totalDeductionKg: 115,
        nettoBersihKg: 11385,
        unitPriceRp: 3200,
        totalValueRp: 36432000,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Rudi Hartono',
        notes: 'Total 22 bal OCC padat.',
        fg: { ...createEmptyFruitGrading(1.0), keteranganSortasi: 'Kadar lembab bal kardus 1%.' },
      },
      {
        id: 'tkt-008',
        ticketNumber: 'WB-20261201-043',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-batu',
        commodityName: 'Batu (Split / Andesit)',
        commodityCategory: 'Batu & Pasir',
        gradeOrVariety: 'Batu Split 1-2',
        plateNumber: 'BM 8112 ZC',
        vehicleType: 'Dump Truck 10 Roda',
        origin: 'Quarry Kampar Kiri',
        destinationOrPartner: 'Proyek Pengerasan Jalan Afd. IV',
        driverName: 'Yanto Basri',
        driverPhone: '0812-6881-0092',
        driverLicense: 'SIM B2 8804-9901-0012',
        transporterCompany: 'CV Galian Jaya',
        suratJalanNumber: 'SJ-QT-1201-19',
        weighInAt: daysAgo(1),
        weighOutAt: daysAgo(1),
        firstWeightKg: 28900,
        secondWeightKg: 9400,
        brutoKg: 28900,
        taraKg: 9400,
        nettoAwalKg: 19500,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 19500,
        unitPriceRp: 185,
        totalValueRp: 3607500,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Siti Aminah',
        notes: 'Material batu split bersih untuk cor jembatan.',
        fg: createEmptyFruitGrading(0),
      },
      {
        id: 'tkt-009',
        ticketNumber: 'WB-20261201-044',
        transactionType: 'Penerimaan',
        status: 'Selesai',
        commodityId: 'com-pasir',
        commodityName: 'Pasir (Cor / Silika)',
        commodityCategory: 'Batu & Pasir',
        gradeOrVariety: 'Pasir Cuci Beton',
        plateNumber: 'BM 8502 DF',
        vehicleType: 'Dump Truck Engkel',
        origin: 'Tambang Pasir Sungai Kampar',
        destinationOrPartner: 'Batching Plant Kebun',
        driverName: 'Ridho Alamsyah',
        driverPhone: '0853-6412-9088',
        driverLicense: 'SIM B1 9301-6655-0038',
        transporterCompany: 'CV Galian Jaya',
        suratJalanNumber: 'SJ-PSR-1201-22',
        weighInAt: daysAgo(1),
        weighOutAt: daysAgo(1),
        firstWeightKg: 17850,
        secondWeightKg: 5350,
        brutoKg: 17850,
        taraKg: 5350,
        nettoAwalKg: 12500,
        totalDeductionPercent: 0,
        totalDeductionKg: 0,
        nettoBersihKg: 12500,
        unitPriceRp: 145,
        totalValueRp: 1812500,
        contractId: null,
        contractNumber: '',
        doId: null,
        doNumber: '',
        sealTopNumber: '',
        sealBottomNumber: '',
        loadingTempC: null,
        ffaPercent: null,
        moisturePercent: null,
        impuritiesPercent: null,
        destinationWeightKg: null,
        operatorName: 'Siti Aminah',
        notes: 'Pasir cuci kadar lumpur rendah.',
        fg: createEmptyFruitGrading(0),
      },
    ];

    for (const t of sampleTickets) {
      insertTicket.run(
        t.id,
        t.ticketNumber,
        t.transactionType,
        t.status,
        t.commodityId,
        t.commodityName,
        t.commodityCategory,
        t.gradeOrVariety,
        t.plateNumber,
        t.vehicleType,
        t.origin,
        t.destinationOrPartner,
        t.driverName,
        t.driverPhone,
        t.driverLicense,
        t.transporterCompany,
        t.suratJalanNumber,
        t.weighInAt,
        t.weighOutAt,
        t.firstWeightKg,
        t.secondWeightKg,
        t.brutoKg,
        t.taraKg,
        t.nettoAwalKg,
        t.totalDeductionPercent,
        t.totalDeductionKg,
        t.nettoBersihKg,
        t.unitPriceRp,
        t.totalValueRp,
        t.contractId,
        t.contractNumber,
        t.doId,
        t.doNumber,
        t.sealTopNumber,
        t.sealBottomNumber,
        t.loadingTempC,
        t.ffaPercent,
        t.moisturePercent,
        t.impuritiesPercent,
        t.destinationWeightKg,
        t.operatorName,
        t.notes,
        t.weighInAt,
        t.weighOutAt || t.weighInAt
      );

      insertGrading.run(
        t.id,
        t.fg.airHujanPercent,
        t.fg.sampahTangkaiPercent,
        t.fg.pasirLumpurPercent,
        t.fg.buahMentahJanjang,
        t.fg.buahMentahPercent,
        t.fg.buahMengkalJanjang,
        t.fg.buahMengkalPercent,
        t.fg.buahBusukJanjang,
        t.fg.buahBusukPercent,
        t.fg.tangkaiPanjangJanjang,
        t.fg.tangkaiPanjangPercent,
        t.fg.potonganLainPercent,
        t.fg.potonganTetapKg,
        t.fg.totalJanjang,
        t.fg.bjrKg,
        t.fg.keteranganSortasi
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function mapCommodityRow(r) {
  let grades = [];
  try {
    grades = JSON.parse(r.default_grade_options_json || '[]');
  } catch {
    grades = [];
  }
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    unitLabel: r.unit_label,
    supportsFruitGrading: Boolean(r.supports_fruit_grading),
    supportsCpoContract: Boolean(r.supports_cpo_contract),
    defaultPriceRp: Number(r.default_price_rp) || 0,
    defaultDeductionPercent: Number(r.default_deduction_percent) || 0,
    defaultGradeOptions: grades,
    active: Boolean(r.active),
  };
}

function mapContractRow(r) {
  return {
    id: r.id,
    contractNumber: r.contract_number,
    buyerName: r.buyer_name,
    transporterName: r.transporter_name,
    commodityName: r.commodity_name,
    quotaKg: Number(r.quota_kg) || 0,
    pricePerKg: Number(r.price_per_kg) || 0,
    transportRatePerKg: Number(r.transport_rate_per_kg) || 0,
    tolerancePercent: Number(r.tolerance_percent) || 0,
    validFrom: r.valid_from,
    validUntil: r.valid_until,
    status: r.status,
    notes: r.notes || '',
    createdAt: r.created_at,
  };
}

function mapDoRow(r) {
  return {
    id: r.id,
    doNumber: r.do_number,
    contractId: r.contract_id,
    contractNumber: r.contract_number,
    transporterName: r.transporter_name,
    destinationName: r.destination_name,
    allocatedKg: Number(r.allocated_kg) || 0,
    ffaTargetMax: Number(r.ffa_target_max) || 0,
    moistureTargetMax: Number(r.moisture_target_max) || 0,
    impuritiesTargetMax: Number(r.impurities_target_max) || 0,
    issueDate: r.issue_date,
    dueDate: r.due_date,
    status: r.status,
    notes: r.notes || '',
    createdAt: r.created_at,
  };
}

function mapCompanyRow(r) {
  return {
    id: r.id,
    name: r.name,
    unitName: r.unit_name || '',
    address: r.address || '',
    phone: r.phone || '',
    isDefault: Boolean(r.is_default),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapAppSettingsRow(r) {
  const validScaleModes = ['default', 'simulation', 'numeric'];
  const validParities = ['none', 'even', 'odd'];
  if (!r) {
    return {
      id: 'default',
      businessPreset: 'multi',
      defaultCommodityId: 'com-sawit-tbs',
      defaultWeighMode: 'timbang1',
      autoOpenReceipt: true,
      enableCpoModule: true,
      enableRubberModule: true,
      defaultOperatorName: 'Rudi Hartono',
      scaleMode: 'default',
      rs232PortLabel: 'COM1',
      rs232BaudRate: 9600,
      rs232DataBits: 8,
      rs232StopBits: 1,
      rs232Parity: 'none',
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    id: r.id,
    businessPreset: r.business_preset || 'multi',
    defaultCommodityId: r.default_commodity_id || 'com-sawit-tbs',
    defaultWeighMode: r.default_weigh_mode === 'langsung' ? 'langsung' : 'timbang1',
    autoOpenReceipt: Boolean(r.auto_open_receipt),
    enableCpoModule: Boolean(r.enable_cpo_module),
    enableRubberModule: Boolean(r.enable_rubber_module),
    defaultOperatorName: r.default_operator_name || 'Rudi Hartono',
    scaleMode: validScaleModes.includes(r.scale_mode) ? r.scale_mode : 'default',
    rs232PortLabel: r.rs232_port_label || 'COM1',
    rs232BaudRate: Number(r.rs232_baud_rate) || 9600,
    rs232DataBits: Number(r.rs232_data_bits) === 7 ? 7 : 8,
    rs232StopBits: Number(r.rs232_stop_bits) === 2 ? 2 : 1,
    rs232Parity: validParities.includes(r.rs232_parity) ? r.rs232_parity : 'none',
    updatedAt: r.updated_at,
  };
}

function mapTicketRow(r) {
  return {
    id: r.id,
    ticketNumber: r.ticket_number,
    transactionType: r.transaction_type,
    status: r.status,
    commodityId: r.commodity_id,
    commodityName: r.commodity_name,
    commodityCategory: r.commodity_category,
    gradeOrVariety: r.grade_or_variety || '',
    plateNumber: r.plate_number,
    vehicleType: r.vehicle_type || '',
    origin: r.origin,
    destinationOrPartner: r.destination_or_partner || '',
    driverName: r.driver_name,
    driverPhone: r.driver_phone || '',
    driverLicense: r.driver_license || '',
    transporterCompany: r.transporter_company || '',
    suratJalanNumber: r.surat_jalan_number || '',
    weighInAt: r.weigh_in_at,
    weighOutAt: r.weigh_out_at ?? null,
    firstWeightKg: Number(r.first_weight_kg) || 0,
    secondWeightKg: r.second_weight_kg !== null && r.second_weight_kg !== undefined ? Number(r.second_weight_kg) : null,
    brutoKg: Number(r.bruto_kg) || 0,
    taraKg: Number(r.tara_kg) || 0,
    nettoAwalKg: Number(r.netto_awal_kg) || 0,
    totalDeductionPercent: Number(r.total_deduction_percent) || 0,
    totalDeductionKg: Number(r.total_deduction_kg) || 0,
    nettoBersihKg: Number(r.netto_bersih_kg) || 0,
    fruitGrading: {
      airHujanPercent: Number(r.air_hujan_percent) || 0,
      sampahTangkaiPercent: Number(r.sampah_tangkai_percent) || 0,
      pasirLumpurPercent: Number(r.pasir_lumpur_percent) || 0,
      buahMentahJanjang: Number(r.buah_mentah_janjang) || 0,
      buahMentahPercent: Number(r.buah_mentah_percent) || 0,
      buahMengkalJanjang: Number(r.buah_mengkal_janjang) || 0,
      buahMengkalPercent: Number(r.buah_mengkal_percent) || 0,
      buahBusukJanjang: Number(r.buah_busuk_janjang) || 0,
      buahBusukPercent: Number(r.buah_busuk_percent) || 0,
      tangkaiPanjangJanjang: Number(r.tangkai_panjang_janjang) || 0,
      tangkaiPanjangPercent: Number(r.tangkai_panjang_percent) || 0,
      potonganLainPercent: Number(r.potongan_lain_percent) || 0,
      potonganTetapKg: Number(r.potongan_tetap_kg) || 0,
      totalJanjang: Number(r.total_janjang) || 0,
      bjrKg: Number(r.bjr_kg) || 0,
      keteranganSortasi: r.keterangan_sortasi || '',
    },
    rubberGrading: r.rg_ticket_id
      ? {
          rubberForm: r.rg_rubber_form || 'Slab Kebun',
          calcMode: r.rg_calc_mode === 'WET_BASIS' ? 'WET_BASIS' : 'DRY_BASIS',
          sampleWetGram: Number(r.rg_sample_wet_gram) || 0,
          sampleDryGram: Number(r.rg_sample_dry_gram) || 0,
          drcPercent: Number(r.rg_drc_percent) || 0,
          targetDrcPercent: Number(r.rg_target_drc_percent) || 0,
          waterDeductionPercent: Number(r.rg_water_deduction_percent) || 0,
          contaminantWoodPercent: Number(r.rg_contaminant_wood_percent) || 0,
          contaminantSoilPercent: Number(r.rg_contaminant_soil_percent) || 0,
          penaltyKg: Number(r.rg_penalty_kg) || 0,
          wetNetKg: Number(r.rg_wet_net_kg) || 0,
          dryWeightKg: Number(r.rg_dry_weight_kg) || 0,
          qcStatus:
            r.rg_qc_status === 'Ditolak' || r.rg_qc_status === 'Bersyarat'
              ? r.rg_qc_status
              : 'Lulus',
          qcInspector: r.rg_qc_inspector || '',
          gradingBay: r.rg_grading_bay || '',
          drcNotes: r.rg_drc_notes || '',
        }
      : null,
    unitPriceRp: Number(r.unit_price_rp) || 0,
    totalValueRp: Number(r.total_value_rp) || 0,
    contractId: r.contract_id ?? null,
    contractNumber: r.contract_number || '',
    doId: r.do_id ?? null,
    doNumber: r.do_number || '',
    sealTopNumber: r.seal_top_number || '',
    sealBottomNumber: r.seal_bottom_number || '',
    loadingTempC: r.loading_temp_c !== null && r.loading_temp_c !== undefined ? Number(r.loading_temp_c) : null,
    ffaPercent: r.ffa_percent !== null && r.ffa_percent !== undefined ? Number(r.ffa_percent) : null,
    moisturePercent: r.moisture_percent !== null && r.moisture_percent !== undefined ? Number(r.moisture_percent) : null,
    impuritiesPercent: r.impurities_percent !== null && r.impurities_percent !== undefined ? Number(r.impurities_percent) : null,
    destinationWeightKg:
      r.destination_weight_kg !== null && r.destination_weight_kg !== undefined
        ? Number(r.destination_weight_kg)
        : null,
    companyId: r.company_id ?? null,
    companyName: r.company_name || '',
    companyAddress: r.company_address || '',
    companyPhone: r.company_phone || '',
    operatorName: r.operator_name || '',
    lastEditedBy: r.last_edited_by || '',
    editReason: r.edit_reason || '',
    notes: r.notes || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function resolveCompanyForTicket(db, companyId) {
  let row = null;
  if (companyId) {
    row = db.prepare('SELECT * FROM companies WHERE id = ?').get(String(companyId));
  }
  if (!row) {
    row = db.prepare('SELECT * FROM companies WHERE is_default = 1 LIMIT 1').get();
  }
  if (!row) {
    row = db.prepare('SELECT * FROM companies ORDER BY created_at ASC LIMIT 1').get();
  }
  if (!row) {
    return { id: null, name: '', address: '', phone: '' };
  }
  return {
    id: row.id,
    name: row.name,
    address: row.address || '',
    phone: row.phone || '',
  };
}

function openDatabase(dbFilePath) {
  const resolved = dbFilePath || path.resolve(process.cwd(), 'data', 'timbangnusa.db');
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(resolved);
  initSchema(db);
  seedCompaniesIfEmpty(db);
  seedIfEmpty(db);
  seedRubberIfEmpty(db);
  seedAppSettingsIfEmpty(db);
  return db;
}

const TICKET_SELECT_SQL = `
  SELECT t.*, f.air_hujan_percent, f.sampah_tangkai_percent, f.pasir_lumpur_percent,
         f.buah_mentah_janjang, f.buah_mentah_percent, f.buah_mengkal_janjang, f.buah_mengkal_percent,
         f.buah_busuk_janjang, f.buah_busuk_percent, f.tangkai_panjang_janjang, f.tangkai_panjang_percent,
         f.potongan_lain_percent, f.potongan_tetap_kg, f.total_janjang, f.bjr_kg, f.keterangan_sortasi,
         rg.ticket_id AS rg_ticket_id, rg.rubber_form AS rg_rubber_form, rg.calc_mode AS rg_calc_mode,
         rg.sample_wet_gram AS rg_sample_wet_gram, rg.sample_dry_gram AS rg_sample_dry_gram,
         rg.drc_percent AS rg_drc_percent, rg.target_drc_percent AS rg_target_drc_percent,
         rg.water_deduction_percent AS rg_water_deduction_percent,
         rg.contaminant_wood_percent AS rg_contaminant_wood_percent,
         rg.contaminant_soil_percent AS rg_contaminant_soil_percent,
         rg.penalty_kg AS rg_penalty_kg, rg.wet_net_kg AS rg_wet_net_kg,
         rg.dry_weight_kg AS rg_dry_weight_kg, rg.qc_status AS rg_qc_status,
         rg.qc_inspector AS rg_qc_inspector, rg.grading_bay AS rg_grading_bay, rg.drc_notes AS rg_drc_notes
  FROM weigh_tickets t
  LEFT JOIN fruit_gradings f ON f.ticket_id = t.id
  LEFT JOIN rubber_gradings rg ON rg.ticket_id = t.id
`;

function getTicketById(db, id) {
  const row = db.prepare(`${TICKET_SELECT_SQL} WHERE t.id = ?`).get(id);
  return row ? mapTicketRow(row) : null;
}

const VALID_ROLES = ['superuser', 'supervisor', 'operator'];

function getDefaultPermissionsForRole(role) {
  if (role === 'superuser') {
    return {
      canWeighGeneral: true,
      canWeighRubber: true,
      canProcessQueue: true,
      canViewReports: true,
      canExportReports: true,
      canEditCompletedTickets: true,
      canAccessMaster: true,
      canAccessTools: true,
    };
  }
  if (role === 'supervisor') {
    return {
      canWeighGeneral: true,
      canWeighRubber: true,
      canProcessQueue: true,
      canViewReports: true,
      canExportReports: true,
      canEditCompletedTickets: true,
      canAccessMaster: true,
      canAccessTools: false,
    };
  }
  return {
    canWeighGeneral: true,
    canWeighRubber: true,
    canProcessQueue: true,
    canViewReports: false,
    canExportReports: false,
    canEditCompletedTickets: false,
    canAccessMaster: false,
    canAccessTools: false,
  };
}

function normalizeUserPermissions(role, rawPerms) {
  const defaults = getDefaultPermissionsForRole(role);
  if (role === 'superuser') {
    return defaults;
  }
  const src = rawPerms && typeof rawPerms === 'object' ? rawPerms : {};
  const normalized = {
    canWeighGeneral: src.canWeighGeneral !== undefined ? Boolean(src.canWeighGeneral) : defaults.canWeighGeneral,
    canWeighRubber: src.canWeighRubber !== undefined ? Boolean(src.canWeighRubber) : defaults.canWeighRubber,
    canProcessQueue: src.canProcessQueue !== undefined ? Boolean(src.canProcessQueue) : defaults.canProcessQueue,
    canViewReports: src.canViewReports !== undefined ? Boolean(src.canViewReports) : defaults.canViewReports,
    canExportReports: src.canExportReports !== undefined ? Boolean(src.canExportReports) : defaults.canExportReports,
    canEditCompletedTickets:
      src.canEditCompletedTickets !== undefined ? Boolean(src.canEditCompletedTickets) : defaults.canEditCompletedTickets,
    canAccessMaster: src.canAccessMaster !== undefined ? Boolean(src.canAccessMaster) : defaults.canAccessMaster,
    canAccessTools: src.canAccessTools !== undefined ? Boolean(src.canAccessTools) : defaults.canAccessTools,
  };
  if (role === 'supervisor') {
    normalized.canViewReports = true;
    normalized.canEditCompletedTickets = true;
  }
  return normalized;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hexKey, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeEqualText(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function mapUserRow(r) {
  let parsedPerms = {};
  try {
    parsedPerms = JSON.parse(r.permissions_json || '{}');
  } catch {
    parsedPerms = {};
  }
  const role = VALID_ROLES.includes(r.role) ? r.role : 'operator';
  return {
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    role,
    permissions: normalizeUserPermissions(role, parsedPerms),
    active: Boolean(r.active),
    createdBy: r.created_by || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function createUserSession(db, userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 12 * 3600 * 1000);
  db.prepare('DELETE FROM user_sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare(
    'INSERT INTO user_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return rawToken;
}

function extractBearerToken(req) {
  const authHeader = req.headers && req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function getAuthenticatedUser(db, req) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.*
       FROM user_sessions s
       JOIN app_users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`
    )
    .get(tokenHash, nowIso);
  return row ? mapUserRow(row) : null;
}

function hasPermission(user, permKey) {
  if (!user) return false;
  if (user.role === 'superuser') return true;
  return Boolean(user.permissions && user.permissions[permKey]);
}

function countActiveSuperUsers(db) {
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM app_users WHERE role = 'superuser' AND active = 1")
    .get();
  return row ? Number(row.cnt) || 0 : 0;
}

function attachSqlApiRoutes(app, dbFilePath) {
  const db = openDatabase(dbFilePath);

  const requireAuth = (req, res, next) => {
    const user = getAuthenticatedUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir. Silakan login kembali.' });
      return;
    }
    req.authUser = user;
    next();
  };

  const requireSuperUser = (req, res, next) => {
    requireAuth(req, res, () => {
      if (req.authUser.role !== 'superuser') {
        res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus untuk Super User.' });
        return;
      }
      next();
    });
  };

  // --- Auth & Session Routes ---
  app.get('/api/auth/status', (_req, res) => {
    const envPasscodeConfigured = Boolean(
      process.env.SUPERUSER_PASSCODE && process.env.SUPERUSER_PASSCODE.trim().length > 0
    );
    const settingsRow = db.prepare("SELECT * FROM app_settings WHERE id = 'default'").get();
    const settings = mapAppSettingsRow(settingsRow);
    res.json({
      hasSuperUser: countActiveSuperUsers(db) > 0,
      envPasscodeConfigured,
      scaleMode: settings.scaleMode,
    });
  });

  app.post('/api/auth/setup-superuser', (req, res) => {
    if (countActiveSuperUsers(db) > 0) {
      res.status(403).json({ error: 'Super User sudah terdaftar. Silakan login menggunakan akun Super User.' });
      return;
    }

    const body = req.body || {};
    const username = String(body.username || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const password = String(body.password || '');
    const envPasscode = String(process.env.SUPERUSER_PASSCODE || '').trim();

    if (envPasscode && !safeEqualText(String(body.envPasscode || '').trim(), envPasscode)) {
      res.status(403).json({ error: 'Passcode aktivasi Super User tidak cocok.' });
      return;
    }

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username Super User harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
      });
      return;
    }
    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap Super User wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const existingUser = db.prepare('SELECT id FROM app_users WHERE LOWER(username) = ?').get(username);
    if (existingUser) {
      res.status(409).json({ error: 'Username tersebut sudah digunakan.' });
      return;
    }

    const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const perms = getDefaultPermissionsForRole('superuser');
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO app_users (
        id, username, full_name, role, password_hash, permissions_json, active, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, 'superuser', ?, ?, 1, 'system-setup', ?, ?)`
    ).run(id, username, fullName, passwordHash, JSON.stringify(perms), nowIso, nowIso);

    const user = mapUserRow(db.prepare('SELECT * FROM app_users WHERE id = ?').get(id));
    const token = createUserSession(db, id);
    res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body || {};
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username ID dan password wajib diisi.' });
      return;
    }

    const envPasscode = String(process.env.SUPERUSER_PASSCODE || '').trim();
    let userRow = db.prepare('SELECT * FROM app_users WHERE LOWER(username) = ?').get(username);

    // Optional env-based Super User login when SUPERUSER_PASSCODE is configured
    if (!userRow && envPasscode && username === 'superuser' && safeEqualText(password, envPasscode)) {
      const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const perms = getDefaultPermissionsForRole('superuser');
      db.prepare(
        `INSERT INTO app_users (
          id, username, full_name, role, password_hash, permissions_json, active, created_by, created_at, updated_at
        ) VALUES (?, 'superuser', 'Super User Administrator', 'superuser', ?, ?, 1, 'env-passcode', ?, ?)`
      ).run(id, hashPassword(password), JSON.stringify(perms), nowIso, nowIso);
      userRow = db.prepare('SELECT * FROM app_users WHERE id = ?').get(id);
    }

    if (!userRow) {
      res.status(401).json({ error: 'Username ID atau password salah.' });
      return;
    }
    if (!userRow.active) {
      res.status(403).json({ error: 'Akun user ini sedang dinonaktifkan oleh Super User.' });
      return;
    }

    const matchesStored = verifyPassword(password, userRow.password_hash);
    const matchesEnvOverride =
      userRow.role === 'superuser' && Boolean(envPasscode) && safeEqualText(password, envPasscode);

    if (!matchesStored && !matchesEnvOverride) {
      res.status(401).json({ error: 'Username ID atau password salah.' });
      return;
    }

    const user = mapUserRow(userRow);
    const token = createUserSession(db, user.id);
    res.json({ token, user });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(hashToken(token));
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const body = req.body || {};
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }

    const row = db.prepare('SELECT * FROM app_users WHERE id = ?').get(req.authUser.id);
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(401).json({ error: 'Password lama tidak sesuai.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE app_users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      nowIso,
      row.id
    );
    res.json({ ok: true });
  });

  // --- Super User User Management Routes ---
  app.get('/api/users', requireSuperUser, (_req, res) => {
    const rows = db
      .prepare("SELECT * FROM app_users ORDER BY CASE role WHEN 'superuser' THEN 1 WHEN 'supervisor' THEN 2 ELSE 3 END, created_at ASC")
      .all()
      .map(mapUserRow);
    res.json(rows);
  });

  app.post('/api/users', requireSuperUser, (req, res) => {
    const body = req.body || {};
    const username = String(body.username || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const role = VALID_ROLES.includes(body.role) ? body.role : 'operator';
    const password = String(body.password || '');

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username ID harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
      });
      return;
    }
    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap user wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM app_users WHERE LOWER(username) = ?').get(username);
    if (existing) {
      res.status(409).json({ error: 'Username ID tersebut sudah terdaftar.' });
      return;
    }

    const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const perms = normalizeUserPermissions(role, body.permissions);

    db.prepare(
      `INSERT INTO app_users (
        id, username, full_name, role, password_hash, permissions_json, active, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      username,
      fullName,
      role,
      hashPassword(password),
      JSON.stringify(perms),
      body.active !== undefined ? (body.active ? 1 : 0) : 1,
      req.authUser.username,
      nowIso,
      nowIso
    );

    const created = db.prepare('SELECT * FROM app_users WHERE id = ?').get(id);
    res.status(201).json(mapUserRow(created));
  });

  app.patch('/api/users/:id', requireSuperUser, (req, res) => {
    const target = db.prepare('SELECT * FROM app_users WHERE id = ?').get(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Akun user tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const nextRole = body.role !== undefined && VALID_ROLES.includes(body.role) ? body.role : target.role;
    const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : target.active;
    const nextFullName =
      body.fullName !== undefined ? String(body.fullName).trim() : target.full_name;

    if (!nextFullName) {
      res.status(400).json({ error: 'Nama lengkap user tidak boleh kosong.' });
      return;
    }

    if (target.id === req.authUser.id && (nextRole !== 'superuser' || nextActive === 0)) {
      res.status(400).json({ error: 'Anda tidak dapat menonaktifkan atau menurunkan role akun Anda sendiri.' });
      return;
    }

    if (target.role === 'superuser' && (nextRole !== 'superuser' || nextActive === 0)) {
      if (countActiveSuperUsers(db) <= 1) {
        res.status(400).json({ error: 'Minimal harus ada satu Super User aktif di sistem.' });
        return;
      }
    }

    let currentPerms = {};
    try {
      currentPerms = JSON.parse(target.permissions_json || '{}');
    } catch {
      currentPerms = {};
    }

    const nextPerms =
      body.permissions !== undefined
        ? normalizeUserPermissions(nextRole, body.permissions)
        : normalizeUserPermissions(nextRole, currentPerms);

    let nextPasswordHash = target.password_hash;
    if (body.password !== undefined && String(body.password).length > 0) {
      if (String(body.password).length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }
      nextPasswordHash = hashPassword(String(body.password));
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE app_users
       SET full_name = ?, role = ?, password_hash = ?, permissions_json = ?, active = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextFullName,
      nextRole,
      nextPasswordHash,
      JSON.stringify(nextPerms),
      nextActive,
      nowIso,
      target.id
    );

    if (nextActive === 0) {
      db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(target.id);
    }

    const updated = db.prepare('SELECT * FROM app_users WHERE id = ?').get(target.id);
    res.json(mapUserRow(updated));
  });

  app.delete('/api/users/:id', requireSuperUser, (req, res) => {
    const target = db.prepare('SELECT * FROM app_users WHERE id = ?').get(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Akun user tidak ditemukan.' });
      return;
    }
    if (target.id === req.authUser.id) {
      res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' });
      return;
    }
    if (target.role === 'superuser' && target.active && countActiveSuperUsers(db) <= 1) {
      res.status(400).json({ error: 'Minimal harus ada satu Super User aktif di sistem.' });
      return;
    }
    db.prepare('DELETE FROM app_users WHERE id = ?').run(target.id);
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', requireAuth, (_req, res) => {
    const companies = db
      .prepare('SELECT * FROM companies ORDER BY is_default DESC, created_at ASC')
      .all()
      .map(mapCompanyRow);
    const commodities = db.prepare('SELECT * FROM commodities ORDER BY name ASC').all().map(mapCommodityRow);
    const contracts = db.prepare('SELECT * FROM cpo_contracts ORDER BY created_at DESC').all().map(mapContractRow);
    const deliveryOrders = db
      .prepare('SELECT * FROM cpo_delivery_orders ORDER BY created_at DESC')
      .all()
      .map(mapDoRow);
    const tickets = db
      .prepare(`${TICKET_SELECT_SQL} ORDER BY t.weigh_in_at DESC`)
      .all()
      .map(mapTicketRow);
    const settingsRow = db.prepare("SELECT * FROM app_settings WHERE id = 'default'").get();
    const settings = mapAppSettingsRow(settingsRow);

    res.json({ companies, commodities, contracts, deliveryOrders, tickets, settings });
  });

  app.post('/api/tickets', requireAuth, (req, res) => {
    const user = req.authUser;
    const body = req.body || {};
    if (!body.plateNumber || !body.commodityId || !body.driverName || !body.origin) {
      res.status(400).json({
        error: 'Nomor kendaraan, komoditas, asal kendaraan, dan nama supir wajib diisi.',
      });
      return;
    }

    const commodityRow = db.prepare('SELECT * FROM commodities WHERE id = ?').get(String(body.commodityId));
    if (!commodityRow) {
      res.status(400).json({ error: 'Komoditas tidak ditemukan.' });
      return;
    }
    const commodity = mapCommodityRow(commodityRow);
    const isRubberTicket = commodity.category === 'Karet' || Boolean(body.rubberGrading);
    const allowedToWeigh = isRubberTicket
      ? hasPermission(user, 'canWeighRubber') || hasPermission(user, 'canWeighGeneral')
      : hasPermission(user, 'canWeighGeneral');

    if (!allowedToWeigh && user.role !== 'supervisor') {
      res.status(403).json({ error: 'Akses ditolak: akun Anda tidak memiliki izin menimbang modul ini.' });
      return;
    }

    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `WB-${today}-`;
    const countRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM weigh_tickets WHERE ticket_number LIKE ?')
      .get(`${prefix}%`);
    let seqNum = (countRow ? countRow.cnt : 0) + 1;
    let ticketNumber = `${prefix}${String(seqNum).padStart(3, '0')}`;
    while (db.prepare('SELECT 1 FROM weigh_tickets WHERE ticket_number = ?').get(ticketNumber)) {
      seqNum += 1;
      ticketNumber = `${prefix}${String(seqNum).padStart(3, '0')}`;
    }

    const isRubber = commodity.category === 'Karet' || Boolean(body.rubberGrading);
    const grading = {
      ...createEmptyFruitGrading(isRubber ? 0 : commodity.defaultDeductionPercent),
      ...(body.fruitGrading || {}),
    };
    const rubber = isRubber ? normalizeRubberGrading(body.rubberGrading, 60) : null;

    const firstWeightKg = Math.max(0, Number(body.firstWeightKg) || 0);
    const secondWeightKg =
      body.secondWeightKg !== null && body.secondWeightKg !== undefined && body.secondWeightKg !== ''
        ? Math.max(0, Number(body.secondWeightKg) || 0)
        : null;
    const unitPriceRp =
      body.unitPriceRp !== undefined && body.unitPriceRp !== null
        ? Math.max(0, Number(body.unitPriceRp))
        : commodity.defaultPriceRp;

    const calc = isRubber
      ? calculateRubberWeights({
          firstWeightKg,
          secondWeightKg,
          rubber,
          unitPriceRp,
        })
      : calculateTicketWeights({
          firstWeightKg,
          secondWeightKg,
          grading,
          unitPriceRp,
        });

    const nowIso = new Date().toISOString();
    const status = secondWeightKg !== null ? 'Selesai' : 'Timbang 1';
    const parseValidIso = (val) => {
      if (!val || typeof val !== 'string') return null;
      const ms = Date.parse(val);
      return Number.isNaN(ms) ? null : new Date(ms).toISOString();
    };
    const weighInIso = parseValidIso(body.weighInAt) || nowIso;
    const weighOutIso =
      status === 'Selesai' ? parseValidIso(body.weighOutAt) || nowIso : null;
    const transactionType = body.transactionType === 'Pengiriman' ? 'Pengiriman' : 'Penerimaan';

    let contractId = body.contractId || null;
    let contractNumber = '';
    let doId = body.doId || null;
    let doNumber = '';

    if (doId) {
      const doRow = db.prepare('SELECT * FROM cpo_delivery_orders WHERE id = ?').get(String(doId));
      if (doRow) {
        doNumber = doRow.do_number;
        contractId = doRow.contract_id;
        contractNumber = doRow.contract_number;
      } else {
        doId = null;
      }
    } else if (contractId) {
      const ktrRow = db.prepare('SELECT * FROM cpo_contracts WHERE id = ?').get(String(contractId));
      if (ktrRow) {
        contractNumber = ktrRow.contract_number;
      } else {
        contractId = null;
      }
    }

    const company = resolveCompanyForTicket(db, body.companyId);
    const id = `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO weigh_tickets (
          id, ticket_number, transaction_type, status, commodity_id, commodity_name, commodity_category,
          grade_or_variety, plate_number, vehicle_type, origin, destination_or_partner,
          driver_name, driver_phone, driver_license, transporter_company, surat_jalan_number,
          weigh_in_at, weigh_out_at, first_weight_kg, second_weight_kg, bruto_kg, tara_kg,
          netto_awal_kg, total_deduction_percent, total_deduction_kg, netto_bersih_kg,
          unit_price_rp, total_value_rp, contract_id, contract_number, do_id, do_number,
          seal_top_number, seal_bottom_number, loading_temp_c, ffa_percent, moisture_percent,
          impurities_percent, destination_weight_kg, company_id, company_name, company_address, company_phone,
          operator_name, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        ticketNumber,
        transactionType,
        status,
        commodity.id,
        commodity.name,
        commodity.category,
        String(body.gradeOrVariety || commodity.defaultGradeOptions[0] || ''),
        String(body.plateNumber).trim().toUpperCase(),
        String(body.vehicleType || 'Truk').trim(),
        String(body.origin).trim(),
        String(body.destinationOrPartner || '').trim(),
        String(body.driverName).trim(),
        String(body.driverPhone || '').trim(),
        String(body.driverLicense || '').trim(),
        String(body.transporterCompany || '').trim(),
        String(body.suratJalanNumber || '').trim(),
        weighInIso,
        weighOutIso,
        firstWeightKg,
        secondWeightKg,
        calc.brutoKg,
        calc.taraKg,
        calc.nettoAwalKg,
        calc.totalDeductionPercent,
        calc.totalDeductionKg,
        calc.nettoBersihKg,
        unitPriceRp,
        calc.totalValueRp,
        contractId,
        contractNumber,
        doId,
        doNumber,
        String(body.sealTopNumber || '').trim(),
        String(body.sealBottomNumber || '').trim(),
        body.loadingTempC !== undefined && body.loadingTempC !== null ? Number(body.loadingTempC) : null,
        body.ffaPercent !== undefined && body.ffaPercent !== null ? Number(body.ffaPercent) : null,
        body.moisturePercent !== undefined && body.moisturePercent !== null ? Number(body.moisturePercent) : null,
        body.impuritiesPercent !== undefined && body.impuritiesPercent !== null ? Number(body.impuritiesPercent) : null,
        body.destinationWeightKg !== undefined && body.destinationWeightKg !== null
          ? Number(body.destinationWeightKg)
          : null,
        company.id,
        company.name,
        company.address,
        company.phone,
        String(body.operatorName || 'Operator Timbang').trim(),
        String(body.notes || '').trim(),
        nowIso,
        nowIso
      );

      db.prepare(
        `INSERT INTO fruit_gradings (
          ticket_id, air_hujan_percent, sampah_tangkai_percent, pasir_lumpur_percent,
          buah_mentah_janjang, buah_mentah_percent, buah_mengkal_janjang, buah_mengkal_percent,
          buah_busuk_janjang, buah_busuk_percent, tangkai_panjang_janjang, tangkai_panjang_percent,
          potongan_lain_percent, potongan_tetap_kg, total_janjang, bjr_kg, keterangan_sortasi
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        Number(grading.airHujanPercent) || 0,
        Number(grading.sampahTangkaiPercent) || 0,
        Number(grading.pasirLumpurPercent) || 0,
        Math.round(Number(grading.buahMentahJanjang) || 0),
        Number(grading.buahMentahPercent) || 0,
        Math.round(Number(grading.buahMengkalJanjang) || 0),
        Number(grading.buahMengkalPercent) || 0,
        Math.round(Number(grading.buahBusukJanjang) || 0),
        Number(grading.buahBusukPercent) || 0,
        Math.round(Number(grading.tangkaiPanjangJanjang) || 0),
        Number(grading.tangkaiPanjangPercent) || 0,
        Number(grading.potonganLainPercent) || 0,
        Number(grading.potonganTetapKg) || 0,
        Math.round(Number(grading.totalJanjang) || 0),
        calc.bjrKg,
        String(grading.keteranganSortasi || '').trim()
      );

      if (isRubber && rubber) {
        db.prepare(
          `INSERT INTO rubber_gradings (
            ticket_id, rubber_form, calc_mode, sample_wet_gram, sample_dry_gram,
            drc_percent, target_drc_percent, water_deduction_percent,
            contaminant_wood_percent, contaminant_soil_percent, penalty_kg,
            wet_net_kg, dry_weight_kg, qc_status, qc_inspector, grading_bay, drc_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          rubber.rubberForm,
          rubber.calcMode,
          rubber.sampleWetGram,
          rubber.sampleDryGram,
          rubber.drcPercent,
          rubber.targetDrcPercent,
          rubber.waterDeductionPercent,
          rubber.contaminantWoodPercent,
          rubber.contaminantSoilPercent,
          rubber.penaltyKg,
          calc.wetNetKg,
          calc.dryWeightKg,
          rubber.qcStatus,
          rubber.qcInspector,
          rubber.gradingBay,
          rubber.drcNotes
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Gagal menyimpan tiket ke database SQL.' });
      return;
    }

    res.status(201).json(getTicketById(db, id));
  });

  const handleUpdateTicket = (req, res) => {
    const user = req.authUser;
    const existing = getTicketById(db, req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Tiket timbang tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const nowIso = new Date().toISOString();

    const isDestinationOnlyPatch =
      existing.status === 'Selesai' &&
      body.destinationWeightKg !== undefined &&
      body.firstWeightKg === undefined;

    if (isDestinationOnlyPatch) {
      if (
        user.role !== 'superuser' &&
        user.role !== 'supervisor' &&
        !hasPermission(user, 'canEditCompletedTickets') &&
        !hasPermission(user, 'canAccessMaster')
      ) {
        res.status(403).json({ error: 'Akses ditolak untuk mengubah berat bongkar tujuan.' });
        return;
      }
      const destKg =
        body.destinationWeightKg !== null && body.destinationWeightKg !== ''
          ? Math.max(0, Number(body.destinationWeightKg))
          : null;
      db.prepare(
        'UPDATE weigh_tickets SET destination_weight_kg = ?, notes = ?, last_edited_by = ?, updated_at = ? WHERE id = ?'
      ).run(
        destKg,
        String(body.notes ?? existing.notes).trim(),
        `${user.username} (${user.fullName})`,
        nowIso,
        existing.id
      );
      res.json(getTicketById(db, existing.id));
      return;
    }

    // Editing an already-weighed ('Selesai' / 'Dibatalkan') database record requires Supervisor, Super User, or explicit permission
    if (existing.status === 'Selesai' || existing.status === 'Dibatalkan') {
      if (
        user.role !== 'superuser' &&
        user.role !== 'supervisor' &&
        !hasPermission(user, 'canEditCompletedTickets')
      ) {
        res.status(403).json({
          error:
            'Akses ditolak: hanya Super User, Supervisor, atau Operator berizin yang dapat mengubah database tiket yang sudah ditimbang.',
        });
        return;
      }
    } else {
      // Completing a queued 'Timbang 1' ticket
      if (
        user.role !== 'superuser' &&
        user.role !== 'supervisor' &&
        !hasPermission(user, 'canProcessQueue') &&
        !hasPermission(user, 'canWeighGeneral') &&
        !hasPermission(user, 'canWeighRubber')
      ) {
        res.status(403).json({ error: 'Akses ditolak untuk memproses timbangan keluar.' });
        return;
      }
    }

    const comRow = body.commodityId
      ? db.prepare('SELECT * FROM commodities WHERE id = ?').get(String(body.commodityId))
      : null;
    const commodity = comRow
      ? mapCommodityRow(comRow)
      : { id: existing.commodityId, name: existing.commodityName, category: existing.commodityCategory };

    const isRubber =
      commodity.category === 'Karet' || Boolean(body.rubberGrading) || Boolean(existing.rubberGrading);
    const grading = {
      ...existing.fruitGrading,
      ...(body.fruitGrading || {}),
    };
    const rubber = isRubber
      ? normalizeRubberGrading({
          ...(existing.rubberGrading || createEmptyRubberGrading(60)),
          ...(body.rubberGrading || {}),
        })
      : null;

    const firstWeightKg =
      body.firstWeightKg !== undefined ? Math.max(0, Number(body.firstWeightKg)) : existing.firstWeightKg;
    const secondWeightKg =
      body.secondWeightKg !== undefined
        ? body.secondWeightKg === null || body.secondWeightKg === ''
          ? null
          : Math.max(0, Number(body.secondWeightKg))
        : existing.secondWeightKg;
    const unitPriceRp =
      body.unitPriceRp !== undefined ? Math.max(0, Number(body.unitPriceRp)) : existing.unitPriceRp;

    const calc = isRubber
      ? calculateRubberWeights({
          firstWeightKg,
          secondWeightKg,
          rubber,
          unitPriceRp,
        })
      : calculateTicketWeights({
          firstWeightKg,
          secondWeightKg,
          grading,
          unitPriceRp,
        });

    const nextStatus =
      body.status === 'Dibatalkan'
        ? 'Dibatalkan'
        : body.status === 'Timbang 1' && secondWeightKg === null
          ? 'Timbang 1'
          : secondWeightKg !== null
            ? 'Selesai'
            : 'Timbang 1';

    let nextContractId = body.contractId !== undefined ? body.contractId : existing.contractId;
    let nextDoId = body.doId !== undefined ? body.doId : existing.doId;
    let contractNumber = existing.contractNumber;
    let doNumber = existing.doNumber;

    if (nextDoId) {
      const doRow = db.prepare('SELECT * FROM cpo_delivery_orders WHERE id = ?').get(String(nextDoId));
      if (doRow) {
        doNumber = doRow.do_number;
        nextContractId = doRow.contract_id;
        contractNumber = doRow.contract_number;
      }
    } else if (nextContractId) {
      const ktrRow = db.prepare('SELECT * FROM cpo_contracts WHERE id = ?').get(String(nextContractId));
      if (ktrRow) {
        contractNumber = ktrRow.contract_number;
      }
    } else {
      contractNumber = '';
      doNumber = '';
    }

    const company =
      body.companyId !== undefined
        ? resolveCompanyForTicket(db, body.companyId)
        : existing.companyName
          ? {
              id: existing.companyId,
              name: existing.companyName,
              address: existing.companyAddress,
              phone: existing.companyPhone,
            }
          : resolveCompanyForTicket(db, null);

    const lastEditedBy =
      existing.status === 'Selesai' || existing.status === 'Dibatalkan' || body.editReason
        ? `${user.username} (${user.fullName})`
        : existing.lastEditedBy || '';
    const editReason =
      body.editReason !== undefined
        ? String(body.editReason).trim().slice(0, 300)
        : existing.editReason || '';

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE weigh_tickets SET
          transaction_type = ?, status = ?, commodity_id = ?, commodity_name = ?, commodity_category = ?,
          grade_or_variety = ?, plate_number = ?, vehicle_type = ?, origin = ?, destination_or_partner = ?,
          driver_name = ?, driver_phone = ?, driver_license = ?, transporter_company = ?, surat_jalan_number = ?,
          weigh_out_at = ?, first_weight_kg = ?, second_weight_kg = ?, bruto_kg = ?, tara_kg = ?,
          netto_awal_kg = ?, total_deduction_percent = ?, total_deduction_kg = ?, netto_bersih_kg = ?,
          unit_price_rp = ?, total_value_rp = ?, contract_id = ?, contract_number = ?, do_id = ?, do_number = ?,
          seal_top_number = ?, seal_bottom_number = ?, loading_temp_c = ?, ffa_percent = ?, moisture_percent = ?,
          impurities_percent = ?, destination_weight_kg = ?, company_id = ?, company_name = ?, company_address = ?, company_phone = ?,
          operator_name = ?, last_edited_by = ?, edit_reason = ?, notes = ?, updated_at = ?
        WHERE id = ?`
      ).run(
        body.transactionType ?? existing.transactionType,
        nextStatus,
        commodity.id,
        commodity.name,
        commodity.category,
        String(body.gradeOrVariety ?? existing.gradeOrVariety).trim(),
        String(body.plateNumber ?? existing.plateNumber).trim().toUpperCase(),
        String(body.vehicleType ?? existing.vehicleType).trim(),
        String(body.origin ?? existing.origin).trim(),
        String(body.destinationOrPartner ?? existing.destinationOrPartner).trim(),
        String(body.driverName ?? existing.driverName).trim(),
        String(body.driverPhone ?? existing.driverPhone).trim(),
        String(body.driverLicense ?? existing.driverLicense).trim(),
        String(body.transporterCompany ?? existing.transporterCompany).trim(),
        String(body.suratJalanNumber ?? existing.suratJalanNumber).trim(),
        nextStatus === 'Selesai'
          ? (body.weighOutAt && !Number.isNaN(Date.parse(String(body.weighOutAt)))
              ? new Date(Date.parse(String(body.weighOutAt))).toISOString()
              : existing.weighOutAt || nowIso)
          : null,
        firstWeightKg,
        secondWeightKg,
        calc.brutoKg,
        calc.taraKg,
        calc.nettoAwalKg,
        calc.totalDeductionPercent,
        calc.totalDeductionKg,
        calc.nettoBersihKg,
        unitPriceRp,
        calc.totalValueRp,
        nextContractId || null,
        contractNumber,
        nextDoId || null,
        doNumber,
        String(body.sealTopNumber ?? existing.sealTopNumber).trim(),
        String(body.sealBottomNumber ?? existing.sealBottomNumber).trim(),
        body.loadingTempC !== undefined ? (body.loadingTempC === null ? null : Number(body.loadingTempC)) : existing.loadingTempC,
        body.ffaPercent !== undefined ? (body.ffaPercent === null ? null : Number(body.ffaPercent)) : existing.ffaPercent,
        body.moisturePercent !== undefined ? (body.moisturePercent === null ? null : Number(body.moisturePercent)) : existing.moisturePercent,
        body.impuritiesPercent !== undefined ? (body.impuritiesPercent === null ? null : Number(body.impuritiesPercent)) : existing.impuritiesPercent,
        body.destinationWeightKg !== undefined
          ? body.destinationWeightKg === null
            ? null
            : Number(body.destinationWeightKg)
          : existing.destinationWeightKg,
        company.id,
        company.name,
        company.address,
        company.phone,
        String(body.operatorName ?? existing.operatorName).trim(),
        lastEditedBy,
        editReason,
        String(body.notes ?? existing.notes).trim(),
        nowIso,
        existing.id
      );

      db.prepare(
        `INSERT INTO fruit_gradings (
          ticket_id, air_hujan_percent, sampah_tangkai_percent, pasir_lumpur_percent,
          buah_mentah_janjang, buah_mentah_percent, buah_mengkal_janjang, buah_mengkal_percent,
          buah_busuk_janjang, buah_busuk_percent, tangkai_panjang_janjang, tangkai_panjang_percent,
          potongan_lain_percent, potongan_tetap_kg, total_janjang, bjr_kg, keterangan_sortasi
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(ticket_id) DO UPDATE SET
          air_hujan_percent = excluded.air_hujan_percent,
          sampah_tangkai_percent = excluded.sampah_tangkai_percent,
          pasir_lumpur_percent = excluded.pasir_lumpur_percent,
          buah_mentah_janjang = excluded.buah_mentah_janjang,
          buah_mentah_percent = excluded.buah_mentah_percent,
          buah_mengkal_janjang = excluded.buah_mengkal_janjang,
          buah_mengkal_percent = excluded.buah_mengkal_percent,
          buah_busuk_janjang = excluded.buah_busuk_janjang,
          buah_busuk_percent = excluded.buah_busuk_percent,
          tangkai_panjang_janjang = excluded.tangkai_panjang_janjang,
          tangkai_panjang_percent = excluded.tangkai_panjang_percent,
          potongan_lain_percent = excluded.potongan_lain_percent,
          potongan_tetap_kg = excluded.potongan_tetap_kg,
          total_janjang = excluded.total_janjang,
          bjr_kg = excluded.bjr_kg,
          keterangan_sortasi = excluded.keterangan_sortasi`
      ).run(
        existing.id,
        Number(grading.airHujanPercent) || 0,
        Number(grading.sampahTangkaiPercent) || 0,
        Number(grading.pasirLumpurPercent) || 0,
        Math.round(Number(grading.buahMentahJanjang) || 0),
        Number(grading.buahMentahPercent) || 0,
        Math.round(Number(grading.buahMengkalJanjang) || 0),
        Number(grading.buahMengkalPercent) || 0,
        Math.round(Number(grading.buahBusukJanjang) || 0),
        Number(grading.buahBusukPercent) || 0,
        Math.round(Number(grading.tangkaiPanjangJanjang) || 0),
        Number(grading.tangkaiPanjangPercent) || 0,
        Number(grading.potonganLainPercent) || 0,
        Number(grading.potonganTetapKg) || 0,
        Math.round(Number(grading.totalJanjang) || 0),
        calc.bjrKg,
        String(grading.keteranganSortasi || '').trim()
      );

      if (isRubber && rubber) {
        db.prepare(
          `INSERT INTO rubber_gradings (
            ticket_id, rubber_form, calc_mode, sample_wet_gram, sample_dry_gram,
            drc_percent, target_drc_percent, water_deduction_percent,
            contaminant_wood_percent, contaminant_soil_percent, penalty_kg,
            wet_net_kg, dry_weight_kg, qc_status, qc_inspector, grading_bay, drc_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(ticket_id) DO UPDATE SET
            rubber_form = excluded.rubber_form,
            calc_mode = excluded.calc_mode,
            sample_wet_gram = excluded.sample_wet_gram,
            sample_dry_gram = excluded.sample_dry_gram,
            drc_percent = excluded.drc_percent,
            target_drc_percent = excluded.target_drc_percent,
            water_deduction_percent = excluded.water_deduction_percent,
            contaminant_wood_percent = excluded.contaminant_wood_percent,
            contaminant_soil_percent = excluded.contaminant_soil_percent,
            penalty_kg = excluded.penalty_kg,
            wet_net_kg = excluded.wet_net_kg,
            dry_weight_kg = excluded.dry_weight_kg,
            qc_status = excluded.qc_status,
            qc_inspector = excluded.qc_inspector,
            grading_bay = excluded.grading_bay,
            drc_notes = excluded.drc_notes`
        ).run(
          existing.id,
          rubber.rubberForm,
          rubber.calcMode,
          rubber.sampleWetGram,
          rubber.sampleDryGram,
          rubber.drcPercent,
          rubber.targetDrcPercent,
          rubber.waterDeductionPercent,
          rubber.contaminantWoodPercent,
          rubber.contaminantSoilPercent,
          rubber.penaltyKg,
          calc.wetNetKg,
          calc.dryWeightKg,
          rubber.qcStatus,
          rubber.qcInspector,
          rubber.gradingBay,
          rubber.drcNotes
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Gagal memperbarui tiket di database SQL.' });
      return;
    }

    res.json(getTicketById(db, existing.id));
  };

  app.patch('/api/tickets/:id', requireAuth, handleUpdateTicket);
  app.put('/api/tickets/:id', requireAuth, handleUpdateTicket);

  app.delete('/api/tickets/:id', requireAuth, (req, res) => {
    const user = req.authUser;
    const existing = getTicketById(db, req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Tiket tidak ditemukan.' });
      return;
    }
    if (existing.status === 'Selesai') {
      if (
        user.role !== 'superuser' &&
        user.role !== 'supervisor' &&
        !hasPermission(user, 'canEditCompletedTickets')
      ) {
        res.status(403).json({ error: 'Akses ditolak: Anda tidak memiliki izin menghapus tiket yang sudah selesai.' });
        return;
      }
    } else if (
      user.role !== 'superuser' &&
      user.role !== 'supervisor' &&
      !hasPermission(user, 'canProcessQueue') &&
      !hasPermission(user, 'canEditCompletedTickets')
    ) {
      res.status(403).json({ error: 'Akses ditolak untuk menghapus antrean timbang.' });
      return;
    }

    const result = db.prepare('DELETE FROM weigh_tickets WHERE id = ?').run(req.params.id);
    if (!result || result.changes === 0) {
      res.status(404).json({ error: 'Tiket tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  const requireMasterAccess = (req, res, next) => {
    requireAuth(req, res, () => {
      const u = req.authUser;
      if (u.role === 'superuser' || u.role === 'supervisor' || hasPermission(u, 'canAccessMaster')) {
        next();
        return;
      }
      res.status(403).json({ error: 'Akses ditolak. Diperlukan izin Menu Master.' });
    });
  };

  app.post('/api/contracts', requireMasterAccess, (req, res) => {
    const body = req.body || {};
    if (!body.contractNumber || !body.buyerName || !body.transporterName || !body.quotaKg) {
      res.status(400).json({ error: 'Nomor kontrak, pembeli, transportir, dan kuota wajib diisi.' });
      return;
    }

    const id = `ktr-${Date.now()}`;
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO cpo_contracts (
        id, contract_number, buyer_name, transporter_name, commodity_name, quota_kg,
        price_per_kg, transport_rate_per_kg, tolerance_percent, valid_from, valid_until,
        status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(body.contractNumber).trim().toUpperCase(),
      String(body.buyerName).trim(),
      String(body.transporterName).trim(),
      String(body.commodityName || 'CPO (Crude Palm Oil)').trim(),
      Math.max(1, Number(body.quotaKg)),
      Math.max(0, Number(body.pricePerKg) || 0),
      Math.max(0, Number(body.transportRatePerKg) || 0),
      Math.max(0, Number(body.tolerancePercent) || 0.2),
      String(body.validFrom || nowIso.slice(0, 10)),
      String(body.validUntil || nowIso.slice(0, 10)),
      String(body.status || 'Aktif'),
      String(body.notes || '').trim(),
      nowIso
    );

    const row = db.prepare('SELECT * FROM cpo_contracts WHERE id = ?').get(id);
    res.status(201).json(mapContractRow(row));
  });

  app.post('/api/delivery-orders', requireMasterAccess, (req, res) => {
    const body = req.body || {};
    if (!body.doNumber || !body.contractId || !body.allocatedKg) {
      res.status(400).json({ error: 'Nomor DO, Kontrak induk, dan alokasi tonase wajib diisi.' });
      return;
    }

    const contractRow = db.prepare('SELECT * FROM cpo_contracts WHERE id = ?').get(String(body.contractId));
    if (!contractRow) {
      res.status(400).json({ error: 'Kontrak induk tidak ditemukan.' });
      return;
    }

    const id = `do-${Date.now()}`;
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO cpo_delivery_orders (
        id, do_number, contract_id, contract_number, transporter_name, destination_name,
        allocated_kg, ffa_target_max, moisture_target_max, impurities_target_max,
        issue_date, due_date, status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(body.doNumber).trim().toUpperCase(),
      contractRow.id,
      contractRow.contract_number,
      String(body.transporterName || contractRow.transporter_name).trim(),
      String(body.destinationName || contractRow.buyer_name).trim(),
      Math.max(1, Number(body.allocatedKg)),
      Number(body.ffaTargetMax) || 3.5,
      Number(body.moistureTargetMax) || 0.25,
      Number(body.impuritiesTargetMax) || 0.05,
      String(body.issueDate || nowIso.slice(0, 10)),
      String(body.dueDate || contractRow.valid_until),
      String(body.status || 'Berjalan'),
      String(body.notes || '').trim(),
      nowIso
    );

    const row = db.prepare('SELECT * FROM cpo_delivery_orders WHERE id = ?').get(id);
    res.status(201).json(mapDoRow(row));
  });

  app.post('/api/commodities', requireMasterAccess, (req, res) => {
    const body = req.body || {};
    if (!body.name || !body.category) {
      res.status(400).json({ error: 'Nama komoditas dan kategori wajib diisi.' });
      return;
    }

    const id = `com-${Date.now()}`;
    const grades =
      Array.isArray(body.defaultGradeOptions) && body.defaultGradeOptions.length > 0
        ? body.defaultGradeOptions
        : ['Standar'];
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO commodities (
        id, name, category, unit_label, supports_fruit_grading, supports_cpo_contract,
        default_price_rp, default_deduction_percent, default_grade_options_json, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(body.name).trim(),
      String(body.category),
      String(body.unitLabel || 'Kg').trim(),
      body.supportsFruitGrading ? 1 : 0,
      body.supportsCpoContract ? 1 : 0,
      Math.max(0, Number(body.defaultPriceRp) || 0),
      Math.max(0, Number(body.defaultDeductionPercent) || 0),
      JSON.stringify(grades),
      body.active !== undefined ? (body.active ? 1 : 0) : 1,
      nowIso
    );

    const row = db.prepare('SELECT * FROM commodities WHERE id = ?').get(id);
    res.status(201).json(mapCommodityRow(row));
  });

  app.patch('/api/commodities/:id', requireMasterAccess, (req, res) => {
    const existingRow = db.prepare('SELECT * FROM commodities WHERE id = ?').get(req.params.id);
    if (!existingRow) {
      res.status(404).json({ error: 'Komoditas tidak ditemukan.' });
      return;
    }
    const body = req.body || {};
    const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : existingRow.active;
    db.prepare('UPDATE commodities SET active = ? WHERE id = ?').run(nextActive, existingRow.id);
    const updated = db.prepare('SELECT * FROM commodities WHERE id = ?').get(existingRow.id);
    res.json(mapCommodityRow(updated));
  });

  app.post('/api/companies', requireMasterAccess, (req, res) => {
    const body = req.body || {};
    if (!body.name || !String(body.name).trim() || !body.address || !String(body.address).trim()) {
      res.status(400).json({ error: 'Nama perusahaan dan alamat perusahaan wajib diisi.' });
      return;
    }

    const id = `comp-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get();
    const makeDefault = body.isDefault === true || !countRow || countRow.cnt === 0 ? 1 : 0;

    db.exec('BEGIN');
    try {
      if (makeDefault === 1) {
        db.prepare('UPDATE companies SET is_default = 0').run();
      }
      db.prepare(
        `INSERT INTO companies (id, name, unit_name, address, phone, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(body.name).trim(),
        String(body.unitName || '').trim(),
        String(body.address).trim(),
        String(body.phone || '').trim(),
        makeDefault,
        nowIso,
        nowIso
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Gagal menambahkan profil perusahaan ke SQL.' });
      return;
    }

    const row = db.prepare('SELECT * FROM companies WHERE id = ?').get(id);
    res.status(201).json(mapCompanyRow(row));
  });

  app.patch('/api/companies/:id', requireMasterAccess, (req, res) => {
    const existingRow = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);
    if (!existingRow) {
      res.status(404).json({ error: 'Profil perusahaan tidak ditemukan.' });
      return;
    }

    const body = req.body || {};
    const nextName = body.name !== undefined ? String(body.name).trim() : existingRow.name;
    const nextAddress = body.address !== undefined ? String(body.address).trim() : existingRow.address;
    if (!nextName || !nextAddress) {
      res.status(400).json({ error: 'Nama perusahaan dan alamat perusahaan tidak boleh kosong.' });
      return;
    }

    const nextUnitName = body.unitName !== undefined ? String(body.unitName).trim() : existingRow.unit_name;
    const nextPhone = body.phone !== undefined ? String(body.phone).trim() : existingRow.phone;
    const setDefault = body.isDefault === true;
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      if (setDefault) {
        db.prepare('UPDATE companies SET is_default = 0').run();
      }
      db.prepare(
        `UPDATE companies
         SET name = ?, unit_name = ?, address = ?, phone = ?, is_default = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        nextName,
        nextUnitName,
        nextAddress,
        nextPhone,
        setDefault ? 1 : existingRow.is_default,
        nowIso,
        existingRow.id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Gagal memperbarui profil perusahaan.' });
      return;
    }

    const updated = db.prepare('SELECT * FROM companies WHERE id = ?').get(existingRow.id);
    res.json(mapCompanyRow(updated));
  });

  app.delete('/api/companies/:id', requireMasterAccess, (req, res) => {
    const existingRow = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);
    if (!existingRow) {
      res.status(404).json({ error: 'Profil perusahaan tidak ditemukan.' });
      return;
    }

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM companies').get();
    if (!countRow || countRow.cnt <= 1) {
      res.status(400).json({ error: 'Minimal harus ada satu perusahaan aktif di sistem.' });
      return;
    }

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM companies WHERE id = ?').run(existingRow.id);
      if (existingRow.is_default) {
        const firstOther = db.prepare('SELECT id FROM companies ORDER BY created_at ASC LIMIT 1').get();
        if (firstOther) {
          db.prepare('UPDATE companies SET is_default = 1 WHERE id = ?').run(firstOther.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Gagal menghapus profil perusahaan.' });
      return;
    }

    res.json({ ok: true });
  });

  app.patch('/api/settings', requireAuth, (req, res) => {
    const u = req.authUser;
    if (u.role !== 'superuser' && !hasPermission(u, 'canAccessTools')) {
      res.status(403).json({ error: 'Akses ditolak. Diperlukan izin Menu Tools / Super User.' });
      return;
    }
    const body = req.body || {};

    const touchesIndicatorConfig =
      body.scaleMode !== undefined ||
      body.rs232PortLabel !== undefined ||
      body.rs232BaudRate !== undefined ||
      body.rs232DataBits !== undefined ||
      body.rs232StopBits !== undefined ||
      body.rs232Parity !== undefined;

    if (touchesIndicatorConfig && u.role !== 'superuser') {
      res.status(403).json({
        error:
          'Akses ditolak: pengaturan mode timbangan & komunikasi RS-232 hanya dapat diubah oleh Administrator Utama (Super User).',
      });
      return;
    }

    const validPresets = ['multi', 'sawit_cpo', 'karet', 'tambang_material', 'kayu_kertas', 'custom'];
    const validScaleModes = ['default', 'simulation', 'numeric'];
    const validBaudRates = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200];
    const validParities = ['none', 'even', 'odd'];

    const currentRow = db.prepare("SELECT * FROM app_settings WHERE id = 'default'").get();
    const current = mapAppSettingsRow(currentRow);

    const nextPreset = validPresets.includes(body.businessPreset)
      ? body.businessPreset
      : current.businessPreset;
    const nextWeighMode =
      body.defaultWeighMode === 'langsung' || body.defaultWeighMode === 'timbang1'
        ? body.defaultWeighMode
        : current.defaultWeighMode;
    const nextAutoOpenReceipt =
      body.autoOpenReceipt !== undefined ? (body.autoOpenReceipt ? 1 : 0) : current.autoOpenReceipt ? 1 : 0;
    const nextEnableCpo =
      body.enableCpoModule !== undefined ? (body.enableCpoModule ? 1 : 0) : current.enableCpoModule ? 1 : 0;
    const nextEnableRubber =
      body.enableRubberModule !== undefined
        ? body.enableRubberModule
          ? 1
          : 0
        : current.enableRubberModule
          ? 1
          : 0;
    const nextOperator =
      body.defaultOperatorName !== undefined
        ? String(body.defaultOperatorName).trim().slice(0, 80) || 'Rudi Hartono'
        : current.defaultOperatorName;

    const nextScaleMode =
      body.scaleMode !== undefined && validScaleModes.includes(body.scaleMode)
        ? body.scaleMode
        : current.scaleMode;
    const nextPortLabel =
      body.rs232PortLabel !== undefined
        ? String(body.rs232PortLabel).trim().slice(0, 40) || 'COM1'
        : current.rs232PortLabel;
    const parsedBaud = Number(body.rs232BaudRate);
    const nextBaudRate =
      body.rs232BaudRate !== undefined && validBaudRates.includes(parsedBaud)
        ? parsedBaud
        : current.rs232BaudRate;
    const nextDataBits =
      body.rs232DataBits !== undefined ? (Number(body.rs232DataBits) === 7 ? 7 : 8) : current.rs232DataBits;
    const nextStopBits =
      body.rs232StopBits !== undefined ? (Number(body.rs232StopBits) === 2 ? 2 : 1) : current.rs232StopBits;
    const nextParity =
      body.rs232Parity !== undefined && validParities.includes(body.rs232Parity)
        ? body.rs232Parity
        : current.rs232Parity;

    if (Array.isArray(body.enabledCommodityIds)) {
      const cleanedIds = Array.from(
        new Set(body.enabledCommodityIds.map((id) => String(id).trim()).filter(Boolean))
      );
      if (cleanedIds.length === 0) {
        res.status(400).json({ error: 'Minimal 1 komoditas harus diaktifkan untuk operasional timbangan.' });
        return;
      }

      db.exec('BEGIN');
      try {
        const allCommodities = db.prepare('SELECT id FROM commodities').all();
        const enabledSet = new Set(cleanedIds);
        const updateStmt = db.prepare('UPDATE commodities SET active = ? WHERE id = ?');
        let activeCount = 0;
        for (const row of allCommodities) {
          const isEnabled = enabledSet.has(row.id) ? 1 : 0;
          if (isEnabled === 1) activeCount += 1;
          updateStmt.run(isEnabled, row.id);
        }
        if (activeCount === 0) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: 'Tidak ada komoditas yang valid dalam pilihan.' });
          return;
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        res.status(500).json({ error: 'Gagal memperbarui status komoditas di SQL.' });
        return;
      }
    }

    const requestedDefaultComId =
      body.defaultCommodityId !== undefined
        ? String(body.defaultCommodityId).trim()
        : current.defaultCommodityId;
    const activeCommodities = db.prepare('SELECT id FROM commodities WHERE active = 1 ORDER BY name ASC').all();
    const activeIds = new Set(activeCommodities.map((c) => c.id));
    const nextDefaultCommodityId = activeIds.has(requestedDefaultComId)
      ? requestedDefaultComId
      : activeCommodities[0]?.id || requestedDefaultComId;

    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO app_settings (
        id, business_preset, default_commodity_id, default_weigh_mode,
        auto_open_receipt, enable_cpo_module, enable_rubber_module, default_operator_name,
        scale_mode, rs232_port_label, rs232_baud_rate, rs232_data_bits, rs232_stop_bits, rs232_parity,
        updated_at
      ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        business_preset = excluded.business_preset,
        default_commodity_id = excluded.default_commodity_id,
        default_weigh_mode = excluded.default_weigh_mode,
        auto_open_receipt = excluded.auto_open_receipt,
        enable_cpo_module = excluded.enable_cpo_module,
        enable_rubber_module = excluded.enable_rubber_module,
        default_operator_name = excluded.default_operator_name,
        scale_mode = excluded.scale_mode,
        rs232_port_label = excluded.rs232_port_label,
        rs232_baud_rate = excluded.rs232_baud_rate,
        rs232_data_bits = excluded.rs232_data_bits,
        rs232_stop_bits = excluded.rs232_stop_bits,
        rs232_parity = excluded.rs232_parity,
        updated_at = excluded.updated_at`
    ).run(
      nextPreset,
      nextDefaultCommodityId,
      nextWeighMode,
      nextAutoOpenReceipt,
      nextEnableCpo,
      nextEnableRubber,
      nextOperator,
      nextScaleMode,
      nextPortLabel,
      nextBaudRate,
      nextDataBits,
      nextStopBits,
      nextParity,
      nowIso
    );

    const updatedSettings = mapAppSettingsRow(
      db.prepare("SELECT * FROM app_settings WHERE id = 'default'").get()
    );
    const updatedCommodities = db
      .prepare('SELECT * FROM commodities ORDER BY name ASC')
      .all()
      .map(mapCommodityRow);

    res.json({ settings: updatedSettings, commodities: updatedCommodities });
  });

  return db;
}

module.exports = { attachSqlApiRoutes };
