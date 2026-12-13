/***************************************************************
 * ELEMENTAR | SISTEM LoA & INVOICE (DYNAMIC + RBAC + ASYNC QUEUE)
 * Google Apps Script Web App
 * Mendukung:
 * - Role Superadmin & Verifikator (Sheet: Akun Pengguna)
 * - Verifikasi cepat -> antrian trigger otomatis (generate PDF & kirim email)
 * - Mapping kolom & konfigurasi dinamis berdasarkan Header & Kode Key
 * - Upload template (.docx -> Google Docs) / Link + Scanner Mail Merge
 ***************************************************************/
const CFG = Object.freeze({
  SPREADSHEET_ID: '1BWT8qOaoW_8Xr6-ZHlNCE60sdredEPgCmdnA3HUkbXs',
  LOGO_FILE_ID: '1kolbVPanwZqs1vAMhFGR0fxwu1YsbFjb',
  FORM_SHEET: 'Form LoA dan Invoice',
  AUTHORS_SHEET: 'Nama Penulis',
  NUMBERS_SHEET: 'Data Nomor Surat',
  SETTINGS_SHEET: 'Template dan Simpan Data',
  EMAIL_SHEET: 'Template Email',
  USERS_SHEET: 'Akun Pengguna',
  HEADER_ROW: 2,
  DATA_START_ROW: 3,
  NUMBER_HEADER_ROW: 1,
  NUMBER_DATA_START_ROW: 2,
  USER_HEADER_ROW: 1,
  USER_DATA_START_ROW: 2,
  FORM_LAST_COL: 34,
  MAX_UPLOAD_BYTES: 1024 * 1024,
  MAX_TEMPLATE_BYTES: 5 * 1024 * 1024,
  MAX_LOGO_BYTES: 2 * 1024 * 1024,
  TIME_ZONE: 'Asia/Jakarta',
  REG_PREFIX: 'Elementar-',
  SESSION_SECONDS: 21600,
  LOGIN_LOCK_SECONDS: 900,
  MAX_LOGIN_ATTEMPTS: 6
});

const DEFAULT_FORM_HEADERS = [
  'Timestamp','Email','Judul Artikel','Nominal Yang Dibayarkan','Bukti Pembayaran',
  'Upload Surat Pernyataan Hak Cipta','Nomor Registrasi','Volume','Issue','Bulan Terbit','Tahun Terbit',
  'Nomor Surat','Tanggal Surat','Bulan Surat','Tahun Surat','Tanggal, Bulan, Tahun Surat',
  'Nomor Surat LoA','Status Verifikasi','Status LoA','Link Sistem Tampilan LoA','QR Code LoA','Link PDF LoA','Status Email LoA',
  'Nomor Surat Invoice','Aksi Invoice','Status Invoice','Link Sistem Tampilan Invoice','QR Code Invoice','Link PDF Invoice','Status Email Invoice',
  'Nomor Surat Kuitansi','Aksi Kuitansi','Status Kuitansi','Link Sistem Tampilan Kuitansi','QR Code Kuitansi','Link PDF Kuitansi','Status Email Kuitansi'
];
const AUTHOR_HEADERS = ['Nomor','Nama Penulis','Asal Institusi','Corresponding','Nomor Registrasi'];
const NUMBER_HEADERS = ['Nomor','NomorSurat','Nomor Surat Lengkap','Jenis Surat','Nama File','Link Surat PDF'];
const USER_HEADERS = ['ID','Username','Nama Lengkap','Role','Status','Salt','PasswordHash','Dibuat Oleh','Terakhir Login'];
const SETTINGS_HEADERS = ['Kode Key','Nama Parameter','Kategori','Nilai / Link','ID Drive','Placeholder Mail Merge Terbaca','Status','Terakhir Diubah'];
const PUBLICATION_MONTHS_ID = Object.freeze(['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']);

const SETTING_KEYS = Object.freeze({
  TEMPLATE_LOA: 'TEMPLATE_LOA',
  TEMPLATE_INVOICE: 'TEMPLATE_INVOICE',
  TEMPLATE_KUITANSI: 'TEMPLATE_KUITANSI',
  TEMPLATE_HAK_CIPTA: 'TEMPLATE_HAK_CIPTA',
  FOLDER_LOA: 'FOLDER_LOA',
  FOLDER_INVOICE: 'FOLDER_INVOICE',
  FOLDER_KUITANSI: 'FOLDER_KUITANSI',
  FOLDER_BUKTI_BAYAR: 'FOLDER_BUKTI_BAYAR',
  FOLDER_HAK_CIPTA: 'FOLDER_HAK_CIPTA',
  FOLDER_BACKUP: 'FOLDER_BACKUP',
  PUBLIC_PORTAL_URL: 'PUBLIC_PORTAL_URL',
  WEBAPP_FORM_URL: 'WEBAPP_FORM_URL',
  WEBAPP_ADMIN_URL: 'WEBAPP_ADMIN_URL',
  JOURNAL_NAME: 'JOURNAL_NAME',
  JOURNAL_SUBTITLE: 'JOURNAL_SUBTITLE',
  LOGO_SOURCE: 'LOGO_SOURCE',
  THEME_PRIMARY: 'THEME_PRIMARY',
  THEME_ACCENT: 'THEME_ACCENT',
  THEME_SECONDARY: 'THEME_SECONDARY'
});

const DEFAULT_SETTINGS_SCHEMA = [
  { key: SETTING_KEYS.TEMPLATE_LOA, label: 'Template Surat LoA (Google Docs)', category: 'Template Surat', match: /template.*loa/i, legacyRow: 2 },
  { key: SETTING_KEYS.TEMPLATE_INVOICE, label: 'Template Invoice (Google Docs)', category: 'Template Surat', match: /template.*invoice/i, legacyRow: 3 },
  { key: SETTING_KEYS.TEMPLATE_KUITANSI, label: 'Template Kuitansi (Google Docs)', category: 'Template Surat', match: /template.*kuitansi/i, legacyRow: 4 },
  { key: SETTING_KEYS.TEMPLATE_HAK_CIPTA, label: 'Template Surat Pernyataan Hak Cipta (Google Docs)', category: 'Template Surat', match: /template.*hak\s*cipta/i, legacyRow: 5 },
  { key: SETTING_KEYS.FOLDER_LOA, label: 'Folder Hasil Generate LoA (Google Drive)', category: 'Folder Drive', match: /folder.*loa/i, legacyRow: 6, defaultFolderName: 'ELEMENTAR - Hasil Generate LoA' },
  { key: SETTING_KEYS.FOLDER_INVOICE, label: 'Folder Hasil Generate Invoice (Google Drive)', category: 'Folder Drive', match: /folder.*invoice/i, legacyRow: 7, defaultFolderName: 'ELEMENTAR - Hasil Generate Invoice' },
  { key: SETTING_KEYS.FOLDER_KUITANSI, label: 'Folder Hasil Generate Kuitansi (Google Drive)', category: 'Folder Drive', match: /folder.*kuitansi/i, legacyRow: 8, defaultFolderName: 'ELEMENTAR - Hasil Generate Kuitansi' },
  { key: SETTING_KEYS.FOLDER_BUKTI_BAYAR, label: 'Folder Upload Bukti Pembayaran (Google Drive)', category: 'Folder Drive', match: /folder.*bukti\s*pembayaran/i, legacyRow: 9, defaultFolderName: 'ELEMENTAR - Bukti Pembayaran' },
  { key: SETTING_KEYS.FOLDER_HAK_CIPTA, label: 'Folder Upload Surat Pernyataan Hak Cipta (Google Drive)', category: 'Folder Drive', match: /folder.*hak\s*cipta/i, legacyRow: 10, defaultFolderName: 'ELEMENTAR - Surat Pernyataan Hak Cipta' },
  { key: SETTING_KEYS.FOLDER_BACKUP, label: 'Folder Backup Database (Google Drive)', category: 'Folder Drive', match: /folder.*backup/i, defaultFolderName: 'ELEMENTAR - Backup Database' },
  { key: SETTING_KEYS.PUBLIC_PORTAL_URL, label: 'URL Web Portal Publik (Link Verifikasi & QR)', category: 'Konfigurasi', match: /url.*portal\s*publik/i, defaultValue: '' },
  { key: SETTING_KEYS.WEBAPP_FORM_URL, label: 'URL Web App Form (Apps Script)', category: 'Konfigurasi', match: /url.*web\s*app\s*form/i, legacyRow: 11 },
  { key: SETTING_KEYS.WEBAPP_ADMIN_URL, label: 'URL Dashboard Admin', category: 'Konfigurasi', match: /url.*dashboard\s*admin/i, legacyRow: 12 },
  { key: SETTING_KEYS.JOURNAL_NAME, label: 'Nama Jurnal', category: 'Branding & Tema', match: /^nama jurnal$/i, defaultValue: 'ELEMENTAR' },
  { key: SETTING_KEYS.JOURNAL_SUBTITLE, label: 'Subjudul / Deskripsi Jurnal', category: 'Branding & Tema', match: /subjudul.*jurnal/i, defaultValue: 'Jurnal Pendidikan Dasar' },
  { key: SETTING_KEYS.LOGO_SOURCE, label: 'Logo Jurnal (ID Drive / URL Gambar)', category: 'Branding & Tema', match: /^logo jurnal/i, defaultValue: '1kolbVPanwZqs1vAMhFGR0fxwu1YsbFjb' },
  { key: SETTING_KEYS.THEME_PRIMARY, label: 'Warna Utama Tema (Hex)', category: 'Branding & Tema', match: /warna utama/i, defaultValue: '#17365D' },
  { key: SETTING_KEYS.THEME_ACCENT, label: 'Warna Aksen / Tombol (Hex)', category: 'Branding & Tema', match: /warna aksen/i, defaultValue: '#2368D8' },
  { key: SETTING_KEYS.THEME_SECONDARY, label: 'Warna Sekunder / Sorotan (Hex)', category: 'Branding & Tema', match: /warna sekunder/i, defaultValue: '#087F8C' }
];

const KNOWN_MERGE_TOKENS = [
  '{{Nomor Surat}}', '{{Nomor Surat Lengkap}}', '{{Nomor Surat LoA}}', '{{Nomor Surat Invoice}}', '{{Nomor Surat Kuitansi}}',
  '{{Nomor Invoice}}', '{{Nomor Kuitansi}}', '{{NomorSurat}}', '{{Penulis}}', '{{Corresponding Author}}',
  '{{Asal Institusi}}', '{{JUDUL ARTIKEL}}', '{{Volume}}', '{{Issue}}', '{{Bulan Terbit}}', '{{Tahun Terbit}}',
  '{{Nominal Yang Dibayarkan}}', '{{Terbilang}}', '{{Nomor Registrasi}}', '{{Email}}',
  '{{Tanggal Surat}}', '{{Bulan Surat}}', '{{Tahun Surat}}', '{{Tanggal, Bulan, Tahun Surat}}', '{{QR Code}}'
];

/* ROUTER */
function doGet(e) {
  const p = (e && e.parameter) ? e.parameter : {};
  const page = String(p.page || '').toLowerCase();
  const branding = getBrandingConfig_();
  if (page === 'admin') {
    const t = HtmlService.createTemplateFromFile('admin');
    t.logoDataUri = branding.logoDataUri;
    return t.evaluate().setTitle('Dashboard Admin | ' + branding.journalName).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  if (p.v) {
    const shortStatus = resolveShortStatus_(p.v);
    const html = shortStatus
      ? renderPublicStatusPage_(shortStatus.type, shortStatus.reg, shortStatus.token)
      : statusPageHtml_({ heading: 'Tautan verifikasi tidak ditemukan', description: 'Tautan verifikasi tidak valid atau sudah tidak tersedia.', status: 'Tautan tidak valid', tone: 'rejected' });
    return HtmlService.createHtmlOutput(html).setTitle('Verifikasi Dokumen | ' + branding.journalName).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  if (page === 'status') {
    return HtmlService.createHtmlOutput(renderPublicStatusPage_(p.type, p.reg, p.token))
      .setTitle('Verifikasi Dokumen | ' + branding.journalName).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  const t = HtmlService.createTemplateFromFile('index');
  t.logoDataUri = branding.logoDataUri;
  t.copyrightTemplateUrl = normalizeDocsTemplateUrl_(getSettingValue_(SETTING_KEYS.TEMPLATE_HAK_CIPTA));
  t.webAppUrl = getSettingValue_(SETTING_KEYS.WEBAPP_FORM_URL) || '';
  return t.evaluate().setTitle('Form Bukti Pembayaran Artikel | ' + branding.journalName).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();
    let data = null;

    if (action === 'ping') data = { status: 'ok', timestamp: new Date().toISOString() };
    else if (action === 'getPublicFormConfig') data = getPublicFormConfig();
    else if (action === 'getPublicVerificationStatus') data = getPublicVerificationStatus(body.v, body.type, body.reg, body.token);
    else if (action === 'getSubmissionProgress') data = getSubmissionProgress(body.progressId);
    else if (action === 'submitApplication') data = submitApplication(body.payload);

    else if (action === 'adminLogin') data = adminLogin(body.password, body.username);
    else if (action === 'adminLogout') data = adminLogout(body.token);
    else if (action === 'adminGetDashboard') data = adminGetDashboard(body.token, body.searchText || '');
    else if (action === 'adminGetProcessProgress') data = getAdminProcessProgress(body.token, body.progressId);

    // Aksi verifikasi cepat (simpan & antri latar belakang)
    else if (action === 'adminQueueVerification') data = adminQueueVerification(body.token, body.registration, body.actions, body.updates);
    else if (action === 'adminProcessQueueRow') data = adminProcessQueueRow(body.token, body.registration);
    // Kompatibilitas aksi langsung
    else if (action === 'adminIssueLoA') data = adminIssueLoA(body.token, body.registration, body.updates, body.progressId);
    else if (action === 'adminSendInvoice') data = adminSendInvoice(body.token, body.registration, body.progressId);
    else if (action === 'adminSendReceipt') data = adminSendReceipt(body.token, body.registration, body.progressId);
    else if (action === 'adminExecuteAll') data = adminExecuteAll(body.token, body.registration, body.updates, body.progressId);

    // Superadmin: Kelola Pengguna
    else if (action === 'adminListUsers') data = adminListUsers(body.token);
    else if (action === 'adminCreateUser') data = adminCreateUser(body.token, body.user);
    else if (action === 'adminUpdateUser') data = adminUpdateUser(body.token, body.userId, body.updates);
    else if (action === 'adminDeleteUser') data = adminDeleteUser(body.token, body.userId);
    else if (action === 'adminImportUsers') data = adminImportUsers(body.token, body.users);

    // Superadmin: Pengaturan Dinamis Template Surat & Folder Drive
    else if (action === 'adminGetSettings') data = adminGetSettings(body.token);
    else if (action === 'adminSaveSetting') data = adminSaveSetting(body.token, body.setting);
    else if (action === 'adminUploadTemplateFile') data = adminUploadTemplateFile(body.token, body.key, body.label, body.category, body.file);
    else if (action === 'adminCreateDriveFolder') data = adminCreateDriveFolder(body.token, body.key, body.label, body.folderName);
    else if (action === 'adminScanTemplateMerge') data = adminScanTemplateMerge(body.token, body.key);
    else if (action === 'adminDeleteSetting') data = adminDeleteSetting(body.token, body.key);

    // Superadmin: Branding & Tema Global
    else if (action === 'adminGetBranding') data = adminGetBranding(body.token);
    else if (action === 'adminSaveBranding') data = adminSaveBranding(body.token, body.branding);
    else if (action === 'adminUploadLogoFile') data = adminUploadLogoFile(body.token, body.file);

    // Superadmin: Backup & Restore Database
    else if (action === 'adminListBackups') data = adminListBackups(body.token);
    else if (action === 'adminCreateBackup') data = adminCreateBackup(body.token, body.options);
    else if (action === 'adminCreateSpreadsheetCopy') data = adminCreateSpreadsheetCopy(body.token);
    else if (action === 'adminRestoreBackup') data = adminRestoreBackup(body.token, body.payload);
    else throw new Error('Action tidak dikenal: ' + action);

    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: errorMessage_(err) });
  }
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/* SETUP */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Sistem ELEMENTAR')
    .addItem('1. Ambil URL dari Web App Aktif', 'useActiveWebAppUrl')
    .addItem('2. Edit URL Web App (WEBAPP_FORM_URL)', 'editWebAppUrls')
    .addSeparator()
    .addItem('3. Setup / Perbarui Sistem (Mode Dinamis)', 'setupLoASystem')
    .addItem('4. Scan Mail Merge Semua Template', 'scanAllTemplateMergeFields')
    .addItem('5. Cek Folder Drive', 'checkSystemFolders')
    .addItem('6. Otorisasi Layanan', 'authorizeSystemServices')
    .addItem('7. Jalankan Antrian / Kolom Kosong', 'executeMissingOutputs')
    .addSeparator()
    .addItem('Atur / Ganti Password Superadmin', 'setAdminPassword')
    .addItem('Buka Dashboard Admin', 'openAdminDashboard')
    .addToUi();
}

function useActiveWebAppUrl() {
  const ss = getSpreadsheet_();
  const activeUrl = ScriptApp.getService().getUrl();
  if (!activeUrl) { ss.toast('Web App aktif belum ditemukan. Deploy terlebih dahulu melalui Deploy > Manage deployments.', 'Sistem ELEMENTAR', 8); return; }
  saveWebAppUrl_(activeUrl);
  ss.toast('URL Web App aktif disimpan ke WEBAPP_FORM_URL dan WEBAPP_ADMIN_URL.', 'Sistem ELEMENTAR', 8);
}

function editWebAppUrls() {
  const ss = getSpreadsheet_();
  const settings = ss.getSheetByName(CFG.SETTINGS_SHEET);
  if (!settings) throw new Error('Sheet Template dan Simpan Data belum ditemukan. Jalankan setupLoASystem() terlebih dahulu.');
  ensureDynamicSettingsSheet_(settings);
  const row = findSettingRowByKey_(settings, SETTING_KEYS.WEBAPP_FORM_URL);
  ss.setActiveSheet(settings);
  if (row) settings.getRange(row, 4).activate();
  ss.toast('Tempel URL Web App terbaru pada kolom Nilai / Link di baris WEBAPP_FORM_URL.', 'Sistem ELEMENTAR', 10);
}

function updateWebAppUrl(webAppUrl) {
  const raw = String(webAppUrl || '').trim();
  const base = raw.split(/[?#]/)[0].replace(/\/+$/, '');
  if (!isValidAppsScriptWebAppUrl_(base)) throw new Error('URL tidak valid. Tempel URL deployment Web App Google Apps Script yang berakhiran /exec.');
  saveWebAppUrl_(base);
  return 'URL Web App berhasil disimpan.';
}

function saveWebAppUrl_(baseUrl) {
  const base = String(baseUrl || '').trim().split(/[?#]/)[0].replace(/\/+$/, '');
  if (!isValidAppsScriptWebAppUrl_(base)) throw new Error('URL Web App tidak valid.');
  const settings = getSpreadsheet_().getSheetByName(CFG.SETTINGS_SHEET);
  if (!settings) throw new Error('Sheet Template dan Simpan Data belum ditemukan.');
  ensureDynamicSettingsSheet_(settings);
  const adminUrl = base + '?page=admin';
  upsertSettingRow_(settings, { key: SETTING_KEYS.WEBAPP_FORM_URL, label: 'URL Web App Form', category: 'Konfigurasi', value: base });
  upsertSettingRow_(settings, { key: SETTING_KEYS.WEBAPP_ADMIN_URL, label: 'URL Dashboard Admin', category: 'Konfigurasi', value: adminUrl });
  getSpreadsheet_().toast('URL Web App disimpan ke Template dan Simpan Data.', 'Sistem ELEMENTAR', 5);
}

function isValidAppsScriptWebAppUrl_(url) {
  return /^https:\/\/script\.google\.com\/(?:macros\/s\/[^/?#]+|a\/macros\/[^/?#]+\/s\/[^/?#]+)\/exec(?:\?[^#]*)?$/i.test(String(url || '').trim());
}

function openAdminDashboard() {
  const ss = getSpreadsheet_(), settings = ss.getSheetByName(CFG.SETTINGS_SHEET);
  if (!settings) { ss.toast('Sheet Template dan Simpan Data belum ditemukan.', 'Sistem ELEMENTAR', 7); return; }
  const url = getSettingValue_(SETTING_KEYS.WEBAPP_ADMIN_URL);
  ss.setActiveSheet(settings);
  const row = findSettingRowByKey_(settings, SETTING_KEYS.WEBAPP_ADMIN_URL);
  if (row) settings.getRange(row, 4).activate();
  if (!url) ss.toast('URL Dashboard Admin belum tersedia. Jalankan Ambil URL dari Web App Aktif.', 'Sistem ELEMENTAR', 8);
  else ss.toast('URL Dashboard Admin tersedia pada baris WEBAPP_ADMIN_URL.', 'Sistem ELEMENTAR', 8);
}

function checkSystemFolders() {
  const ss = getSpreadsheet_();
  const checks = [
    [SETTING_KEYS.FOLDER_LOA, 'Hasil Generate LoA'],
    [SETTING_KEYS.FOLDER_INVOICE, 'Hasil Generate Invoice'],
    [SETTING_KEYS.FOLDER_KUITANSI, 'Hasil Generate Kuitansi'],
    [SETTING_KEYS.FOLDER_BUKTI_BAYAR, 'Upload Bukti Pembayaran'],
    [SETTING_KEYS.FOLDER_HAK_CIPTA, 'Upload Surat Pernyataan Hak Cipta']
  ];
  const lines = checks.map(item => {
    try { const folder = getFolderFromSetting_(item[0]); return item[1] + ': OK (' + folder.getName() + ')'; }
    catch (err) { return item[1] + ': ERROR (' + errorMessage_(err) + ')'; }
  });
  ss.toast(lines.join(' | '), 'Pemeriksaan Folder Drive', 10);
}

function authorizeSystemServices() {
  const ss = getSpreadsheet_();
  DriveApp.getRootFolder().getName(); MailApp.getRemainingDailyQuota();
  [SETTING_KEYS.TEMPLATE_LOA, SETTING_KEYS.TEMPLATE_INVOICE, SETTING_KEYS.TEMPLATE_KUITANSI, SETTING_KEYS.TEMPLATE_HAK_CIPTA].forEach(key => {
    const id = extractDriveId_(getSettingValue_(key));
    if (id) DocumentApp.openById(id).getBody().getText();
  });
  try { UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=24x24&data=ELEMENTAR', { muteHttpExceptions: true }); } catch (err) {}
  ss.toast('Pemeriksaan izin layanan selesai.', 'Sistem ELEMENTAR', 8);
}

function scanAllTemplateMergeFields() {
  const ss = getSpreadsheet_(), sheet = ss.getSheetByName(CFG.SETTINGS_SHEET);
  if (!sheet) return;
  ensureDynamicSettingsSheet_(sheet);
  const entries = readAllSettings_(sheet);
  entries.forEach(entry => {
    if (entry.category === 'Template Surat' && entry.driveId) {
      try {
        const scan = inspectTemplateDocument_(entry.driveId);
        upsertSettingRow_(sheet, {
          key: entry.key,
          mergeTokens: scan.tokens.join(', '),
          status: scan.warnings.length ? 'Perlu Cek: ' + scan.warnings.join('; ') : 'Siap (' + scan.tokens.length + ' field)'
        });
      } catch (err) {
        upsertSettingRow_(sheet, { key: entry.key, status: 'Error: ' + errorMessage_(err) });
      }
    }
  });
  ss.toast('Scan placeholder Mail Merge selesai untuk seluruh template.', 'Sistem ELEMENTAR', 8);
}

function setupLoASystem() {
  const ss = getSpreadsheet_();
  try { ss.setSpreadsheetLocale('id_ID'); ss.setSpreadsheetTimeZone(CFG.TIME_ZONE); } catch (err) {}
  const form = getOrCreateSheet_(ss, CFG.FORM_SHEET);
  const authors = getOrCreateSheet_(ss, CFG.AUTHORS_SHEET);
  const numbers = getOrCreateSheet_(ss, CFG.NUMBERS_SHEET);
  const settings = getOrCreateSheet_(ss, CFG.SETTINGS_SHEET);
  const email = getOrCreateSheet_(ss, CFG.EMAIL_SHEET);
  const users = getOrCreateSheet_(ss, CFG.USERS_SHEET);

  setupFormSheet_(form);
  setupAuthorsSheet_(authors);
  setupNumberSheet_(numbers);
  setupSettingsSheet_(settings);
  setupEmailSheet_(email);
  setupUsersSheet_(users);
  syncExistingIssuedDocumentsToNumberSheet_();
  installEditTrigger_(ss);
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', CFG.SPREADSHEET_ID);
  ss.setActiveSheet(form);
  ss.toast('Setup dinamis ELEMENTAR selesai. Template, Folder, Akun Pengguna, dan Email siap digunakan.', 'Sistem ELEMENTAR', 10);
}

/* DYNAMIC COLUMN HELPERS */
function normalizeHeaderKey_(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function getHeaderColumnMap_(sheet, headerRow) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const headers = sheet.getRange(headerRow, 1, 1, lastCol).getDisplayValues()[0];
  const map = {};
  headers.forEach((h, i) => {
    const raw = String(h || '').trim();
    const norm = normalizeHeaderKey_(raw);
    if (norm && !map[norm]) map[norm] = i + 1;
  });
  return { headers: headers, byName: map, lastCol: lastCol };
}

function getFormColMap_(sheet) {
  const info = getHeaderColumnMap_(sheet, CFG.HEADER_ROW);
  const b = info.byName;
  const pick = (names, fallback) => {
    for (let i = 0; i < names.length; i++) {
      const col = b[normalizeHeaderKey_(names[i])];
      if (col) return col;
    }
    return fallback || 0;
  };
  return {
    lastCol: info.lastCol,
    headers: info.headers,
    byName: b,
    TIMESTAMP: pick(['Timestamp'], 1),
    EMAIL: pick(['Email'], 2),
    TITLE: pick(['Judul Artikel'], 3),
    AMOUNT: pick(['Nominal Yang Dibayarkan', 'Nominal yang Dibayarkan'], 4),
    PAYMENT: pick(['Bukti Pembayaran'], 5),
    COPYRIGHT: pick(['Upload Surat Pernyataan Hak Cipta', 'Surat Pernyataan Hak Cipta'], 6),
    REGISTRATION: pick(['Nomor Registrasi'], 7),
    VOLUME: pick(['Volume'], 8),
    ISSUE: pick(['Issue'], 9),
    PUBLICATION_MONTH: pick(['Bulan Terbit'], 10),
    PUBLICATION_YEAR: pick(['Tahun Terbit'], 11),
    LEGACY_LETTER_NUMBER: pick(['Nomor Surat'], 12),
    LETTER_DAY: pick(['Tanggal Surat'], 13),
    LETTER_MONTH_ROMAN: pick(['Bulan Surat'], 14),
    LETTER_YEAR: pick(['Tahun Surat'], 15),
    LETTER_DATE_LONG: pick(['Tanggal, Bulan, Tahun Surat'], 16),
    LOA_NUMBER: pick(['Nomor Surat LoA'], 17),
    VERIFICATION: pick(['Status Verifikasi'], 18),
    LOA_STATUS: pick(['Status LoA'], 19),
    LOA_STATUS_URL: pick(['Link Sistem Tampilan LoA'], 20),
    LOA_QR: pick(['QR Code LoA', 'Barcode LoA'], 0),
    LOA_PDF_URL: pick(['Link PDF LoA'], 21),
    LOA_EMAIL_STATUS: pick(['Status Email LoA'], 22),
    INVOICE_NUMBER: pick(['Nomor Surat Invoice'], 23),
    INVOICE_ACTION: pick(['Aksi Invoice'], 24),
    INVOICE_STATUS: pick(['Status Invoice'], 25),
    INVOICE_STATUS_URL: pick(['Link Sistem Tampilan Invoice'], 26),
    INVOICE_QR: pick(['QR Code Invoice', 'Barcode Invoice'], 0),
    INVOICE_PDF_URL: pick(['Link PDF Invoice'], 27),
    INVOICE_EMAIL_STATUS: pick(['Status Email Invoice'], 28),
    RECEIPT_NUMBER: pick(['Nomor Surat Kuitansi'], 29),
    RECEIPT_ACTION: pick(['Aksi Kuitansi'], 30),
    RECEIPT_STATUS: pick(['Status Kuitansi'], 31),
    RECEIPT_STATUS_URL: pick(['Link Sistem Tampilan Kuitansi'], 32),
    RECEIPT_QR: pick(['QR Code Kuitansi', 'Barcode Kuitansi'], 0),
    RECEIPT_PDF_URL: pick(['Link PDF Kuitansi'], 33),
    RECEIPT_EMAIL_STATUS: pick(['Status Email Kuitansi'], 34),
    VERIFIED_BY: pick(['Diverifikasi Oleh'], 0)
  };
}

function getNumberColMap_(sheet) {
  const info = getHeaderColumnMap_(sheet, CFG.NUMBER_HEADER_ROW);
  const b = info.byName;
  const pick = (names, fallback) => {
    for (let i = 0; i < names.length; i++) {
      const col = b[normalizeHeaderKey_(names[i])];
      if (col) return col;
    }
    return fallback;
  };
  return {
    lastCol: Math.max(6, info.lastCol),
    SERIAL: pick(['Nomor'], 1),
    SEQ: pick(['NomorSurat', 'Nomor Surat'], 2),
    FULL: pick(['Nomor Surat Lengkap'], 3),
    TYPE: pick(['Jenis Surat'], 4),
    FILE_NAME: pick(['Nama File'], 5),
    PDF_URL: pick(['Link Surat PDF'], 6)
  };
}

function getAuthorColMap_(sheet) {
  const info = getHeaderColumnMap_(sheet, CFG.HEADER_ROW);
  const b = info.byName;
  const pick = (names, fallback) => {
    for (let i = 0; i < names.length; i++) {
      const col = b[normalizeHeaderKey_(names[i])];
      if (col) return col;
    }
    return fallback;
  };
  return {
    lastCol: Math.max(5, info.lastCol),
    NO: pick(['Nomor'], 1),
    NAME: pick(['Nama Penulis'], 2),
    INSTITUTION: pick(['Asal Institusi'], 3),
    CORRESPONDING: pick(['Corresponding'], 4),
    REGISTRATION: pick(['Nomor Registrasi'], 5)
  };
}

function getUserColMap_(sheet) {
  const info = getHeaderColumnMap_(sheet, CFG.USER_HEADER_ROW);
  const b = info.byName;
  const pick = (names, fallback) => {
    for (let i = 0; i < names.length; i++) {
      const col = b[normalizeHeaderKey_(names[i])];
      if (col) return col;
    }
    return fallback;
  };
  return {
    lastCol: Math.max(9, info.lastCol),
    ID: pick(['ID'], 1),
    USERNAME: pick(['Username', 'Email'], 2),
    NAME: pick(['Nama Lengkap', 'Nama'], 3),
    ROLE: pick(['Role'], 4),
    STATUS: pick(['Status'], 5),
    SALT: pick(['Salt'], 6),
    HASH: pick(['PasswordHash'], 7),
    CREATED_BY: pick(['Dibuat Oleh'], 8),
    LAST_LOGIN: pick(['Terakhir Login'], 9)
  };
}

/* SHEET SETUP & MIGRATION */
function setupFormSheet_(sheet) {
  // Jika sheet masih kosong, inisialisasi header standar. Jika sudah berjalan, pertahankan data dan sisipkan kolom QR jika belum ada.
  const hasHeaders = sheet.getLastRow() >= CFG.HEADER_ROW && String(sheet.getRange(CFG.HEADER_ROW, 1).getDisplayValue() || '').trim() !== '';
  if (!hasHeaders) {
    if (sheet.getMaxColumns() < DEFAULT_FORM_HEADERS.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), DEFAULT_FORM_HEADERS.length - sheet.getMaxColumns());
    const groups = [
      { s: 1, e: 7, t: 'DIISI OLEH USER', c: '#17365D' },
      { s: 8, e: 16, t: 'DATA ADMINISTRASI & TANGGAL SURAT', c: '#176B75' },
      { s: 17, e: 23, t: 'PENERBITAN LoA', c: '#2368D8' },
      { s: 24, e: 30, t: 'PENERBITAN INVOICE', c: '#9A6414' },
      { s: 31, e: 37, t: 'PENERBITAN KUITANSI', c: '#6B4CA5' }
    ];
    sheet.getRange(1, 1, 1, DEFAULT_FORM_HEADERS.length).breakApart();
    groups.forEach(g => sheet.getRange(1, g.s, 1, g.e - g.s + 1).merge().setValue(g.t).setBackground(g.c).setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center'));
    sheet.getRange(CFG.HEADER_ROW, 1, 1, DEFAULT_FORM_HEADERS.length).setValues([DEFAULT_FORM_HEADERS]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle').setHorizontalAlignment('center');
  } else {
    ensureQrColumnsInFormSheet_(sheet);
  }
  const C = getFormColMap_(sheet);
  sheet.setFrozenRows(CFG.HEADER_ROW);
  const n = Math.max(sheet.getMaxRows(), 1000) - 2;
  if (C.TIMESTAMP) sheet.getRange(3, C.TIMESTAMP, n, 1).setNumberFormat('dd mmm yyyy hh:mm');
  if (C.AMOUNT) sheet.getRange(3, C.AMOUNT, n, 1).setNumberFormat('"Rp" #,##0');
  [C.LEGACY_LETTER_NUMBER, C.LOA_NUMBER, C.INVOICE_NUMBER, C.RECEIPT_NUMBER].filter(Boolean).forEach(c => sheet.getRange(3, c, n, 1).setNumberFormat('@'));
  if (C.LETTER_DAY) sheet.getRange(3, C.LETTER_DAY, n, 1).setNumberFormat('00');
  if (C.LETTER_YEAR) sheet.getRange(3, C.LETTER_YEAR, n, 1).setNumberFormat('0');
  if (C.LETTER_DATE_LONG) sheet.getRange(3, C.LETTER_DATE_LONG, n, 1).setNumberFormat('@');
  const vRule = SpreadsheetApp.newDataValidation().requireValueInList(['Diterima'], true).setAllowInvalid(false).build();
  const actionRule = SpreadsheetApp.newDataValidation().requireValueInList(['Kirim'], true).setAllowInvalid(false).build();
  const monthRule = SpreadsheetApp.newDataValidation().requireValueInList(PUBLICATION_MONTHS_ID, true).setAllowInvalid(false).build();
  if (C.PUBLICATION_MONTH) sheet.getRange(3, C.PUBLICATION_MONTH, n, 1).setDataValidation(monthRule);
  if (C.VERIFICATION) sheet.getRange(3, C.VERIFICATION, n, 1).setDataValidation(vRule);
  [C.INVOICE_ACTION, C.RECEIPT_ACTION].filter(Boolean).forEach(c => sheet.getRange(3, c, n, 1).setDataValidation(actionRule));
  syncExistingQrFormulasInFormSheet_(sheet);
  syncStatusHighlights_(sheet);
}

function ensureQrColumnsAndRefreshMap_(sheet) {
  let C = getFormColMap_(sheet);
  if (C.LOA_QR && C.INVOICE_QR && C.RECEIPT_QR) return C;
  ensureQrColumnsInFormSheet_(sheet);
  SpreadsheetApp.flush();
  return getFormColMap_(sheet);
}

function ensureQrColumnsInFormSheet_(sheet) {
  const specs = [
    { targetKey: 'LOA_QR', afterKey: 'LOA_STATUS_URL', header: 'QR Code LoA' },
    { targetKey: 'INVOICE_QR', afterKey: 'INVOICE_STATUS_URL', header: 'QR Code Invoice' },
    { targetKey: 'RECEIPT_QR', afterKey: 'RECEIPT_STATUS_URL', header: 'QR Code Kuitansi' }
  ];
  specs.forEach(spec => {
    const C = getFormColMap_(sheet);
    if (C[spec.targetKey]) return;
    const afterCol = C[spec.afterKey];
    if (!afterCol) return;
    sheet.insertColumnAfter(afterCol);
    const newCol = afterCol + 1;
    try {
      const topLeft = sheet.getRange(1, afterCol);
      const topNew = sheet.getRange(1, newCol);
      if (!topNew.isPartOfMerge()) {
        topNew.setBackground(topLeft.getBackground() || '#17365D').setFontColor('#FFFFFF').setFontWeight('bold');
      }
    } catch (err) {}
    const headerCell = sheet.getRange(CFG.HEADER_ROW, newCol);
    headerCell.setValue(spec.header)
      .setBackground('#EAF0F7')
      .setFontColor('#17365D')
      .setFontWeight('bold')
      .setWrap(true)
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('center');
    const maxDataRows = Math.max(1, sheet.getMaxRows() - CFG.HEADER_ROW);
    sheet.getRange(CFG.DATA_START_ROW, newCol, maxDataRows, 1).clearDataValidations().setHorizontalAlignment('center').setVerticalAlignment('middle');
    sheet.setColumnWidth(newCol, 110);
  });
}

function syncExistingQrFormulasInFormSheet_(sheet) {
  const last = sheet.getLastRow();
  if (last < CFG.DATA_START_ROW) return;
  const C = ensureQrColumnsAndRefreshMap_(sheet);
  for (let row = CFG.DATA_START_ROW; row <= last; row++) {
    const reg = String(sheet.getRange(row, C.REGISTRATION).getDisplayValue() || '').trim();
    const items = [
      { type: 'loa', statusCol: C.LOA_STATUS, doneText: 'LoA Terbit', label: 'Lihat LoA', linkCol: C.LOA_STATUS_URL, qrCol: C.LOA_QR },
      { type: 'invoice', statusCol: C.INVOICE_STATUS, doneText: 'Invoice Terbit', label: 'Lihat Invoice', linkCol: C.INVOICE_STATUS_URL, qrCol: C.INVOICE_QR },
      { type: 'receipt', statusCol: C.RECEIPT_STATUS, doneText: 'Kuitansi Terbit', label: 'Lihat Kuitansi', linkCol: C.RECEIPT_STATUS_URL, qrCol: C.RECEIPT_QR }
    ];
    items.forEach(it => {
      if (!it.linkCol || !it.qrCol) return;
      let url = getCellLink_(sheet, row, it.linkCol);
      const statusVal = it.statusCol ? String(sheet.getRange(row, it.statusCol).getDisplayValue() || '').trim() : '';
      if (!url && reg && statusVal === it.doneText) {
        const token = getOrCreateQrToken_(it.type, reg);
        url = buildStatusUrl_(it.type, reg, token);
        setStatusLinkCell_(sheet, row, it.linkCol, it.label, url);
      }
      if (url && !String(sheet.getRange(row, it.qrCol).getFormula() || '').trim()) {
        setQrFormulaCell_(sheet, row, it.qrCol, url);
      }
    });
  }
}

function setupAuthorsSheet_(sheet) {
  const hasHeaders = sheet.getLastRow() >= 2 && String(sheet.getRange(2, 2).getDisplayValue() || '').trim() !== '';
  if (!hasHeaders) {
    sheet.getRange('A1:E1').breakApart();
    sheet.getRange('A1:E1').merge().setValue('DATABASE NAMA PENULIS ELEMENTAR').setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
    sheet.getRange(2, 1, 1, AUTHOR_HEADERS.length).setValues([AUTHOR_HEADERS]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
    sheet.setFrozenRows(2); [80, 280, 280, 130, 180].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  }
}

function setupUsersSheet_(sheet) {
  const headerA1 = String(sheet.getRange(1, 1).getDisplayValue() || '').trim();
  if (headerA1 !== 'ID') {
    if (sheet.getMaxColumns() < USER_HEADERS.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), USER_HEADERS.length - sheet.getMaxColumns());
    sheet.getRange(1, 1, 1, USER_HEADERS.length).setValues([USER_HEADERS]).setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
    sheet.setFrozenRows(1);
    [120, 220, 220, 130, 110, 160, 220, 160, 180].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
    const roleRule = SpreadsheetApp.newDataValidation().requireValueInList(['Superadmin', 'Verifikator'], true).setAllowInvalid(false).build();
    const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(['Aktif', 'Nonaktif'], true).setAllowInvalid(false).build();
    const n = Math.max(sheet.getMaxRows(), 200) - 1;
    sheet.getRange(2, 4, n, 1).setDataValidation(roleRule);
    sheet.getRange(2, 5, n, 1).setDataValidation(statusRule);
  }
  ensureMasterSuperadminInUsersSheet_(sheet);
}

function ensureMasterSuperadminInUsersSheet_(sheet) {
  sheet = sheet || getSpreadsheet_().getSheetByName(CFG.USERS_SHEET);
  if (!sheet) return;
  const U = getUserColMap_(sheet);
  const props = PropertiesService.getScriptProperties();
  const salt = props.getProperty('ADMIN_PASSWORD_SALT') || '';
  const hash = props.getProperty('ADMIN_PASSWORD_HASH') || '';
  const last = sheet.getLastRow();

  let masterRow = 0;
  if (last >= CFG.USER_DATA_START_ROW) {
    const rows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, last - CFG.USER_DATA_START_ROW + 1, U.lastCol).getDisplayValues();
    for (let i = 0; i < rows.length; i++) {
      const uname = String(rows[i][U.USERNAME - 1] || '').trim().toLowerCase();
      const uid = String(rows[i][U.ID - 1] || '').trim();
      if (uname === 'superadmin' || uid === 'MASTER') {
        masterRow = CFG.USER_DATA_START_ROW + i;
        break;
      }
    }
  }

  if (!masterRow) {
    const row = Math.max(CFG.USER_DATA_START_ROW, sheet.getLastRow() + 1);
    const line = new Array(U.lastCol).fill('');
    line[U.ID - 1] = 'MASTER';
    line[U.USERNAME - 1] = 'superadmin';
    line[U.NAME - 1] = 'Superadmin Utama';
    line[U.ROLE - 1] = 'Superadmin';
    line[U.STATUS - 1] = 'Aktif';
    line[U.SALT - 1] = salt;
    line[U.HASH - 1] = hash;
    line[U.CREATED_BY - 1] = 'System';
    line[U.LAST_LOGIN - 1] = '-';
    sheet.getRange(row, 1, 1, U.lastCol).setValues([line]);
  } else {
    sheet.getRange(masterRow, U.ROLE).setValue('Superadmin');
    sheet.getRange(masterRow, U.STATUS).setValue('Aktif');
    if (salt && hash && !String(sheet.getRange(masterRow, U.HASH).getDisplayValue() || '').trim()) {
      sheet.getRange(masterRow, U.SALT).setValue(salt);
      sheet.getRange(masterRow, U.HASH).setValue(hash);
    }
  }
}

function setupSettingsSheet_(sheet) {
  ensureDynamicSettingsSheet_(sheet);
  seedMissingDefaultSettings_(sheet);
  DEFAULT_SETTINGS_SCHEMA.forEach(item => {
    if (!item.defaultFolderName) return;
    const existing = getSettingValue_(item.key);
    if (!existing) {
      const folder = DriveApp.createFolder(item.defaultFolderName);
      upsertSettingRow_(sheet, { key: item.key, label: item.label, category: item.category, value: folder.getUrl(), driveId: folder.getId(), status: 'Aktif' });
    }
  });
  scanAllTemplateMergeFields();
}

function seedMissingDefaultSettings_(sheet) {
  sheet = sheet || getSettingsSheetReady_();
  const entries = readAllSettings_(sheet);
  const byKey = {};
  entries.forEach(e => { byKey[e.key] = true; });
  DEFAULT_SETTINGS_SCHEMA.forEach(item => {
    if (byKey[item.key]) return;
    const defVal = item.defaultValue || '';
    upsertSettingRow_(sheet, {
      key: item.key,
      label: item.label,
      category: item.category,
      value: defVal,
      driveId: extractDriveId_(defVal),
      status: defVal ? 'Aktif' : 'Belum diisi'
    });
  });
}

function ensureDynamicSettingsSheet_(sheet) {
  const a1 = String(sheet.getRange(1, 1).getDisplayValue() || '').trim();
  if (a1 === 'Kode Key') return;

  // Migrasi aman dari layout 2 kolom lama (PARAMETER SISTEM | NILAI / LINK) tanpa menghilangkan link yang sudah berjalan
  const readLegacyRow = row => {
    const cellLabel = String(sheet.getRange(row, 1).getDisplayValue() || '').trim();
    const cell = sheet.getRange(row, 2), rich = cell.getRichTextValue(), formula = cell.getFormula();
    const match = formula && formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
    const link = (rich && rich.getLinkUrl()) || (match && match[1]) || String(cell.getDisplayValue() || cell.getValue() || '').trim();
    return { label: cellLabel, value: link };
  };

  const legacyRows = [];
  const lastRow = Math.max(12, sheet.getLastRow());
  for (let r = 2; r <= lastRow; r++) {
    const item = readLegacyRow(r);
    if (item.label || item.value) legacyRows.push({ row: r, label: item.label, value: item.value });
  }

  if (sheet.getMaxColumns() < SETTINGS_HEADERS.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), SETTINGS_HEADERS.length - sheet.getMaxColumns());
  }
  sheet.clearContents();
  sheet.clearFormats();
  sheet.getRange(1, 1, 1, SETTINGS_HEADERS.length)
    .setValues([SETTINGS_HEADERS])
    .setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
  sheet.setFrozenRows(1);

  const output = [];
  const seenKeys = {};
  legacyRows.forEach(lr => {
    const matched = DEFAULT_SETTINGS_SCHEMA.find(s => s.match.test(lr.label) || s.legacyRow === lr.row);
    const key = matched ? matched.key : ('CUSTOM_' + String(lr.row));
    seenKeys[key] = true;
    const category = matched ? matched.category : (lr.value.indexOf('/folders/') !== -1 ? 'Folder Drive' : (lr.value.indexOf('/document/') !== -1 ? 'Template Surat' : 'Konfigurasi'));
    const driveId = extractDriveId_(lr.value);
    output.push([key, lr.label || (matched && matched.label) || key, category, lr.value, driveId, '', lr.value ? 'Aktif' : 'Belum diisi', dateTimeId_(new Date())]);
  });

  DEFAULT_SETTINGS_SCHEMA.forEach(s => {
    if (!seenKeys[s.key]) {
      const defVal = s.defaultValue || '';
      output.push([s.key, s.label, s.category, defVal, extractDriveId_(defVal), '', defVal ? 'Aktif' : 'Belum diisi', dateTimeId_(new Date())]);
    }
  });

  if (output.length) {
    sheet.getRange(2, 1, output.length, SETTINGS_HEADERS.length).setValues(output).setVerticalAlignment('middle').setWrap(true);
    for (let i = 0; i < output.length; i++) {
      const val = String(output[i][3] || '');
      if (/^https?:\/\//i.test(val)) {
        sheet.getRange(2 + i, 4).setRichTextValue(makeLinkRichText_(val, val));
      }
    }
  }
  [180, 290, 130, 380, 210, 300, 160, 190].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
}

function setupEmailSheet_(sheet) {
  const hasHeaders = sheet.getLastRow() >= 2 && String(sheet.getRange(2, 2).getDisplayValue() || '').trim() !== '';
  if (!hasHeaders) {
    sheet.getRange('A1:D1').breakApart(); sheet.getRange('A1:D1').merge().setValue('TEMPLATE EMAIL OTOMATIS ELEMENTAR').setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
    sheet.getRange('A2:D2').setValues([['KETERANGAN', 'TEMPLATE LoA', 'TEMPLATE INVOICE', 'TEMPLATE KUITANSI']]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold');
    if (!sheet.getRange('A3').getValue()) sheet.getRange('A3').setValue('Subjek');
    if (!sheet.getRange('A4').getValue()) sheet.getRange('A4').setValue('Isi');
    sheet.setColumnWidth(1, 160);[2, 3, 4].forEach(c => sheet.setColumnWidth(c, 430)); sheet.getRange('B4:D4').setWrap(true).setVerticalAlignment('top'); sheet.setRowHeight(4, 180);
  }
}

function setupNumberSheet_(sheet) {
  migrateNumberSheetLayout_(sheet);
  if (sheet.getMaxColumns() < 6) sheet.insertColumnsAfter(sheet.getMaxColumns(), 6 - sheet.getMaxColumns());
  const firstHeader = String(sheet.getRange(1, 2).getDisplayValue() || '').trim();
  if (!firstHeader) {
    sheet.getRange(1, 1, 1, 6).breakApart();
    sheet.getRange(CFG.NUMBER_HEADER_ROW, 1, 1, NUMBER_HEADERS.length).setValues([NUMBER_HEADERS]).setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
    sheet.setFrozenRows(CFG.NUMBER_HEADER_ROW); [75, 115, 300, 145, 420, 320].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  }
  const N = getNumberColMap_(sheet);
  if (sheet.getLastRow() >= CFG.NUMBER_DATA_START_ROW) {
    const count = sheet.getLastRow() - CFG.NUMBER_DATA_START_ROW + 1;
    sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.SEQ, count, 1).setNumberFormat('@');
    sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.FULL, count, 1).setNumberFormat('@');
    normalizeNumberSheetRecords_(sheet);
    sortNumberSheetRecords_(sheet);
  }
}

function normalizeNumberSheetRecords_(sheet) {
  const last = sheet.getLastRow(); if (last < CFG.NUMBER_DATA_START_ROW) return;
  const N = getNumberColMap_(sheet), count = last - CFG.NUMBER_DATA_START_ROW + 1;
  const rows = sheet.getRange(CFG.NUMBER_DATA_START_ROW, 1, count, N.lastCol).getDisplayValues();
  const sequences = [], fullNumbers = [], types = [];
  rows.forEach(r => {
    const full = normalizeDocumentNumberText_(r[N.FULL - 1] || '');
    const seq = extractSequenceNumber_(full) || extractSequenceNumber_(r[N.SEQ - 1]);
    sequences.push([seq || String(r[N.SEQ - 1] || '')]);
    fullNumbers.push([full || String(r[N.FULL - 1] || '')]);
    types.push([normalizeDocumentType_(r[N.TYPE - 1] || '') || String(r[N.TYPE - 1] || '')]);
  });
  sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.SEQ, count, 1).setNumberFormat('@').setValues(sequences);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.FULL, count, 1).setNumberFormat('@').setValues(fullNumbers);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.TYPE, count, 1).setValues(types);
}

function sortNumberSheetRecords_(sheet) {
  const last = sheet.getLastRow(); if (last < CFG.NUMBER_DATA_START_ROW) return;
  const N = getNumberColMap_(sheet), count = last - CFG.NUMBER_DATA_START_ROW + 1;
  if (count > 1) sheet.getRange(CFG.NUMBER_DATA_START_ROW, 1, count, N.lastCol).sort({ column: N.SEQ, ascending: true });
  const serials = Array.from({ length: count }, (_, i) => [i + 1]);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.SERIAL, count, 1).setValues(serials);
}

function migrateNumberSheetLayout_(sheet) {
  if (sheet.getMaxColumns() < 6) sheet.insertColumnsAfter(sheet.getMaxColumns(), 6 - sheet.getMaxColumns());
  const firstHeader = sheet.getRange(CFG.NUMBER_HEADER_ROW, 1, 1, 6).getDisplayValues()[0].map(v => String(v || '').trim());
  if (firstHeader[1] === 'NomorSurat' && firstHeader[2] === 'Nomor Surat Lengkap') return;
}

/* DYNAMIC SETTINGS ENGINE */
function getSettingsSheetReady_() {
  const ss = getSpreadsheet_();
  const sheet = getOrCreateSheet_(ss, CFG.SETTINGS_SHEET);
  ensureDynamicSettingsSheet_(sheet);
  return sheet;
}

function getSettingsColMap_(sheet) {
  const info = getHeaderColumnMap_(sheet, 1);
  const b = info.byName;
  const pick = (names, fallback) => {
    for (let i = 0; i < names.length; i++) {
      const col = b[normalizeHeaderKey_(names[i])];
      if (col) return col;
    }
    return fallback;
  };
  return {
    lastCol: Math.max(8, info.lastCol),
    KEY: pick(['Kode Key'], 1),
    LABEL: pick(['Nama Parameter'], 2),
    CATEGORY: pick(['Kategori'], 3),
    VALUE: pick(['Nilai / Link'], 4),
    DRIVE_ID: pick(['ID Drive'], 5),
    MERGE_TOKENS: pick(['Placeholder Mail Merge Terbaca'], 6),
    STATUS: pick(['Status'], 7),
    UPDATED_AT: pick(['Terakhir Diubah'], 8)
  };
}

function readAllSettings_(sheet) {
  sheet = sheet || getSettingsSheetReady_();
  const S = getSettingsColMap_(sheet);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const count = last - 1;
  const values = sheet.getRange(2, 1, count, S.lastCol).getDisplayValues();
  const richValues = sheet.getRange(2, S.VALUE, count, 1).getRichTextValues();
  const formulas = sheet.getRange(2, S.VALUE, count, 1).getFormulas();
  const list = [];
  for (let i = 0; i < count; i++) {
    const r = values[i];
    const key = String(r[S.KEY - 1] || '').trim();
    const label = String(r[S.LABEL - 1] || '').trim();
    if (!key && !label) continue;
    const rich = richValues[i][0];
    const formula = formulas[i][0];
    const match = formula && formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
    const val = (rich && rich.getLinkUrl()) || (match && match[1]) || String(r[S.VALUE - 1] || '').trim();
    const driveId = String(r[S.DRIVE_ID - 1] || '').trim() || extractDriveId_(val);
    list.push({
      rowNumber: 2 + i,
      key: key,
      label: label,
      category: String(r[S.CATEGORY - 1] || '').trim(),
      value: val,
      driveId: driveId,
      mergeTokens: String(r[S.MERGE_TOKENS - 1] || '').trim(),
      status: String(r[S.STATUS - 1] || '').trim(),
      updatedAt: String(r[S.UPDATED_AT - 1] || '').trim()
    });
  }
  return list;
}

function findSettingRowByKey_(sheet, keyOrLegacyCell) {
  const entries = readAllSettings_(sheet);
  const target = String(keyOrLegacyCell || '').trim();
  const legacyMap = { B2: SETTING_KEYS.TEMPLATE_LOA, B3: SETTING_KEYS.TEMPLATE_INVOICE, B4: SETTING_KEYS.TEMPLATE_KUITANSI, B5: SETTING_KEYS.TEMPLATE_HAK_CIPTA, B6: SETTING_KEYS.FOLDER_LOA, B7: SETTING_KEYS.FOLDER_INVOICE, B8: SETTING_KEYS.FOLDER_KUITANSI, B9: SETTING_KEYS.FOLDER_BUKTI_BAYAR, B10: SETTING_KEYS.FOLDER_HAK_CIPTA, B11: SETTING_KEYS.WEBAPP_FORM_URL, B12: SETTING_KEYS.WEBAPP_ADMIN_URL };
  const resolvedKey = legacyMap[target.toUpperCase()] || target;
  const found = entries.find(e => e.key === resolvedKey) || entries.find(e => normalizeHeaderKey_(e.label) === normalizeHeaderKey_(target));
  return found ? found.rowNumber : 0;
}

function getSettingValue_(keyOrLegacyCell) {
  const sheet = getSettingsSheetReady_();
  const row = findSettingRowByKey_(sheet, keyOrLegacyCell);
  if (!row) return '';
  const S = getSettingsColMap_(sheet);
  const range = sheet.getRange(row, S.VALUE);
  const rich = range.getRichTextValue();
  if (rich) {
    const whole = rich.getLinkUrl();
    if (whole) return whole;
    const runs = rich.getRuns ? rich.getRuns() : [];
    for (let i = 0; i < runs.length; i++) {
      if (runs[i].getLinkUrl()) return runs[i].getLinkUrl();
    }
  }
  const formula = range.getFormula();
  const match = formula && formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
  if (match) return match[1];
  return String(range.getDisplayValue() || range.getValue() || '').trim();
}

function upsertSettingRow_(sheet, data) {
  sheet = sheet || getSettingsSheetReady_();
  const S = getSettingsColMap_(sheet);
  const key = String(data.key || '').trim();
  if (!key) throw new Error('Kode Key parameter wajib diisi.');
  let row = findSettingRowByKey_(sheet, key);
  const isNew = !row;
  if (isNew) row = Math.max(2, sheet.getLastRow() + 1);

  if (data.key !== undefined) sheet.getRange(row, S.KEY).setValue(key);
  if (data.label !== undefined) sheet.getRange(row, S.LABEL).setValue(String(data.label));
  if (data.category !== undefined) sheet.getRange(row, S.CATEGORY).setValue(String(data.category));
  if (data.value !== undefined) {
    const val = String(data.value || '').trim();
    if (/^https?:\/\//i.test(val)) sheet.getRange(row, S.VALUE).setRichTextValue(makeLinkRichText_(val, val));
    else sheet.getRange(row, S.VALUE).setValue(val);
    sheet.getRange(row, S.DRIVE_ID).setValue(data.driveId !== undefined ? String(data.driveId) : extractDriveId_(val));
  } else if (data.driveId !== undefined) {
    sheet.getRange(row, S.DRIVE_ID).setValue(String(data.driveId));
  }
  if (data.mergeTokens !== undefined) sheet.getRange(row, S.MERGE_TOKENS).setValue(String(data.mergeTokens));
  if (data.status !== undefined) sheet.getRange(row, S.STATUS).setValue(String(data.status));
  sheet.getRange(row, S.UPDATED_AT).setValue(dateTimeId_(new Date()));
  return row;
}

function inspectTemplateDocument_(fileId) {
  if (!fileId) throw new Error('ID Google Docs template tidak ditemukan.');
  const doc = DocumentApp.openById(fileId);
  const parts = [];
  if (doc.getHeader()) parts.push(doc.getHeader().getText());
  if (doc.getBody()) parts.push(doc.getBody().getText());
  if (doc.getFooter()) parts.push(doc.getFooter().getText());
  const fullText = parts.join('\n');
  const foundMap = {};
  const tokens = [];
  const regex = /\{\{([^}]+)\}\}/g;
  let m;
  while ((m = regex.exec(fullText)) !== null) {
    const tok = '{{' + m[1].trim() + '}}';
    if (!foundMap[tok]) {
      foundMap[tok] = true;
      tokens.push(tok);
    }
  }
  const warnings = [];
  if (!tokens.length) warnings.push('Tidak ditemukan placeholder {{...}} untuk Mail Merge');
  const hasQr = tokens.some(t => /qr\s*code/i.test(t));
  if (!hasQr) warnings.push('{{QR Code}} belum ada (akan ditempel di bagian bawah PDF)');
  return {
    docName: doc.getName(),
    tokens: tokens,
    warnings: warnings,
    supportedTokens: KNOWN_MERGE_TOKENS
  };
}

/* BRANDING & TEMA GLOBAL */
function normalizeHexColor_(hex, fallback) {
  const raw = String(hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return '#' + raw.toUpperCase();
  return fallback;
}

function invalidateBrandingCache_() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove('BRANDING_CFG_V1');
    cache.remove('LOGO_CACHE_' + CFG.LOGO_FILE_ID);
  } catch (err) {}
}

function getBrandingConfig_() {
  try {
    const cached = CacheService.getScriptCache().get('BRANDING_CFG_V1');
    if (cached) return JSON.parse(cached);
  } catch (err) {}

  const entries = readAllSettings_(getSettingsSheetReady_());
  const byKey = {};
  entries.forEach(e => {
    if (e.key) byKey[e.key] = String(e.value || '').trim();
  });

  const journalName = byKey[SETTING_KEYS.JOURNAL_NAME] || 'ELEMENTAR';
  const journalSubtitle = byKey[SETTING_KEYS.JOURNAL_SUBTITLE] || 'Jurnal Pendidikan Dasar';
  const logoSource = byKey[SETTING_KEYS.LOGO_SOURCE] || CFG.LOGO_FILE_ID;
  const primaryColor = normalizeHexColor_(byKey[SETTING_KEYS.THEME_PRIMARY], '#17365D');
  const accentColor = normalizeHexColor_(byKey[SETTING_KEYS.THEME_ACCENT], '#2368D8');
  const secondaryColor = normalizeHexColor_(byKey[SETTING_KEYS.THEME_SECONDARY], '#087F8C');
  const logoDataUri = getLogoDataUri_(logoSource);
  const cfg = {
    journalName: journalName,
    journalSubtitle: journalSubtitle,
    logoSource: logoSource,
    logoDataUri: logoDataUri,
    primaryColor: primaryColor,
    accentColor: accentColor,
    secondaryColor: secondaryColor
  };
  try {
    const serialized = JSON.stringify(cfg);
    if (serialized.length < 95000) CacheService.getScriptCache().put('BRANDING_CFG_V1', serialized, 600);
  } catch (err) {}
  return cfg;
}

function adminGetBranding(token) {
  requireAuth_(token, 'Superadmin');
  const sheet = getSettingsSheetReady_();
  seedMissingDefaultSettings_(sheet);
  return {
    branding: getBrandingConfig_(),
    settings: readAllSettings_(sheet)
  };
}

function adminSaveBranding(token, payload) {
  requireAuth_(token, 'Superadmin');
  payload = payload || {};
  const sheet = getSettingsSheetReady_();
  seedMissingDefaultSettings_(sheet);

  const journalName = String(payload.journalName || '').trim() || 'ELEMENTAR';
  const journalSubtitle = String(payload.journalSubtitle || '').trim() || 'Jurnal Pendidikan Dasar';
  const logoSource = String(payload.logoSource || '').trim() || CFG.LOGO_FILE_ID;
  const primaryColor = normalizeHexColor_(payload.primaryColor, '#17365D');
  const accentColor = normalizeHexColor_(payload.accentColor, '#2368D8');
  const secondaryColor = normalizeHexColor_(payload.secondaryColor, '#087F8C');

  const updates = [
    [SETTING_KEYS.JOURNAL_NAME, 'Nama Jurnal', journalName],
    [SETTING_KEYS.JOURNAL_SUBTITLE, 'Subjudul / Deskripsi Jurnal', journalSubtitle],
    [SETTING_KEYS.LOGO_SOURCE, 'Logo Jurnal (ID Drive / URL Gambar)', logoSource],
    [SETTING_KEYS.THEME_PRIMARY, 'Warna Utama Tema (Hex)', primaryColor],
    [SETTING_KEYS.THEME_ACCENT, 'Warna Aksen / Tombol (Hex)', accentColor],
    [SETTING_KEYS.THEME_SECONDARY, 'Warna Sekunder / Sorotan (Hex)', secondaryColor]
  ];
  updates.forEach(item => {
    upsertSettingRow_(sheet, {
      key: item[0],
      label: item[1],
      category: 'Branding & Tema',
      value: item[2],
      driveId: item[0] === SETTING_KEYS.LOGO_SOURCE ? extractDriveId_(item[2]) : '',
      status: 'Aktif'
    });
  });

  invalidateBrandingCache_();
  return {
    success: true,
    message: 'Identitas jurnal, logo, dan warna tema berhasil disimpan ke seluruh sistem.',
    branding: getBrandingConfig_(),
    settings: readAllSettings_(sheet)
  };
}

function adminUploadLogoFile(token, file) {
  requireAuth_(token, 'Superadmin');
  if (!file || !file.base64 || !file.name) throw new Error('File gambar logo wajib dipilih.');
  const base64 = String(file.base64).replace(/^data:[^,]+,/, '');
  const bytes = Utilities.base64Decode(base64);
  if (!bytes.length) throw new Error('File logo kosong.');
  if (bytes.length > CFG.MAX_LOGO_BYTES) throw new Error('Ukuran file logo maksimal 2 MB.');

  const ext = String(file.name).toLowerCase().split('.').pop();
  const mimeByExt = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
  const mime = mimeByExt[ext] || String(file.mimeType || '').toLowerCase();
  if (['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].indexOf(mime) === -1) {
    throw new Error('Logo harus berformat PNG, JPG, WEBP, atau SVG.');
  }

  let targetFolder;
  try { targetFolder = getFolderFromSetting_(SETTING_KEYS.FOLDER_BACKUP); }
  catch (err) { targetFolder = DriveApp.getRootFolder(); }

  const logoName = 'LOGO_JURNAL_' + Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyyMMdd_HHmmss') + '.' + (ext || 'png');
  const created = targetFolder.createFile(Utilities.newBlob(bytes, mime, logoName));
  try { created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) {}

  const sheet = getSettingsSheetReady_();
  seedMissingDefaultSettings_(sheet);
  const driveUrl = created.getUrl();
  upsertSettingRow_(sheet, {
    key: SETTING_KEYS.LOGO_SOURCE,
    label: 'Logo Jurnal (ID Drive / URL Gambar)',
    category: 'Branding & Tema',
    value: driveUrl,
    driveId: created.getId(),
    status: 'Aktif'
  });
  invalidateBrandingCache_();

  return {
    success: true,
    message: 'Logo baru berhasil diunggah ke Google Drive dan diterapkan ke sistem.',
    branding: getBrandingConfig_(),
    settings: readAllSettings_(sheet)
  };
}

/* BACKUP & RESTORE DATABASE */
function getBackupFolder_() {
  const sheet = getSettingsSheetReady_();
  seedMissingDefaultSettings_(sheet);
  try {
    return getFolderFromSetting_(SETTING_KEYS.FOLDER_BACKUP);
  } catch (err) {
    const branding = getBrandingConfig_();
    const folder = DriveApp.createFolder(branding.journalName + ' - Backup Database');
    upsertSettingRow_(sheet, {
      key: SETTING_KEYS.FOLDER_BACKUP,
      label: 'Folder Backup Database (Google Drive)',
      category: 'Folder Drive',
      value: folder.getUrl(),
      driveId: folder.getId(),
      status: 'OK - ' + folder.getName()
    });
    return folder;
  }
}

function serializeCellForBackup_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) return '__DATE__:' + val.toISOString();
  return val;
}

function deserializeCellFromBackup_(val) {
  if (typeof val === 'string' && val.indexOf('__DATE__:') === 0) {
    const d = new Date(val.slice(9));
    if (!isNaN(d.getTime())) return d;
  }
  return val;
}

function buildBackupSnapshot_(actor) {
  const ss = getSpreadsheet_();
  const branding = getBrandingConfig_();
  const targetSheets = [
    CFG.FORM_SHEET,
    CFG.AUTHORS_SHEET,
    CFG.NUMBERS_SHEET,
    CFG.SETTINGS_SHEET,
    CFG.EMAIL_SHEET,
    CFG.USERS_SHEET
  ];
  const sheetsData = {};

  targetSheets.forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    const lastRow = sh.getLastRow();
    const lastCol = sh.getLastColumn();
    if (lastRow < 1 || lastCol < 1) {
      sheetsData[name] = { rows: [], richLinks: [] };
      return;
    }
    const rawValues = sh.getRange(1, 1, lastRow, lastCol).getValues();
    const richValues = sh.getRange(1, 1, lastRow, lastCol).getRichTextValues();
    const rows = rawValues.map(row => row.map(serializeCellForBackup_));
    const richLinks = [];
    for (let r = 0; r < lastRow; r++) {
      for (let c = 0; c < lastCol; c++) {
        const rich = richValues[r][c];
        const url = getRichTextLink_(rich);
        if (url) {
          richLinks.push({
            row: r + 1,
            col: c + 1,
            text: rich.getText() || url,
            url: url
          });
        }
      }
    }
    sheetsData[name] = { rows: rows, richLinks: richLinks };
  });

  return {
    version: 'ELEMENTAR_BACKUP_V1',
    exportedAt: new Date().toISOString(),
    exportedBy: (actor && actor.username) || 'superadmin',
    journalName: branding.journalName,
    spreadsheetId: CFG.SPREADSHEET_ID,
    sheets: sheetsData
  };
}

function adminListBackups(token) {
  requireAuth_(token, 'Superadmin');
  const folder = getBackupFolder_();
  const files = folder.getFiles();
  const list = [];
  while (files.hasNext()) {
    const f = files.next();
    if (f.isTrashed()) continue;
    const name = f.getName();
    const mime = f.getMimeType();
    if (name.toLowerCase().endsWith('.json') || mime === 'application/vnd.google-apps.spreadsheet') {
      list.push({
        id: f.getId(),
        name: name,
        mimeType: mime,
        isSpreadsheet: mime === 'application/vnd.google-apps.spreadsheet',
        sizeBytes: f.getSize(),
        updatedAt: dateTimeId_(f.getLastUpdated()),
        updatedMs: f.getLastUpdated().getTime(),
        url: f.getUrl()
      });
    }
  }
  list.sort((a, b) => b.updatedMs - a.updatedMs);
  return {
    backups: list.slice(0, 50),
    folderUrl: folder.getUrl(),
    folderName: folder.getName()
  };
}

function adminCreateBackup(token, options) {
  const actor = requireAuth_(token, 'Superadmin');
  options = options || {};
  const snapshot = buildBackupSnapshot_(actor);
  const stamp = Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyyMMdd_HHmmss');
  const safeName = sanitizeFileName_(snapshot.journalName || 'ELEMENTAR');
  const fileName = 'Backup_' + safeName + '_' + stamp + '.json';
  const jsonText = JSON.stringify(snapshot, null, 2);

  let savedFile = null;
  if (options.saveToDrive !== false) {
    const folder = getBackupFolder_();
    const created = folder.createFile(fileName, jsonText, 'application/json');
    savedFile = { id: created.getId(), name: created.getName(), url: created.getUrl() };
  }

  return {
    success: true,
    fileName: fileName,
    savedFile: savedFile,
    backup: snapshot,
    message: savedFile
      ? 'Backup berhasil dibuat dan disimpan ke Google Drive (' + fileName + ').'
      : 'Snapshot backup JSON berhasil dibuat.'
  };
}

function adminCreateSpreadsheetCopy(token) {
  requireAuth_(token, 'Superadmin');
  const branding = getBrandingConfig_();
  const folder = getBackupFolder_();
  const stamp = Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyyMMdd_HHmmss');
  const copyName = 'Salinan_Spreadsheet_' + sanitizeFileName_(branding.journalName) + '_' + stamp;
  const copyFile = DriveApp.getFileById(CFG.SPREADSHEET_ID).makeCopy(copyName, folder);
  return {
    success: true,
    file: { id: copyFile.getId(), name: copyFile.getName(), url: copyFile.getUrl() },
    message: 'Salinan lengkap Google Spreadsheet berhasil dibuat di Google Drive.'
  };
}

function adminRestoreBackup(token, payload) {
  const actor = requireAuth_(token, 'Superadmin');
  payload = payload || {};
  let backupData = payload.backupData || null;

  if (!backupData && payload.driveFileId) {
    const file = DriveApp.getFileById(String(payload.driveFileId).trim());
    if (file.getMimeType() === 'application/vnd.google-apps.spreadsheet') {
      throw new Error('File Spreadsheet salinan dibuka langsung lewat Google Drive. Untuk restore otomatis ke database aktif, pilih file backup berformat .json.');
    }
    backupData = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
  }

  if (!backupData || backupData.version !== 'ELEMENTAR_BACKUP_V1' || !backupData.sheets) {
    throw new Error('Format file backup tidak valid. Gunakan file .json hasil backup ELEMENTAR_BACKUP_V1.');
  }

  const requestedSheets = Array.isArray(payload.sheets) && payload.sheets.length
    ? payload.sheets
    : Object.keys(backupData.sheets);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('Sistem sedang sibuk. Coba restore kembali beberapa saat lagi.');

  try {
    // Buat safety snapshot otomatis sebelum menimpa data
    const folder = getBackupFolder_();
    const safetySnapshot = buildBackupSnapshot_(actor);
    const stamp = Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyyMMdd_HHmmss');
    folder.createFile('PreRestore_AutoSnapshot_' + stamp + '.json', JSON.stringify(safetySnapshot), 'application/json');

    const ss = getSpreadsheet_();
    const restoredNames = [];

    requestedSheets.forEach(sheetName => {
      const sheetPayload = backupData.sheets[sheetName];
      if (!sheetPayload || !Array.isArray(sheetPayload.rows)) return;
      const sh = getOrCreateSheet_(ss, sheetName);
      sh.clearContents();
      const rows = sheetPayload.rows;
      if (rows.length && Array.isArray(rows[0]) && rows[0].length) {
        const numRows = rows.length;
        const numCols = Math.max.apply(null, rows.map(r => r.length));
        if (sh.getMaxRows() < numRows) sh.insertRowsAfter(sh.getMaxRows(), numRows - sh.getMaxRows());
        if (sh.getMaxColumns() < numCols) sh.insertColumnsAfter(sh.getMaxColumns(), numCols - sh.getMaxColumns());
        const normalized = rows.map(r => {
          const line = new Array(numCols).fill('');
          for (let i = 0; i < r.length; i++) line[i] = deserializeCellFromBackup_(r[i]);
          return line;
        });
        sh.getRange(1, 1, numRows, numCols).setValues(normalized);

        if (Array.isArray(sheetPayload.richLinks)) {
          sheetPayload.richLinks.forEach(link => {
            if (link && link.row >= 1 && link.col >= 1 && link.url) {
              try {
                sh.getRange(link.row, link.col).setRichTextValue(makeLinkRichText_(link.text || link.url, link.url));
              } catch (err) {}
            }
          });
        }
      }
      restoredNames.push(sheetName);
    });

    const form = ss.getSheetByName(CFG.FORM_SHEET);
    if (form) setupFormSheet_(form);
    const settings = ss.getSheetByName(CFG.SETTINGS_SHEET);
    if (settings) {
      ensureDynamicSettingsSheet_(settings);
      seedMissingDefaultSettings_(settings);
    }
    const users = ss.getSheetByName(CFG.USERS_SHEET);
    if (users) setupUsersSheet_(users);

    return {
      success: true,
      restoredSheets: restoredNames,
      branding: getBrandingConfig_(),
      message: 'Restore selesai (' + restoredNames.length + ' sheet dipulihkan). Snapshot pengaman sebelum restore juga otomatis disimpan di Google Drive.'
    };
  } finally {
    lock.releaseLock();
  }
}

/* USER FORM API */
function getPublicFormConfig() {
  const branding = getBrandingConfig_();
  return {
    journalName: branding.journalName,
    journalSubtitle: branding.journalSubtitle,
    publicPortalUrl: getSettingValue_(SETTING_KEYS.PUBLIC_PORTAL_URL) || '',
    copyrightUrl: normalizeDocsTemplateUrl_(getSettingValue_(SETTING_KEYS.TEMPLATE_HAK_CIPTA)),
    maxUploadBytes: CFG.MAX_UPLOAD_BYTES,
    logoDataUri: branding.logoDataUri,
    branding: branding
  };
}

function getVerificationCacheKey_(type, reg, token) {
  return 'VERIFY_PUB_V1_' + String(type || 'loa').toLowerCase() + '_' + String(reg || '').trim() + '_' + String(token || '').trim().toLowerCase();
}

function invalidateVerificationCache_(type, reg) {
  try {
    const cache = CacheService.getScriptCache();
    const t = String(type || 'loa').toLowerCase();
    const r = String(reg || '').trim();
    if (!r) return;
    const expected = computeQrHmac_(t, r);
    cache.remove(getVerificationCacheKey_(t, r, expected));
  } catch (err) {}
}

function getPublicVerificationStatus(vCode, typeParam, regParam, tokenParam) {
  let target = null;
  if (vCode) {
    target = resolveShortStatus_(vCode);
    if (!target) {
      return {
        valid: false,
        tone: 'rejected',
        heading: 'Tautan verifikasi tidak ditemukan',
        description: 'Tautan verifikasi tidak valid atau sudah tidak tersedia.',
        status: 'Tautan tidak valid',
        branding: getBrandingConfig_()
      };
    }
  } else {
    target = { type: typeParam, reg: regParam, token: tokenParam };
  }

  const safeType = ['invoice', 'receipt'].indexOf(String(target.type || 'loa').toLowerCase()) >= 0
    ? String(target.type).toLowerCase()
    : 'loa';
  const cacheKey = getVerificationCacheKey_(safeType, target.reg, target.token);
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (err) {}

  const branding = getBrandingConfig_();
  const info = buildVerificationStatusData_(safeType, target.reg, target.token, branding);
  info.branding = branding;

  if (info.valid) {
    try {
      const serialized = JSON.stringify(info);
      if (serialized.length < 95000) {
        CacheService.getScriptCache().put(cacheKey, serialized, info.tone === 'success' ? 300 : 20);
      }
    } catch (err) {}
  }
  return info;
}

function normalizeDocsTemplateUrl_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const id = extractDriveId_(s);
  return id ? 'https://docs.google.com/document/d/' + encodeURIComponent(id) + '/edit' : '';
}

function writeSubmissionProgress_(progressId, stage, message, percent, done, error) {
  const id = String(progressId || '').trim(); if (!/^[a-zA-Z0-9_-]{12,100}$/.test(id)) return;
  try { CacheService.getScriptCache().put('SUBMIT_PROGRESS_' + id, JSON.stringify({ stage: String(stage || ''), message: String(message || ''), percent: Number(percent) || 0, done: !!done, error: String(error || '') }), 600); } catch (err) { console.warn('Progress pengajuan tidak dapat disimpan: ' + errorMessage_(err)); }
}

function getSubmissionProgress(progressId) {
  const id = String(progressId || '').trim(); if (!/^[a-zA-Z0-9_-]{12,100}$/.test(id)) throw new Error('ID proses tidak valid.');
  const raw = CacheService.getScriptCache().get('SUBMIT_PROGRESS_' + id);
  if (!raw) return { stage: 'waiting', message: 'Menunggu proses penyimpanan dimulai...', percent: 8, done: false };
  try { return JSON.parse(raw); } catch (err) { return { stage: 'waiting', message: 'Sedang memproses pengajuan...', percent: 12, done: false }; }
}

function submitApplication(payload) {
  payload = payload || {};
  const progressId = String(payload.progressId || '');
  writeSubmissionProgress_(progressId, 'validating', 'Memvalidasi data pengajuan...', 8, false, '');
  if (payload.confirmed !== true) throw new Error('Pengajuan belum dikonfirmasi. Periksa rangkuman dan centang persetujuan sebelum mengirim.');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const email = String(payload.email || '').trim().toLowerCase();
    const title = String(payload.title || '').trim().toLocaleUpperCase('id-ID');
    const amount = parseAmount_(payload.amount);
    const authors = normalizeAuthors_(payload.authors);
    if (!isValidEmail_(email)) throw new Error('Alamat email tidak valid. Periksa kembali email yang dimasukkan.');
    if (title.length < 8) throw new Error('Judul artikel minimal 8 karakter.');
    if (!amount || amount <= 0) throw new Error('Nominal pembayaran harus lebih dari Rp0.');
    if (!authors.length) throw new Error('Tambahkan minimal satu nama penulis.');
    if (authors.some(a => !a.institution)) throw new Error('Asal institusi wajib diisi untuk setiap penulis.');
    if (authors.filter(a => a.corresponding).length !== 1) throw new Error('Pilih tepat satu Corresponding Author sebelum mengirim pengajuan.');
    const payment = validateUploadedFile_(payload.paymentFile, 'Bukti pembayaran');
    const copyright = validateUploadedFile_(payload.copyrightFile, 'Surat pernyataan hak cipta');
    writeSubmissionProgress_(progressId, 'uploading', 'Data valid. Mengunggah bukti pembayaran dan surat pernyataan...', 28, false, '');

    const ss = getSpreadsheet_(), form = ss.getSheetByName(CFG.FORM_SHEET), authorSheet = ss.getSheetByName(CFG.AUTHORS_SHEET);
    if (!form || !authorSheet) throw new Error('Sheet database belum siap. Jalankan setupLoASystem() terlebih dahulu.');
    const C = getFormColMap_(form);
    const registration = nextRegistrationNumber_(form), now = new Date();
    const paymentFolder = getFolderFromSetting_(SETTING_KEYS.FOLDER_BUKTI_BAYAR);
    const copyrightFolder = getFolderFromSetting_(SETTING_KEYS.FOLDER_HAK_CIPTA);
    let paymentFile = null, copyrightFile = null;
    try {
      paymentFile = saveUploadedFile_(paymentFolder, payment, registration + '_Bukti_Pembayaran', 'Bukti Pembayaran', SETTING_KEYS.FOLDER_BUKTI_BAYAR);
      copyrightFile = saveUploadedFile_(copyrightFolder, copyright, registration + '_Surat_Pernyataan_Hak_Cipta', 'Surat Pernyataan Hak Cipta', SETTING_KEYS.FOLDER_HAK_CIPTA);
      writeSubmissionProgress_(progressId, 'saving', 'Dokumen berhasil diunggah. Menyimpan data pengajuan dan daftar penulis...', 76, false, '');
    } catch (uploadError) {
      if (paymentFile) { try { paymentFile.setTrashed(true); } catch (cleanupError) {} }
      throw uploadError;
    }

    const row = Math.max(CFG.DATA_START_ROW, form.getLastRow() + 1);
    const values = new Array(C.lastCol).fill('');
    if (C.TIMESTAMP) values[C.TIMESTAMP - 1] = now;
    if (C.EMAIL) values[C.EMAIL - 1] = email;
    if (C.TITLE) values[C.TITLE - 1] = title;
    if (C.AMOUNT) values[C.AMOUNT - 1] = amount;
    if (C.REGISTRATION) values[C.REGISTRATION - 1] = registration;
    form.getRange(row, 1, 1, C.lastCol).setValues([values]);
    if (C.TIMESTAMP) form.getRange(row, C.TIMESTAMP).setNumberFormat('dd mmm yyyy hh:mm');
    if (C.AMOUNT) form.getRange(row, C.AMOUNT).setNumberFormat('"Rp" #,##0');
    if (C.PAYMENT) form.getRange(row, C.PAYMENT).setRichTextValue(makeLinkRichText_('Lihat Bukti Pembayaran', paymentFile.getUrl()));
    if (C.COPYRIGHT) form.getRange(row, C.COPYRIGHT).setRichTextValue(makeLinkRichText_('Lihat Surat Pernyataan Hak Cipta', copyrightFile.getUrl()));
    appendAuthors_(authorSheet, authors, registration);
    const corr = authors.find(a => a.corresponding) || authors[0];
    writeSubmissionProgress_(progressId, 'complete', 'Pengajuan berhasil disimpan ke sistem ELEMENTAR.', 100, true, '');
    return {
      success: true,
      registration: registration,
      email: email,
      title: title,
      correspondingAuthor: corr.name,
      correspondingInstitution: corr.institution,
      timestamp: Utilities.formatDate(now, CFG.TIME_ZONE, 'dd MMMM yyyy, HH:mm'),
      message: 'Pengajuan berhasil direkam. Simpan nomor registrasi untuk pengecekan berikutnya.'
    };
  } catch (err) {
    writeSubmissionProgress_(progressId, 'failed', 'Pengajuan gagal dikirim: ' + errorMessage_(err), 100, true, errorMessage_(err));
    throw new Error(errorMessage_(err));
  } finally {
    lock.releaseLock();
  }
}

function validateUploadedFile_(file, label) {
  if (!file || !file.base64 || !file.name || !file.mimeType) throw new Error(label + ' wajib diunggah.');
  const base64 = String(file.base64).replace(/^data:[^,]+,/, '');
  const bytes = Utilities.base64Decode(base64);
  if (!bytes.length) throw new Error(label + ' kosong atau tidak dapat dibaca.');
  if (bytes.length > CFG.MAX_UPLOAD_BYTES) throw new Error(label + ' melebihi batas 1 MB. Ukuran file: ' + (bytes.length / 1024).toFixed(0) + ' KB.');
  let mime = String(file.mimeType).toLowerCase();
  const ext = String(file.name).toLowerCase().split('.').pop();
  if (mime === 'application/octet-stream' || !mime) {
    const byExt = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    mime = byExt[ext] || mime;
  }
  const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if (allowed.indexOf(mime) === -1) throw new Error(label + ' harus berupa PDF, JPG, PNG, DOC, atau DOCX.');
  return { name: sanitizeFileName_(file.name), mimeType: mime, bytes: bytes };
}

function saveUploadedFile_(folder, file, prefix, label, settingKey) {
  const fileName = prefix + '_' + file.name;
  try {
    folder.getName();
    const blob = Utilities.newBlob(file.bytes, file.mimeType, fileName);
    const created = folder.createFile(blob);
    if (!created || !created.getId()) throw new Error('Google Drive tidak mengembalikan file hasil upload.');
    return created;
  } catch (err) {
    throw new Error('Gagal menyimpan ' + label + ' ke ' + settingKey + ' (' + safeFolderName_(folder) + '). Detail: ' + errorMessage_(err));
  }
}

function safeFolderName_(folder) {
  try { return folder.getName(); } catch (err) { return 'folder tidak terbaca'; }
}

function appendAuthors_(sheet, authors, registration) {
  const A = getAuthorColMap_(sheet);
  const row = Math.max(CFG.DATA_START_ROW, sheet.getLastRow() + 1);
  const currentNo = Math.max(0, sheet.getLastRow() - CFG.HEADER_ROW);
  const rows = authors.map((author, i) => {
    const line = new Array(A.lastCol).fill('');
    if (A.NO) line[A.NO - 1] = currentNo + i + 1;
    if (A.NAME) line[A.NAME - 1] = author.name;
    if (A.INSTITUTION) line[A.INSTITUTION - 1] = author.institution;
    if (A.CORRESPONDING) line[A.CORRESPONDING - 1] = author.corresponding ? 'Ya' : 'Tidak';
    if (A.REGISTRATION) line[A.REGISTRATION - 1] = registration;
    return line;
  });
  sheet.getRange(row, 1, rows.length, A.lastCol).setValues(rows);
}

/* RBAC AUTHENTICATION & USER MANAGEMENT */
function setAdminPassword() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt('Atur Password Superadmin ELEMENTAR', 'Masukkan password minimal 12 karakter. Password disimpan sebagai hash, bukan teks asli.', ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return;
  const password = String(response.getResponseText() || '');
  if (password.length < 12) { ui.alert('Password minimal 12 karakter.'); return; }
  const salt = Utilities.getUuid() + Utilities.getUuid();
  const hash = hashPassword_(password, salt);
  const props = PropertiesService.getScriptProperties();
  props.setProperty('ADMIN_PASSWORD_SALT', salt);
  props.setProperty('ADMIN_PASSWORD_HASH', hash);

  const usersSheet = getUsersSheetReady_();
  const U = getUserColMap_(usersSheet);
  const master = findUserByUsername_('superadmin');
  if (master) {
    usersSheet.getRange(master.rowNumber, U.SALT).setValue(salt);
    usersSheet.getRange(master.rowNumber, U.HASH).setValue(hash);
  }

  const cache = CacheService.getScriptCache(); cache.remove('ADMIN_LOGIN_FAILS'); cache.remove('ADMIN_LOGIN_LOCK');
  ui.alert('Password Superadmin berhasil disimpan dan disinkronkan ke sheet Akun Pengguna.');
}

function getUsersSheetReady_() {
  const ss = getSpreadsheet_();
  const sheet = getOrCreateSheet_(ss, CFG.USERS_SHEET);
  setupUsersSheet_(sheet);
  return sheet;
}

function findUserByUsername_(username) {
  const target = String(username || '').trim().toLowerCase();
  if (!target) return null;
  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const last = sheet.getLastRow();
  if (last < CFG.USER_DATA_START_ROW) return null;
  const count = last - CFG.USER_DATA_START_ROW + 1;
  const rows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, count, U.lastCol).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const uname = String(r[U.USERNAME - 1] || '').trim().toLowerCase();
    if (uname === target) {
      return {
        rowNumber: CFG.USER_DATA_START_ROW + i,
        id: String(r[U.ID - 1] || '').trim(),
        username: String(r[U.USERNAME - 1] || '').trim(),
        name: String(r[U.NAME - 1] || '').trim(),
        role: String(r[U.ROLE - 1] || 'Verifikator').trim(),
        status: String(r[U.STATUS - 1] || 'Aktif').trim(),
        salt: String(r[U.SALT - 1] || '').trim(),
        hash: String(r[U.HASH - 1] || '').trim(),
        createdBy: String(r[U.CREATED_BY - 1] || '').trim(),
        lastLogin: String(r[U.LAST_LOGIN - 1] || '').trim()
      };
    }
  }
  return null;
}

function adminLogin(password, username) {
  const cache = CacheService.getScriptCache();
  if (cache.get('ADMIN_LOGIN_LOCK')) throw new Error('Login dikunci sementara karena terlalu banyak percobaan. Coba kembali setelah 15 menit.');

  const cleanUsername = String(username || '').trim();
  const rawPassword = String(password || '');
  let sessionUser = null;

  // 1. Cek akun pengguna di sheet Akun Pengguna jika username diisi
  if (cleanUsername) {
    const user = findUserByUsername_(cleanUsername);
    if (user) {
      if (user.status !== 'Aktif') throw new Error('Akun Anda sedang dinonaktifkan. Hubungi Superadmin.');
      if (!user.salt || !user.hash || hashPassword_(rawPassword, user.salt) !== user.hash) {
        recordLoginFailure_(cache);
        throw new Error('Username atau password tidak sesuai.');
      }
      const sheet = getUsersSheetReady_();
      const U = getUserColMap_(sheet);
      if (U.LAST_LOGIN) sheet.getRange(user.rowNumber, U.LAST_LOGIN).setValue(dateTimeId_(new Date()));
      sessionUser = { id: user.id, username: user.username, name: user.name, role: user.role === 'Superadmin' ? 'Superadmin' : 'Verifikator' };
    }
  }

  // 2. Jika belum cocok (atau login tanpa username / username 'superadmin'), cek password Master Superadmin
  if (!sessionUser && (!cleanUsername || cleanUsername.toLowerCase() === 'superadmin')) {
    const props = PropertiesService.getScriptProperties();
    const salt = props.getProperty('ADMIN_PASSWORD_SALT');
    const savedHash = props.getProperty('ADMIN_PASSWORD_HASH');
    if (!salt || !savedHash) throw new Error('Password Superadmin belum diatur. Atur melalui menu Sistem ELEMENTAR pada Spreadsheet.');
    if (hashPassword_(rawPassword, salt) === savedHash) {
      sessionUser = { id: 'MASTER', username: 'superadmin', name: 'Superadmin Utama', role: 'Superadmin' };
    }
  }

  if (!sessionUser) {
    recordLoginFailure_(cache);
    throw new Error('Username atau password tidak sesuai.');
  }

  cache.remove('ADMIN_LOGIN_FAILS');
  const token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('ADMIN_SESSION_' + token, JSON.stringify(sessionUser), CFG.SESSION_SECONDS);
  return { success: true, token: token, user: sessionUser, expiresIn: CFG.SESSION_SECONDS };
}

function recordLoginFailure_(cache) {
  const attempts = Number(cache.get('ADMIN_LOGIN_FAILS') || 0) + 1;
  if (attempts >= CFG.MAX_LOGIN_ATTEMPTS) {
    cache.put('ADMIN_LOGIN_LOCK', '1', CFG.LOGIN_LOCK_SECONDS);
    cache.remove('ADMIN_LOGIN_FAILS');
  } else {
    cache.put('ADMIN_LOGIN_FAILS', String(attempts), CFG.LOGIN_LOCK_SECONDS);
  }
}

function adminLogout(token) {
  if (token) CacheService.getScriptCache().remove('ADMIN_SESSION_' + String(token));
  return { success: true };
}

function requireAuth_(token, requiredRole) {
  const value = String(token || '');
  const raw = value.length >= 30 ? CacheService.getScriptCache().get('ADMIN_SESSION_' + value) : '';
  if (!raw) throw new Error('Sesi admin berakhir. Silakan login kembali.');
  let user;
  if (raw === 'VALID') {
    user = { id: 'MASTER', username: 'superadmin', name: 'Superadmin Utama', role: 'Superadmin' };
  } else {
    try { user = JSON.parse(raw); } catch (err) { throw new Error('Sesi admin tidak valid. Silakan login kembali.'); }
  }
  if (requiredRole === 'Superadmin' && user.role !== 'Superadmin') {
    throw new Error('Akses ditolak. Fitur ini hanya dapat diakses oleh Superadmin.');
  }
  return user;
}

function requireAdmin_(token) {
  return requireAuth_(token, null);
}

function hashPassword_(password, salt) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + '|' + String(password), Utilities.Charset.UTF_8);
  return digest.map(b => { const n = b < 0 ? b + 256 : b; return ('0' + n.toString(16)).slice(-2); }).join('');
}

function adminListUsers(token) {
  requireAuth_(token, 'Superadmin');
  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const last = sheet.getLastRow();
  if (last < CFG.USER_DATA_START_ROW) return { users: [] };
  const rows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, last - CFG.USER_DATA_START_ROW + 1, U.lastCol).getDisplayValues();
  const users = rows.map(r => ({
    id: String(r[U.ID - 1] || '').trim(),
    username: String(r[U.USERNAME - 1] || '').trim(),
    name: String(r[U.NAME - 1] || '').trim(),
    role: String(r[U.ROLE - 1] || 'Verifikator').trim(),
    status: String(r[U.STATUS - 1] || 'Aktif').trim(),
    createdBy: String(r[U.CREATED_BY - 1] || '').trim(),
    lastLogin: String(r[U.LAST_LOGIN - 1] || '').trim()
  })).filter(u => u.id && u.username);
  return { users: users };
}

function adminCreateUser(token, userPayload) {
  const actor = requireAuth_(token, 'Superadmin');
  userPayload = userPayload || {};
  const username = String(userPayload.username || '').trim().toLowerCase();
  const name = String(userPayload.name || '').trim();
  const role = userPayload.role === 'Superadmin' ? 'Superadmin' : 'Verifikator';
  const password = String(userPayload.password || '');
  if (!/^[a-z0-9._@-]{3,80}$/.test(username)) throw new Error('Username/email minimal 3 karakter tanpa spasi.');
  if (username === 'superadmin') throw new Error('Username "superadmin" dicadangkan untuk akun master.');
  if (!name) throw new Error('Nama lengkap wajib diisi.');
  if (password.length < 8) throw new Error('Password minimal 8 karakter.');
  if (findUserByUsername_(username)) throw new Error('Username "' + username + '" sudah terdaftar.');

  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const id = 'USR-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const salt = Utilities.getUuid() + Utilities.getUuid();
  const hash = hashPassword_(password, salt);
  const row = Math.max(CFG.USER_DATA_START_ROW, sheet.getLastRow() + 1);
  const line = new Array(U.lastCol).fill('');
  line[U.ID - 1] = id;
  line[U.USERNAME - 1] = username;
  line[U.NAME - 1] = name;
  line[U.ROLE - 1] = role;
  line[U.STATUS - 1] = 'Aktif';
  line[U.SALT - 1] = salt;
  line[U.HASH - 1] = hash;
  line[U.CREATED_BY - 1] = actor.username || 'superadmin';
  line[U.LAST_LOGIN - 1] = '-';
  sheet.getRange(row, 1, 1, U.lastCol).setValues([line]);
  return { success: true, message: 'Akun ' + username + ' (' + role + ') berhasil dibuat.' };
}

function adminUpdateUser(token, userId, updates) {
  requireAuth_(token, 'Superadmin');
  updates = updates || {};
  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const last = sheet.getLastRow();
  if (last < CFG.USER_DATA_START_ROW) throw new Error('Data pengguna tidak ditemukan.');
  const rows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, last - CFG.USER_DATA_START_ROW + 1, U.lastCol).getDisplayValues();
  let targetRow = 0;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][U.ID - 1] || '').trim() === String(userId || '').trim()) {
      targetRow = CFG.USER_DATA_START_ROW + i;
      break;
    }
  }
  if (!targetRow) throw new Error('Akun pengguna tidak ditemukan.');

  if (updates.name !== undefined && String(updates.name).trim()) {
    sheet.getRange(targetRow, U.NAME).setValue(String(updates.name).trim());
  }
  if (updates.role !== undefined) {
    const nextRole = updates.role === 'Superadmin' ? 'Superadmin' : 'Verifikator';
    if (String(rows[targetRow - CFG.USER_DATA_START_ROW][U.USERNAME - 1] || '').trim().toLowerCase() === 'superadmin' && nextRole !== 'Superadmin') {
      throw new Error('Role akun Superadmin Utama tidak dapat diturunkan.');
    }
    sheet.getRange(targetRow, U.ROLE).setValue(nextRole);
  }
  if (updates.status !== undefined) {
    const nextStatus = updates.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    if (String(rows[targetRow - CFG.USER_DATA_START_ROW][U.USERNAME - 1] || '').trim().toLowerCase() === 'superadmin' && nextStatus !== 'Aktif') {
      throw new Error('Akun Superadmin Utama tidak dapat dinonaktifkan.');
    }
    sheet.getRange(targetRow, U.STATUS).setValue(nextStatus);
  }
  if (updates.password !== undefined && String(updates.password).length > 0) {
    const newPass = String(updates.password);
    if (newPass.length < 8) throw new Error('Password baru minimal 8 karakter.');
    const salt = Utilities.getUuid() + Utilities.getUuid();
    const hash = hashPassword_(newPass, salt);
    sheet.getRange(targetRow, U.SALT).setValue(salt);
    sheet.getRange(targetRow, U.HASH).setValue(hash);
    if (String(rows[targetRow - CFG.USER_DATA_START_ROW][U.USERNAME - 1] || '').trim().toLowerCase() === 'superadmin') {
      const props = PropertiesService.getScriptProperties();
      props.setProperty('ADMIN_PASSWORD_SALT', salt);
      props.setProperty('ADMIN_PASSWORD_HASH', hash);
    }
  }
  return { success: true, message: 'Data pengguna berhasil diperbarui.' };
}

function adminDeleteUser(token, userId) {
  requireAuth_(token, 'Superadmin');
  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const last = sheet.getLastRow();
  if (last < CFG.USER_DATA_START_ROW) throw new Error('Data pengguna tidak ditemukan.');
  const rows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, last - CFG.USER_DATA_START_ROW + 1, U.lastCol).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const idVal = String(rows[i][U.ID - 1] || '').trim();
    const unameVal = String(rows[i][U.USERNAME - 1] || '').trim().toLowerCase();
    if (idVal === String(userId || '').trim()) {
      if (idVal === 'MASTER' || unameVal === 'superadmin') {
        throw new Error('Akun Superadmin Utama tidak dapat dihapus.');
      }
      sheet.deleteRow(CFG.USER_DATA_START_ROW + i);
      return { success: true, message: 'Akun pengguna berhasil dihapus.' };
    }
  }
  throw new Error('Akun pengguna tidak ditemukan.');
}

function adminImportUsers(token, usersPayload) {
  const actor = requireAuth_(token, 'Superadmin');
  const items = Array.isArray(usersPayload) ? usersPayload : [];
  if (!items.length) throw new Error('Daftar pengguna impor kosong.');
  if (items.length > 200) throw new Error('Maksimal 200 akun per proses impor.');

  const sheet = getUsersSheetReady_();
  const U = getUserColMap_(sheet);
  const last = sheet.getLastRow();
  const existingByUsername = {};

  if (last >= CFG.USER_DATA_START_ROW) {
    const existingRows = sheet.getRange(CFG.USER_DATA_START_ROW, 1, last - CFG.USER_DATA_START_ROW + 1, U.lastCol).getDisplayValues();
    for (let i = 0; i < existingRows.length; i++) {
      const uname = String(existingRows[i][U.USERNAME - 1] || '').trim().toLowerCase();
      if (uname) {
        existingByUsername[uname] = { rowNumber: CFG.USER_DATA_START_ROW + i, rowValues: existingRows[i] };
      }
    }
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const errors = [];
  const toAppend = [];

  for (let i = 0; i < items.length; i++) {
    const raw = items[i] || {};
    const username = String(raw.username || '').trim().toLowerCase();
    const name = String(raw.name || '').trim();
    const role = /^superadmin$/i.test(String(raw.role || '')) ? 'Superadmin' : 'Verifikator';
    const status = /^nonaktif$/i.test(String(raw.status || '')) ? 'Nonaktif' : 'Aktif';
    const password = String(raw.password || '');
    const rawId = String(raw.id || '').trim().toUpperCase();

    if (!username) {
      skippedCount++;
      continue;
    }
    if (username === 'superadmin' || rawId === 'MASTER') {
      skippedCount++;
      continue;
    }
    if (!/^[a-z0-9._@-]{3,80}$/.test(username)) {
      errors.push('Baris ' + (i + 1) + ' (' + username + '): Format username tidak valid.');
      continue;
    }

    const found = existingByUsername[username];
    if (found) {
      if (!found.rowNumber) {
        errors.push('Baris ' + (i + 1) + ' (' + username + '): Username duplikat dalam file impor.');
        continue;
      }
      if (password && password.length < 8) {
        errors.push('Baris ' + (i + 1) + ' (' + username + '): Password baru minimal 8 karakter.');
        continue;
      }
      if (name && U.NAME) sheet.getRange(found.rowNumber, U.NAME).setValue(name);
      if (U.ROLE) sheet.getRange(found.rowNumber, U.ROLE).setValue(role);
      if (U.STATUS) sheet.getRange(found.rowNumber, U.STATUS).setValue(status);
      if (password) {
        const salt = Utilities.getUuid() + Utilities.getUuid();
        const hash = hashPassword_(password, salt);
        if (U.SALT) sheet.getRange(found.rowNumber, U.SALT).setValue(salt);
        if (U.HASH) sheet.getRange(found.rowNumber, U.HASH).setValue(hash);
      }
      updatedCount++;
    } else {
      if (!name) {
        errors.push('Baris ' + (i + 1) + ' (' + username + '): Nama lengkap wajib diisi untuk akun baru.');
        continue;
      }
      if (password.length < 8) {
        errors.push('Baris ' + (i + 1) + ' (' + username + '): Password minimal 8 karakter untuk akun baru.');
        continue;
      }
      const id = 'USR-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      const salt = Utilities.getUuid() + Utilities.getUuid();
      const hash = hashPassword_(password, salt);
      const line = new Array(U.lastCol).fill('');
      if (U.ID) line[U.ID - 1] = id;
      if (U.USERNAME) line[U.USERNAME - 1] = username;
      if (U.NAME) line[U.NAME - 1] = name;
      if (U.ROLE) line[U.ROLE - 1] = role;
      if (U.STATUS) line[U.STATUS - 1] = status;
      if (U.SALT) line[U.SALT - 1] = salt;
      if (U.HASH) line[U.HASH - 1] = hash;
      if (U.CREATED_BY) line[U.CREATED_BY - 1] = actor.username || 'superadmin';
      if (U.LAST_LOGIN) line[U.LAST_LOGIN - 1] = '-';
      toAppend.push(line);
      existingByUsername[username] = { rowNumber: 0 };
      createdCount++;
    }
  }

  if (toAppend.length) {
    const appendStart = Math.max(CFG.USER_DATA_START_ROW, sheet.getLastRow() + 1);
    sheet.getRange(appendStart, 1, toAppend.length, U.lastCol).setValues(toAppend);
  }

  const summary = [
    createdCount + ' akun baru dibuat',
    updatedCount + ' akun diperbarui',
    skippedCount ? skippedCount + ' dilewati' : '',
    errors.length ? errors.length + ' gagal validasi' : ''
  ].filter(Boolean).join(', ');

  return {
    success: true,
    createdCount: createdCount,
    updatedCount: updatedCount,
    skippedCount: skippedCount,
    errors: errors,
    message: 'Impor Excel selesai: ' + summary + '.'
  };
}

/* SUPERADMIN SETTINGS API (DYNAMIC TEMPLATE & FOLDER) */
function adminGetSettings(token) {
  requireAuth_(token, 'Superadmin');
  const sheet = getSettingsSheetReady_();
  seedMissingDefaultSettings_(sheet);
  return {
    settings: readAllSettings_(sheet),
    supportedTokens: KNOWN_MERGE_TOKENS
  };
}

function adminSaveSetting(token, setting) {
  requireAuth_(token, 'Superadmin');
  setting = setting || {};
  const sheet = getSettingsSheetReady_();
  const key = String(setting.key || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const label = String(setting.label || '').trim();
  const category = String(setting.category || 'Template Surat').trim();
  const value = String(setting.value || '').trim();
  if (!key || !label) throw new Error('Kode Key dan Nama Parameter wajib diisi.');

  let status = value ? 'Aktif' : 'Belum diisi';
  let mergeTokens = '';
  const driveId = extractDriveId_(value);

  if (category === 'Template Surat' && driveId) {
    const scan = inspectTemplateDocument_(driveId);
    mergeTokens = scan.tokens.join(', ');
    status = scan.warnings.length ? 'Perlu Cek: ' + scan.warnings.join('; ') : 'Siap (' + scan.tokens.length + ' field)';
  } else if (category === 'Folder Drive' && driveId) {
    try {
      const f = DriveApp.getFolderById(driveId);
      status = 'OK - ' + f.getName();
    } catch (err) {
      status = 'Error Folder: ' + errorMessage_(err);
    }
  }

  upsertSettingRow_(sheet, {
    key: key,
    label: label,
    category: category,
    value: value,
    driveId: driveId,
    mergeTokens: mergeTokens,
    status: status
  });
  return { success: true, message: 'Pengaturan ' + label + ' berhasil disimpan.', settings: readAllSettings_(sheet) };
}

function adminUploadTemplateFile(token, key, label, category, file) {
  requireAuth_(token, 'Superadmin');
  if (!file || !file.base64 || !file.name) throw new Error('File template wajib dipilih.');
  const base64 = String(file.base64).replace(/^data:[^,]+,/, '');
  const bytes = Utilities.base64Decode(base64);
  if (!bytes.length) throw new Error('File template kosong.');
  if (bytes.length > CFG.MAX_TEMPLATE_BYTES) throw new Error('Ukuran file template maksimal 5 MB.');

  const cleanKey = String(key || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const cleanLabel = String(label || cleanKey).trim();
  if (!cleanKey) throw new Error('Kode Key template wajib diisi.');

  const ext = String(file.name).toLowerCase().split('.').pop();
  if (['docx', 'doc'].indexOf(ext) === -1) {
    throw new Error('Unggah template berformat .docx atau .doc agar dapat dikonversi menjadi Google Docs untuk Mail Merge.');
  }

  const mime = ext === 'docx'
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : 'application/msword';
  const docTitle = cleanLabel + ' - ' + Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyyMMdd-HHmm');
  const blob = Utilities.newBlob(bytes, mime, file.name);

  if (typeof Drive === 'undefined' || !Drive.Files || typeof Drive.Files.create !== 'function') {
    throw new Error('Layanan Drive API v3 belum aktif pada Apps Script. Aktifkan di Services > Drive API v3, atau tempel link Google Docs.');
  }

  const created = Drive.Files.create(
    { name: docTitle, mimeType: 'application/vnd.google-apps.document' },
    blob,
    { fields: 'id,name,webViewLink' }
  );
  const newId = created && created.id;
  if (!newId) throw new Error('Gagal mengonversi file Word menjadi Google Docs.');

  const docUrl = 'https://docs.google.com/document/d/' + newId + '/edit';
  const scan = inspectTemplateDocument_(newId);
  const status = scan.warnings.length ? 'Perlu Cek: ' + scan.warnings.join('; ') : 'Siap (' + scan.tokens.length + ' field)';

  const sheet = getSettingsSheetReady_();
  upsertSettingRow_(sheet, {
    key: cleanKey,
    label: cleanLabel,
    category: category || 'Template Surat',
    value: docUrl,
    driveId: newId,
    mergeTokens: scan.tokens.join(', '),
    status: status
  });

  return {
    success: true,
    message: 'Template berhasil diunggah, dikonversi ke Google Docs, dan di-scan (' + scan.tokens.length + ' placeholder Mail Merge terbaca).',
    scan: scan,
    settings: readAllSettings_(sheet)
  };
}

function adminCreateDriveFolder(token, key, label, folderName) {
  requireAuth_(token, 'Superadmin');
  const cleanKey = String(key || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const cleanName = String(folderName || '').trim();
  if (!cleanKey || !cleanName) throw new Error('Kode Key dan nama folder baru wajib diisi.');

  const folder = DriveApp.createFolder(cleanName);
  const sheet = getSettingsSheetReady_();
  upsertSettingRow_(sheet, {
    key: cleanKey,
    label: String(label || cleanName).trim(),
    category: 'Folder Drive',
    value: folder.getUrl(),
    driveId: folder.getId(),
    status: 'OK - ' + folder.getName()
  });
  return { success: true, message: 'Folder "' + folder.getName() + '" berhasil dibuat di Google Drive.', settings: readAllSettings_(sheet) };
}

function adminScanTemplateMerge(token, key) {
  requireAuth_(token, 'Superadmin');
  const sheet = getSettingsSheetReady_();
  const entries = readAllSettings_(sheet);
  const targets = key ? entries.filter(e => e.key === key) : entries.filter(e => e.category === 'Template Surat' && e.driveId);
  if (!targets.length) throw new Error('Template yang akan di-scan tidak ditemukan.');

  let lastScan = null;
  targets.forEach(entry => {
    if (!entry.driveId) return;
    const scan = inspectTemplateDocument_(entry.driveId);
    lastScan = scan;
    upsertSettingRow_(sheet, {
      key: entry.key,
      mergeTokens: scan.tokens.join(', '),
      status: scan.warnings.length ? 'Perlu Cek: ' + scan.warnings.join('; ') : 'Siap (' + scan.tokens.length + ' field)'
    });
  });

  return { success: true, scan: lastScan, settings: readAllSettings_(sheet) };
}

function adminDeleteSetting(token, key) {
  requireAuth_(token, 'Superadmin');
  const cleanKey = String(key || '').trim();
  const coreKeys = Object.keys(SETTING_KEYS).map(k => SETTING_KEYS[k]);
  if (coreKeys.indexOf(cleanKey) !== -1) {
    throw new Error('Parameter inti sistem (' + cleanKey + ') tidak dapat dihapus. Anda dapat mengubah link/file-nya.');
  }
  const sheet = getSettingsSheetReady_();
  const row = findSettingRowByKey_(sheet, cleanKey);
  if (!row) throw new Error('Parameter tidak ditemukan.');
  sheet.deleteRow(row);
  return { success: true, message: 'Parameter ' + cleanKey + ' berhasil dihapus.', settings: readAllSettings_(sheet) };
}

/* ADMIN DASHBOARD & FAST QUEUE API */
function writeAdminProgress_(progressId, stage, message, percent, done, error) {
  const id = String(progressId || '').trim(); if (!/^[a-zA-Z0-9_-]{8,100}$/.test(id)) return;
  try { CacheService.getScriptCache().put('ADMIN_PROGRESS_' + id, JSON.stringify({ stage: Number(stage) || 0, message: String(message || ''), percent: Number(percent) || 0, done: !!done, success: !error, error: String(error || '') }), 600); } catch (err) { console.warn('Progress admin tidak dapat disimpan: ' + errorMessage_(err)); }
}

function getAdminProcessProgress(token, progressId) {
  requireAuth_(token); const id = String(progressId || '').trim(); if (!/^[a-zA-Z0-9_-]{8,100}$/.test(id)) throw new Error('ID proses admin tidak valid.');
  const raw = CacheService.getScriptCache().get('ADMIN_PROGRESS_' + id);
  if (!raw) return { stage: 0, message: 'Menyiapkan proses administrasi...', percent: 3, done: false, success: true };
  try { return JSON.parse(raw); } catch (err) { return { stage: 0, message: 'Proses administrasi sedang berjalan...', percent: 5, done: false, success: true }; }
}

function adminGetDashboard(token, searchText) {
  const currentUser = requireAuth_(token);
  const branding = getBrandingConfig_();
  const ss = getSpreadsheet_(), form = ss.getSheetByName(CFG.FORM_SHEET), authorSheet = ss.getSheetByName(CFG.AUTHORS_SHEET);
  if (!form || form.getLastRow() < CFG.DATA_START_ROW) {
    return { currentUser: currentUser, branding: branding, stats: { total: 0, waiting: 0, accepted: 0, loaIssued: 0, invoiceIssued: 0, receiptIssued: 0 }, records: [], totalFiltered: 0, hasQueued: false };
  }

  const C = getFormColMap_(form);
  const last = form.getLastRow(), rowCount = last - CFG.DATA_START_ROW + 1;
  const raw = form.getRange(CFG.DATA_START_ROW, 1, rowCount, C.lastCol).getValues();
  const display = form.getRange(CFG.DATA_START_ROW, 1, rowCount, C.lastCol).getDisplayValues();
  const paymentRich = C.PAYMENT ? form.getRange(CFG.DATA_START_ROW, C.PAYMENT, rowCount, 1).getRichTextValues() : null;
  const copyrightRich = C.COPYRIGHT ? form.getRange(CFG.DATA_START_ROW, C.COPYRIGHT, rowCount, 1).getRichTextValues() : null;
  const loaRich = C.LOA_STATUS_URL ? form.getRange(CFG.DATA_START_ROW, C.LOA_STATUS_URL, rowCount, 1).getRichTextValues() : null;
  const invoiceRich = C.INVOICE_STATUS_URL ? form.getRange(CFG.DATA_START_ROW, C.INVOICE_STATUS_URL, rowCount, 1).getRichTextValues() : null;
  const receiptRich = C.RECEIPT_STATUS_URL ? form.getRange(CFG.DATA_START_ROW, C.RECEIPT_STATUS_URL, rowCount, 1).getRichTextValues() : null;

  const authorMap = buildAuthorMap_(authorSheet), all = [];
  const val = (arr, col) => (col ? arr[col - 1] : '');

  raw.forEach((r, i) => {
    const reg = String(val(r, C.REGISTRATION) || '').trim(); if (!reg) return;
    const authors = authorMap[reg] || { names: [], correspondingAuthor: '', correspondingInstitution: '' };
    all.push({
      rowNumber: CFG.DATA_START_ROW + i,
      timestamp: val(display[i], C.TIMESTAMP),
      email: String(val(r, C.EMAIL) || ''),
      title: String(val(r, C.TITLE) || ''),
      amount: val(display[i], C.AMOUNT),
      paymentUrl: (paymentRich && getRichTextLink_(paymentRich[i][0])) || String(val(r, C.PAYMENT) || ''),
      copyrightUrl: (copyrightRich && getRichTextLink_(copyrightRich[i][0])) || String(val(r, C.COPYRIGHT) || ''),
      registration: reg,
      authors: authors.names,
      correspondingAuthor: authors.correspondingAuthor,
      correspondingInstitution: authors.correspondingInstitution,
      volume: String(val(r, C.VOLUME) || ''),
      issue: String(val(r, C.ISSUE) || ''),
      publicationMonth: String(val(r, C.PUBLICATION_MONTH) || ''),
      publicationYear: String(val(r, C.PUBLICATION_YEAR) || ''),
      loaNumber: String(val(r, C.LOA_NUMBER) || ''),
      verification: String(val(r, C.VERIFICATION) || ''),
      loaStatus: String(val(r, C.LOA_STATUS) || ''),
      loaStatusUrl: (loaRich && getRichTextLink_(loaRich[i][0])) || String(val(r, C.LOA_STATUS_URL) || ''),
      loaPdfUrl: String(val(r, C.LOA_PDF_URL) || ''),
      loaEmail: String(val(r, C.LOA_EMAIL_STATUS) || ''),
      invoiceNumber: String(val(r, C.INVOICE_NUMBER) || ''),
      invoiceAction: String(val(r, C.INVOICE_ACTION) || ''),
      invoiceStatus: String(val(r, C.INVOICE_STATUS) || ''),
      invoiceStatusUrl: (invoiceRich && getRichTextLink_(invoiceRich[i][0])) || String(val(r, C.INVOICE_STATUS_URL) || ''),
      invoicePdfUrl: String(val(r, C.INVOICE_PDF_URL) || ''),
      invoiceEmail: String(val(r, C.INVOICE_EMAIL_STATUS) || ''),
      receiptNumber: String(val(r, C.RECEIPT_NUMBER) || ''),
      receiptAction: String(val(r, C.RECEIPT_ACTION) || ''),
      receiptStatus: String(val(r, C.RECEIPT_STATUS) || ''),
      receiptStatusUrl: (receiptRich && getRichTextLink_(receiptRich[i][0])) || String(val(r, C.RECEIPT_STATUS_URL) || ''),
      receiptPdfUrl: String(val(r, C.RECEIPT_PDF_URL) || ''),
      receiptEmail: String(val(r, C.RECEIPT_EMAIL_STATUS) || ''),
      verifiedBy: String(val(r, C.VERIFIED_BY) || '')
    });
  });

  const hasQueued = all.some(x =>
    x.loaStatus === 'Menunggu Proses' ||
    x.invoiceStatus === 'Menunggu Proses' ||
    x.receiptStatus === 'Menunggu Proses'
  );

  const stats = {
    total: all.length,
    waiting: all.filter(x => !x.verification).length,
    accepted: all.filter(x => x.verification === 'Diterima').length,
    loaIssued: all.filter(x => x.loaStatus === 'LoA Terbit').length,
    invoiceIssued: all.filter(x => x.invoiceStatus === 'Invoice Terbit').length,
    receiptIssued: all.filter(x => x.receiptStatus === 'Kuitansi Terbit').length
  };

  const q = String(searchText || '').trim().toLowerCase();
  let filtered = all.slice().reverse();
  if (q) {
    filtered = filtered.filter(x => [x.registration, x.email, x.title, x.authors.join(' '), x.correspondingAuthor, x.correspondingInstitution, x.verification, x.loaStatus, x.invoiceStatus, x.receiptStatus].join(' ').toLowerCase().indexOf(q) !== -1);
  }
  return { currentUser: currentUser, branding: branding, stats: stats, records: filtered.slice(0, 300), totalFiltered: filtered.length, hasQueued: hasQueued };
}

/**
 * Verifikasi cepat & simpan: hanya menyimpan status verifikasi + data publikasi ke Sheet,
 * lalu menjadwalkan trigger latar belakang agar pembuatan PDF & pengiriman email berjalan otomatis.
 */
function adminQueueVerification(token, registration, actions, updates) {
  const actor = requireAuth_(token);
  actions = actions || {};
  updates = updates || {};
  const reg = String(registration || '').trim();
  if (!reg) throw new Error('Nomor registrasi tidak valid.');

  const doInvoice = Boolean(actions.invoice);
  const doReceipt = Boolean(actions.receipt);
  const doLoa = Boolean(actions.loa);
  if (!doInvoice && !doReceipt && !doLoa) {
    throw new Error('Pilih minimal satu tindakan (Invoice, Kuitansi, atau LoA).');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Sistem sedang sibuk. Coba simpan kembali beberapa detik lagi.');
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET);
    const C = ensureQrColumnsAndRefreshMap_(form);
    const row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');

    if (doLoa) {
      const currentLoaStatus = String(form.getRange(row, C.LOA_STATUS).getValue() || '').trim();
      if (currentLoaStatus !== 'LoA Terbit') {
        const volume = String(updates.volume || '').trim();
        const issue = String(updates.issue || '').trim();
        const month = String(updates.publicationMonth || '').trim();
        const year = String(updates.publicationYear || '').trim();
        if (!volume || !issue || !month || !year) {
          throw new Error('Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit sebelum menyimpan verifikasi LoA.');
        }
        if (PUBLICATION_MONTHS_ID.indexOf(month) === -1) {
          throw new Error('Bulan Terbit harus dipilih menggunakan nama bulan Bahasa Indonesia.');
        }
        form.getRange(row, C.VOLUME).setValue(volume);
        form.getRange(row, C.ISSUE).setValue(issue);
        form.getRange(row, C.PUBLICATION_MONTH).setValue(month);
        form.getRange(row, C.PUBLICATION_YEAR).setValue(year);
      }
    }

    setLetterDateIfEmpty_(form, row);

    const queuedLabels = [];
    if (doInvoice && String(form.getRange(row, C.INVOICE_STATUS).getValue() || '').trim() !== 'Invoice Terbit') {
      form.getRange(row, C.INVOICE_ACTION).setValue('Kirim');
      applyStatusHighlight_(form, row, C.INVOICE_ACTION, 'Kirim');
      form.getRange(row, C.INVOICE_STATUS).setValue('Menunggu Proses');
      applyStatusHighlight_(form, row, C.INVOICE_STATUS, 'Menunggu Proses');
      ensureDocumentNumber_(form, row, 'invoice');
      queuedLabels.push('Invoice');
    }

    if (doReceipt && String(form.getRange(row, C.RECEIPT_STATUS).getValue() || '').trim() !== 'Kuitansi Terbit') {
      form.getRange(row, C.RECEIPT_ACTION).setValue('Kirim');
      applyStatusHighlight_(form, row, C.RECEIPT_ACTION, 'Kirim');
      form.getRange(row, C.RECEIPT_STATUS).setValue('Menunggu Proses');
      applyStatusHighlight_(form, row, C.RECEIPT_STATUS, 'Menunggu Proses');
      ensureDocumentNumber_(form, row, 'receipt');
      queuedLabels.push('Kuitansi');
    }

    if (doLoa && String(form.getRange(row, C.LOA_STATUS).getValue() || '').trim() !== 'LoA Terbit') {
      form.getRange(row, C.VERIFICATION).setValue('Diterima');
      applyStatusHighlight_(form, row, C.VERIFICATION, 'Diterima');
      form.getRange(row, C.LOA_STATUS).setValue('Menunggu Proses');
      applyStatusHighlight_(form, row, C.LOA_STATUS, 'Menunggu Proses');
      ensureDocumentNumber_(form, row, 'loa');
      queuedLabels.push('LoA');
    }

    if (C.VERIFIED_BY && actor && actor.username) {
      form.getRange(row, C.VERIFIED_BY).setValue(actor.username + ' (' + dateTimeId_(new Date()) + ')');
    }

    if (!queuedLabels.length) {
      return { success: true, queued: false, message: 'Semua dokumen yang dipilih sudah terbit sebelumnya.' };
    }

    const scheduled = scheduleBackgroundWorker_(1000);
    return {
      success: true,
      queued: true,
      scheduled: scheduled,
      message: 'Verifikasi tersimpan (' + queuedLabels.join(', ') + '). Pembuatan PDF dan pengiriman email sedang diproses otomatis di latar belakang.'
    };
  } finally {
    lock.releaseLock();
  }
}

function adminProcessQueueRow(token, registration) {
  requireAuth_(token);
  const reg = String(registration || '').trim();
  if (!reg) throw new Error('Nomor registrasi tidak valid.');

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { success: true, deferred: true, message: 'Sedang diproses oleh antrian lain.' };
  }

  const processed = [];
  const errors = [];
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET);
    const C = ensureQrColumnsAndRefreshMap_(form);
    const row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');

    const tasks = [
      { kind: 'Invoice', actionCol: C.INVOICE_ACTION, expected: 'Kirim', statusCol: C.INVOICE_STATUS, done: 'Invoice Terbit', emailCol: C.INVOICE_EMAIL_STATUS, pdfCol: C.INVOICE_PDF_URL },
      { kind: 'Kuitansi', actionCol: C.RECEIPT_ACTION, expected: 'Kirim', statusCol: C.RECEIPT_STATUS, done: 'Kuitansi Terbit', emailCol: C.RECEIPT_EMAIL_STATUS, pdfCol: C.RECEIPT_PDF_URL },
      { kind: 'LoA', actionCol: C.VERIFICATION, expected: 'Diterima', statusCol: C.LOA_STATUS, done: 'LoA Terbit', emailCol: C.LOA_EMAIL_STATUS, pdfCol: C.LOA_PDF_URL }
    ];

    tasks.forEach(task => {
      if (!task.actionCol) return;
      const act = String(form.getRange(row, task.actionCol).getValue() || '').trim();
      if (act !== task.expected) return;
      const st = String(form.getRange(row, task.statusCol).getValue() || '').trim();
      const em = String(form.getRange(row, task.emailCol).getValue() || '').trim();
      const pdf = String(form.getRange(row, task.pdfCol).getValue() || '').trim();
      if (st === task.done && em.startsWith('Terkirim -') && isDriveFileUrl_(pdf)) return;
      try {
        processSheetStatusAction_(form, row, task.actionCol);
        processed.push(task.kind);
      } catch (err) {
        errors.push(task.kind + ': ' + errorMessage_(err));
      }
    });

    SpreadsheetApp.flush();

    // Hapus trigger cadangan jika sudah tidak ada baris berstatus Menunggu Proses
    const last = form.getLastRow();
    let stillQueued = false;
    if (last >= CFG.DATA_START_ROW) {
      const checkCols = [C.LOA_STATUS, C.INVOICE_STATUS, C.RECEIPT_STATUS].filter(Boolean);
      for (let i = 0; i < checkCols.length; i++) {
        const vals = form.getRange(CFG.DATA_START_ROW, checkCols[i], last - CFG.DATA_START_ROW + 1, 1).getDisplayValues();
        if (vals.some(v => String(v[0] || '').trim() === 'Menunggu Proses')) {
          stillQueued = true;
          break;
        }
      }
    }
    if (!stillQueued) {
      ScriptApp.getProjectTriggers().forEach(t => {
        if (t.getHandlerFunction() === 'processQueuedDocumentsWorker') {
          try { ScriptApp.deleteTrigger(t); } catch (err) {}
        }
      });
    }

    return {
      success: errors.length === 0,
      processed: processed,
      errors: errors,
      message: processed.length ? 'Selesai diproses (' + processed.join(', ') + ').' : 'Antrian sudah selesai diproses.'
    };
  } finally {
    lock.releaseLock();
  }
}

function scheduleBackgroundWorker_(delayMs) {
  try {
    const existing = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'processQueuedDocumentsWorker');
    if (existing.length > 0) return true;
    ScriptApp.newTrigger('processQueuedDocumentsWorker').timeBased().after(Math.max(1000, Number(delayMs) || 1000)).create();
    return true;
  } catch (err) {
    console.warn('Trigger latar belakang gagal dibuat: ' + errorMessage_(err));
    return false;
  }
}

function processQueuedDocumentsWorker() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'processQueuedDocumentsWorker') {
      try { ScriptApp.deleteTrigger(t); } catch (err) {}
    }
  });
  executeMissingOutputsInternal_(true);
}

function adminIssueLoA(token, registration, updates, progressId) {
  requireAuth_(token); updates = updates || {}; writeAdminProgress_(progressId, 0, 'Memvalidasi data publikasi...', 8, false, '');
  const reg = String(registration || '').trim(); if (!reg) throw new Error('Nomor registrasi tidak valid.');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) throw new Error('Sistem sedang memproses pengajuan lain.');
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET), C = getFormColMap_(form), row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');
    if (String(form.getRange(row, C.LOA_STATUS).getValue() || '') === 'LoA Terbit') throw new Error('LoA sudah diterbitkan.');
    const volume = String(updates.volume || '').trim(), issue = String(updates.issue || '').trim(), month = String(updates.publicationMonth || '').trim(), year = String(updates.publicationYear || '').trim();
    if (!volume || !issue || !month || !year) throw new Error('Volume, Issue, Bulan Terbit, dan Tahun Terbit wajib diisi.');
    if (PUBLICATION_MONTHS_ID.indexOf(month) === -1) throw new Error('Bulan Terbit harus menggunakan nama bulan Bahasa Indonesia.');
    form.getRange(row, C.VOLUME).setValue(volume);
    form.getRange(row, C.ISSUE).setValue(issue);
    form.getRange(row, C.PUBLICATION_MONTH).setValue(month);
    form.getRange(row, C.PUBLICATION_YEAR).setValue(year);
    form.getRange(row, C.VERIFICATION).setValue('Diterima'); applyStatusHighlight_(form, row, C.VERIFICATION, 'Diterima');
    writeAdminProgress_(progressId, 1, 'Membuat PDF LoA dan mengirim email...', 42, false, '');
    processSheetStatusAction_(form, row, C.VERIFICATION, progressId);
    writeAdminProgress_(progressId, 1, 'LoA terbit dan email terkirim.', 100, true, '');
    return { success: true, message: 'Verifikasi berhasil dan LoA telah diterbitkan.' };
  } catch (err) {
    writeAdminProgress_(progressId, 1, 'Penerbitan LoA gagal: ' + errorMessage_(err), 100, true, errorMessage_(err));
    throw new Error(errorMessage_(err));
  } finally { lock.releaseLock(); }
}

function adminSendInvoice(token, registration, progressId) {
  requireAuth_(token); writeAdminProgress_(progressId, 0, 'Menyiapkan Invoice...', 8, false, '');
  const reg = String(registration || '').trim(); if (!reg) throw new Error('Nomor registrasi tidak valid.');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) throw new Error('Sistem sedang memproses pengajuan lain.');
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET), C = getFormColMap_(form), row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');
    if (String(form.getRange(row, C.INVOICE_STATUS).getValue() || '') === 'Invoice Terbit') throw new Error('Invoice sudah diterbitkan.');
    form.getRange(row, C.INVOICE_ACTION).setValue('Kirim'); applyStatusHighlight_(form, row, C.INVOICE_ACTION, 'Kirim');
    writeAdminProgress_(progressId, 1, 'Membuat PDF Invoice dan mengirim email...', 42, false, '');
    processSheetStatusAction_(form, row, C.INVOICE_ACTION, progressId);
    writeAdminProgress_(progressId, 1, 'Invoice terbit dan email terkirim.', 100, true, '');
    return { success: true, message: 'Invoice berhasil diterbitkan dan diproses.' };
  } catch (err) {
    writeAdminProgress_(progressId, 1, 'Pengiriman Invoice gagal: ' + errorMessage_(err), 100, true, errorMessage_(err));
    throw new Error(errorMessage_(err));
  } finally { lock.releaseLock(); }
}

function adminSendReceipt(token, registration, progressId) {
  requireAuth_(token); writeAdminProgress_(progressId, 0, 'Menyiapkan Kuitansi...', 8, false, '');
  const reg = String(registration || '').trim(); if (!reg) throw new Error('Nomor registrasi tidak valid.');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) throw new Error('Sistem sedang memproses pengajuan lain.');
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET), C = getFormColMap_(form), row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');
    if (String(form.getRange(row, C.RECEIPT_STATUS).getValue() || '') === 'Kuitansi Terbit') throw new Error('Kuitansi sudah diterbitkan.');
    form.getRange(row, C.RECEIPT_ACTION).setValue('Kirim'); applyStatusHighlight_(form, row, C.RECEIPT_ACTION, 'Kirim');
    writeAdminProgress_(progressId, 1, 'Membuat PDF Kuitansi dan mengirim email...', 42, false, '');
    processSheetStatusAction_(form, row, C.RECEIPT_ACTION, progressId);
    writeAdminProgress_(progressId, 1, 'Kuitansi terbit dan email terkirim.', 100, true, '');
    return { success: true, message: 'Kuitansi berhasil diterbitkan dan diproses.' };
  } catch (err) {
    writeAdminProgress_(progressId, 1, 'Penerbitan Kuitansi gagal: ' + errorMessage_(err), 100, true, errorMessage_(err));
    throw new Error(errorMessage_(err));
  } finally { lock.releaseLock(); }
}

function adminExecuteAll(token, registration, updates, progressId) {
  requireAuth_(token); writeAdminProgress_(progressId, 0, 'Memeriksa data pengajuan...', 5, false, '');
  const reg = String(registration || '').trim(); if (!reg) throw new Error('Nomor registrasi tidak valid.');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) throw new Error('Sistem sedang memproses pengajuan lain.');
  try {
    const form = getSpreadsheet_().getSheetByName(CFG.FORM_SHEET), C = getFormColMap_(form), row = findRowByRegistration_(form, reg);
    if (!row) throw new Error('Data pengajuan tidak ditemukan.');
    updates = updates || {};
    const currentLoA = String(form.getRange(row, C.LOA_STATUS).getValue() || '').trim();
    if (currentLoA !== 'LoA Terbit') {
      const volume = String(updates.volume || '').trim(), issue = String(updates.issue || '').trim(), month = String(updates.publicationMonth || '').trim(), year = String(updates.publicationYear || '').trim();
      if (!volume || !issue || !month || !year) throw new Error('Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit LoA.');
      if (PUBLICATION_MONTHS_ID.indexOf(month) === -1) throw new Error('Bulan Terbit harus dipilih menggunakan nama bulan Bahasa Indonesia.');
      form.getRange(row, C.VOLUME).setValue(volume);
      form.getRange(row, C.ISSUE).setValue(issue);
      form.getRange(row, C.PUBLICATION_MONTH).setValue(month);
      form.getRange(row, C.PUBLICATION_YEAR).setValue(year);
    }
    setLetterDateIfEmpty_(form, row);
    const isComplete = (status, email, pdf, done, number) => status === done && email.startsWith('Terkirim -') && isDriveFileUrl_(pdf) && !!String(number || '').trim();
    const invoiceComplete = isComplete(String(form.getRange(row, C.INVOICE_STATUS).getValue() || '').trim(), String(form.getRange(row, C.INVOICE_EMAIL_STATUS).getValue() || '').trim(), String(form.getRange(row, C.INVOICE_PDF_URL).getValue() || '').trim(), 'Invoice Terbit', form.getRange(row, C.INVOICE_NUMBER).getDisplayValue());
    const receiptComplete = isComplete(String(form.getRange(row, C.RECEIPT_STATUS).getValue() || '').trim(), String(form.getRange(row, C.RECEIPT_EMAIL_STATUS).getValue() || '').trim(), String(form.getRange(row, C.RECEIPT_PDF_URL).getValue() || '').trim(), 'Kuitansi Terbit', form.getRange(row, C.RECEIPT_NUMBER).getDisplayValue());
    const loaComplete = isComplete(String(form.getRange(row, C.LOA_STATUS).getValue() || '').trim(), String(form.getRange(row, C.LOA_EMAIL_STATUS).getValue() || '').trim(), String(form.getRange(row, C.LOA_PDF_URL).getValue() || '').trim(), 'LoA Terbit', form.getRange(row, C.LOA_NUMBER).getDisplayValue());

    if (!invoiceComplete) { form.getRange(row, C.INVOICE_ACTION).setValue('Kirim'); applyStatusHighlight_(form, row, C.INVOICE_ACTION, 'Kirim'); ensureDocumentNumber_(form, row, 'invoice'); }
    if (!receiptComplete) { form.getRange(row, C.RECEIPT_ACTION).setValue('Kirim'); applyStatusHighlight_(form, row, C.RECEIPT_ACTION, 'Kirim'); ensureDocumentNumber_(form, row, 'receipt'); }
    if (!loaComplete) ensureDocumentNumber_(form, row, 'loa');

    const results = [], errors = [];
    writeAdminProgress_(progressId, 1, 'Tahap 1 dari 3: menerbitkan dan mengirim Invoice...', 22, false, '');
    try { if (!invoiceComplete) { processSheetStatusAction_(form, row, C.INVOICE_ACTION, progressId); results.push('Invoice: diproses'); } else results.push('Invoice: sudah lengkap'); } catch (err) { errors.push('Invoice: ' + errorMessage_(err)); }
    writeAdminProgress_(progressId, 2, 'Tahap 2 dari 3: menerbitkan dan mengirim Kuitansi...', 52, false, '');
    try { if (!receiptComplete) { processSheetStatusAction_(form, row, C.RECEIPT_ACTION, progressId); results.push('Kuitansi: diproses'); } else results.push('Kuitansi: sudah lengkap'); } catch (err) { errors.push('Kuitansi: ' + errorMessage_(err)); }
    writeAdminProgress_(progressId, 3, 'Tahap 3 dari 3: memverifikasi dan menerbitkan LoA...', 82, false, '');
    try {
      if (!loaComplete) {
        form.getRange(row, C.VERIFICATION).setValue('Diterima'); applyStatusHighlight_(form, row, C.VERIFICATION, 'Diterima');
        processSheetStatusAction_(form, row, C.VERIFICATION, progressId); results.push('LoA: diproses');
      } else results.push('LoA: sudah lengkap');
    } catch (err) { errors.push('LoA: ' + errorMessage_(err)); }

    const statuses = {
      verification: String(form.getRange(row, C.VERIFICATION).getValue() || ''),
      loaStatus: String(form.getRange(row, C.LOA_STATUS).getValue() || ''), loaEmail: String(form.getRange(row, C.LOA_EMAIL_STATUS).getValue() || ''),
      invoiceStatus: String(form.getRange(row, C.INVOICE_STATUS).getValue() || ''), invoiceEmail: String(form.getRange(row, C.INVOICE_EMAIL_STATUS).getValue() || ''),
      receiptStatus: String(form.getRange(row, C.RECEIPT_STATUS).getValue() || ''), receiptEmail: String(form.getRange(row, C.RECEIPT_EMAIL_STATUS).getValue() || '')
    };
    const message = results.concat(errors).join(' | ');
    writeAdminProgress_(progressId, 3, errors.length ? 'Sebagian proses terkendala.' : 'Semua proses selesai.', 100, true, errors.join(' | '));
    return { success: errors.length === 0, message: message || 'Tidak ada proses baru.', statuses: statuses, errors: errors };
  } catch (err) {
    writeAdminProgress_(progressId, 0, 'Eksekusi semua gagal: ' + errorMessage_(err), 100, true, errorMessage_(err));
    throw new Error(errorMessage_(err));
  } finally { lock.releaseLock(); }
}

function executeMissingOutputs() {
  executeMissingOutputsInternal_(false);
}

function executeMissingOutputsInternal_(isBackgroundWorker) {
  const ss = getSpreadsheet_(), sheet = ss.getSheetByName(CFG.FORM_SHEET);
  if (!sheet || sheet.getLastRow() < CFG.DATA_START_ROW) {
    if (!isBackgroundWorker) ss.toast('Belum ada data pengajuan untuk diproses.', 'Sistem ELEMENTAR', 7);
    return;
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) {
    if (isBackgroundWorker) scheduleBackgroundWorker_(5000);
    else ss.toast('Sistem sedang menjalankan proses lain.', 'Sistem ELEMENTAR', 8);
    return;
  }

  const C = getFormColMap_(sheet);
  const started = Date.now(), maxRunMs = 210000;
  let loaDone = 0, invoiceDone = 0, receiptDone = 0, failed = 0, remaining = 0;
  const errors = [];

  try {
    const last = sheet.getLastRow();
    for (let row = CFG.DATA_START_ROW; row <= last; row++) {
      const reg = String(sheet.getRange(row, C.REGISTRATION).getDisplayValue() || '').trim(); if (!reg) continue;
      if (Date.now() - started > maxRunMs) { remaining++; continue; }
      const tasks = [
        { kind: 'Invoice', type: 'invoice', actionCol: C.INVOICE_ACTION, active: String(sheet.getRange(row, C.INVOICE_ACTION).getValue() || '').trim() === 'Kirim', statusCol: C.INVOICE_STATUS, linkCol: C.INVOICE_STATUS_URL, pdfCol: C.INVOICE_PDF_URL, emailCol: C.INVOICE_EMAIL_STATUS, numberCol: C.INVOICE_NUMBER, done: 'Invoice Terbit' },
        { kind: 'Kuitansi', type: 'receipt', actionCol: C.RECEIPT_ACTION, active: String(sheet.getRange(row, C.RECEIPT_ACTION).getValue() || '').trim() === 'Kirim', statusCol: C.RECEIPT_STATUS, linkCol: C.RECEIPT_STATUS_URL, pdfCol: C.RECEIPT_PDF_URL, emailCol: C.RECEIPT_EMAIL_STATUS, numberCol: C.RECEIPT_NUMBER, done: 'Kuitansi Terbit' },
        { kind: 'LoA', type: 'loa', actionCol: C.VERIFICATION, active: String(sheet.getRange(row, C.VERIFICATION).getValue() || '').trim() === 'Diterima', statusCol: C.LOA_STATUS, linkCol: C.LOA_STATUS_URL, pdfCol: C.LOA_PDF_URL, emailCol: C.LOA_EMAIL_STATUS, numberCol: C.LOA_NUMBER, done: 'LoA Terbit' }
      ];
      tasks.forEach(task => {
        if (!task.active) return;
        const status = String(sheet.getRange(row, task.statusCol).getValue() || '').trim();
        const email = String(sheet.getRange(row, task.emailCol).getValue() || '').trim();
        const pdf = String(sheet.getRange(row, task.pdfCol).getValue() || '').trim();
        const number = String(sheet.getRange(row, task.numberCol).getDisplayValue() || '').trim();
        if (!(status === task.done && email.startsWith('Terkirim -') && isDriveFileUrl_(pdf) && number)) ensureDocumentNumber_(sheet, row, task.type);
      });
      tasks.forEach(task => {
        if (!task.active) return;
        const status = String(sheet.getRange(row, task.statusCol).getValue() || '').trim();
        const linkUrl = getCellLink_(sheet, row, task.linkCol) || String(sheet.getRange(row, task.linkCol).getValue() || '').trim();
        const pdf = String(sheet.getRange(row, task.pdfCol).getValue() || '').trim();
        const email = String(sheet.getRange(row, task.emailCol).getValue() || '').trim();
        if (status === task.done && linkUrl && pdf && email.startsWith('Terkirim -')) return;
        if (Date.now() - started > maxRunMs) { remaining++; return; }
        try {
          processSheetStatusAction_(sheet, row, task.actionCol);
          if (task.kind === 'LoA') loaDone++; else if (task.kind === 'Invoice') invoiceDone++; else receiptDone++;
        } catch (err) {
          failed++; errors.push(reg + ' (' + task.kind + '): ' + errorMessage_(err));
          console.error('Eksekusi ' + task.kind + ' ' + reg + ': ' + errorMessage_(err));
        }
      });
    }
  } finally {
    lock.releaseLock();
  }

  if (remaining > 0 && isBackgroundWorker) {
    scheduleBackgroundWorker_(2000);
  }
  if (!isBackgroundWorker) {
    let summary = 'Selesai. LoA: ' + loaDone + ', Invoice: ' + invoiceDone + ', Kuitansi: ' + receiptDone + ', gagal: ' + failed + '.';
    if (remaining) summary += ' Sebagian baris belum diproses karena batas waktu aman.';
    if (errors.length) summary += ' Contoh kendala: ' + errors.slice(0, 2).join(' | ');
    if (!loaDone && !invoiceDone && !receiptDone && !failed && !remaining) summary = 'Tidak ada keluaran yang perlu diproses.';
    ss.toast(summary, 'Eksekusi Kolom Kosong', 10);
  }
}

function buildAuthorMap_(sheet) {
  const map = {}; if (!sheet || sheet.getLastRow() < CFG.DATA_START_ROW) return map;
  const A = getAuthorColMap_(sheet);
  const rows = sheet.getRange(CFG.DATA_START_ROW, 1, sheet.getLastRow() - CFG.DATA_START_ROW + 1, A.lastCol).getDisplayValues();
  rows.forEach(r => {
    const name = String(r[A.NAME - 1] || '').trim(), institution = String(r[A.INSTITUTION - 1] || '').trim(), corr = String(r[A.CORRESPONDING - 1] || '').trim().toLowerCase(), reg = String(r[A.REGISTRATION - 1] || '').trim();
    if (!name || !reg) return; if (!map[reg]) map[reg] = { names: [], details: [], correspondingAuthor: '', correspondingInstitution: '' };
    const isCorr = corr === 'ya' || corr === 'yes' || corr === 'true' || corr === '1';
    map[reg].names.push(name); map[reg].details.push({ name: name, institution: institution, corresponding: isCorr });
    if (!map[reg].correspondingAuthor && isCorr) { map[reg].correspondingAuthor = name; map[reg].correspondingInstitution = institution; }
  });
  Object.keys(map).forEach(reg => {
    if (!map[reg].correspondingAuthor && map[reg].details.length) {
      map[reg].correspondingAuthor = map[reg].details[0].name; map[reg].correspondingInstitution = map[reg].details[0].institution;
    }
  });
  return map;
}

/* SHEET EDIT TRIGGER */
function installEditTrigger_(ss) {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'handleFormSheetEdit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('handleFormSheetEdit').forSpreadsheet(ss).onEdit().create();
}

function handleFormSheetEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet(), sheetName = sheet.getName();
  if (sheetName === CFG.SETTINGS_SHEET && e.range.getRow() >= 2 && e.range.getNumRows() === 1) {
    handleDynamicSettingsEdit_(e);
    return;
  }
  if (sheetName !== CFG.FORM_SHEET || e.range.getRow() < CFG.DATA_START_ROW || e.range.getNumColumns() !== 1) return;
  const C = getFormColMap_(sheet);
  const col = e.range.getColumn(), firstRow = e.range.getRow(), rowCount = e.range.getNumRows();
  const watched = [C.VERIFICATION, C.INVOICE_ACTION, C.RECEIPT_ACTION, C.LOA_EMAIL_STATUS, C.INVOICE_EMAIL_STATUS, C.RECEIPT_EMAIL_STATUS].filter(Boolean);
  if (watched.indexOf(col) === -1) return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) { try { e.source.toast('Sistem sedang memproses pengajuan lain.', 'Sistem ELEMENTAR', 6); } catch (err) {} return; }
  try {
    for (let offset = 0; offset < rowCount; offset++) {
      const row = firstRow + offset;
      if (col === C.VERIFICATION) {
        const value = String(sheet.getRange(row, C.VERIFICATION).getValue() || '').trim();
        if (!value) {
          const reg = String(sheet.getRange(row, C.REGISTRATION).getValue() || '').trim();
          resetAdministrativeDataForRow_(sheet, row, reg);
          e.source.toast('Status Verifikasi dihapus. Kolom administrasi dikosongkan.', 'Sistem ELEMENTAR', 8);
          continue;
        }
        if (value !== 'Diterima') {
          sheet.getRange(row, C.VERIFICATION).clearContent(); applyStatusHighlight_(sheet, row, C.VERIFICATION, '');
          e.source.toast('Status verifikasi hanya boleh Diterima atau kosong.', 'Sistem ELEMENTAR', 6);
          continue;
        }
        if (String(sheet.getRange(row, C.LOA_STATUS).getValue() || '') === 'LoA Terbit') {
          applyStatusHighlight_(sheet, row, C.VERIFICATION, 'Diterima');
          e.source.toast('LoA untuk pengajuan ini sudah terbit.', 'Sistem ELEMENTAR', 6);
          continue;
        }
        const missing = [[C.VOLUME, 'Volume'], [C.ISSUE, 'Issue'], [C.PUBLICATION_MONTH, 'Bulan Terbit'], [C.PUBLICATION_YEAR, 'Tahun Terbit']]
          .filter(x => x[0] && !String(sheet.getRange(row, x[0]).getValue() || '').trim()).map(x => x[1]);
        if (missing.length) {
          sheet.getRange(row, C.VERIFICATION).clearContent(); applyStatusHighlight_(sheet, row, C.VERIFICATION, '');
          e.source.toast('LoA belum dapat diterbitkan. Lengkapi ' + missing.join(', ') + '.', 'Sistem ELEMENTAR', 8);
          continue;
        }
        applyStatusHighlight_(sheet, row, C.VERIFICATION, 'Diterima');
        processSheetStatusAction_(sheet, row, C.VERIFICATION);
        e.source.toast('Verifikasi dan penerbitan LoA selesai untuk ' + sheet.getRange(row, C.REGISTRATION).getDisplayValue() + '.', 'Sistem ELEMENTAR', 7);
      }
      if (col === C.INVOICE_ACTION) { processSheetStatusAction_(sheet, row, C.INVOICE_ACTION); continue; }
      if (col === C.RECEIPT_ACTION) { processSheetStatusAction_(sheet, row, C.RECEIPT_ACTION); continue; }
      if (col === C.LOA_EMAIL_STATUS && !String(sheet.getRange(row, C.LOA_EMAIL_STATUS).getValue() || '').trim()) {
        if (String(sheet.getRange(row, C.VERIFICATION).getValue() || '') === 'Diterima' && String(sheet.getRange(row, C.LOA_STATUS).getValue() || '') === 'LoA Terbit') {
          processLoA_(sheet, row); e.source.toast('Email LoA dikirim ulang.', 'Sistem ELEMENTAR', 7);
        }
      }
      if (col === C.INVOICE_EMAIL_STATUS && !String(sheet.getRange(row, C.INVOICE_EMAIL_STATUS).getValue() || '').trim()) {
        if (String(sheet.getRange(row, C.INVOICE_ACTION).getValue() || '') === 'Kirim' && String(sheet.getRange(row, C.INVOICE_STATUS).getValue() || '') === 'Invoice Terbit') {
          processInvoice_(sheet, row); e.source.toast('Email Invoice dikirim ulang.', 'Sistem ELEMENTAR', 7);
        }
      }
      if (col === C.RECEIPT_EMAIL_STATUS && !String(sheet.getRange(row, C.RECEIPT_EMAIL_STATUS).getValue() || '').trim()) {
        if (String(sheet.getRange(row, C.RECEIPT_ACTION).getValue() || '') === 'Kirim' && String(sheet.getRange(row, C.RECEIPT_STATUS).getValue() || '') === 'Kuitansi Terbit') {
          processReceipt_(sheet, row); e.source.toast('Email Kuitansi dikirim ulang.', 'Sistem ELEMENTAR', 7);
        }
      }
    }
  } catch (err) {
    e.source.toast(errorMessage_(err), 'Sistem ELEMENTAR', 9); console.error(err);
  } finally {
    lock.releaseLock();
  }
}

function handleDynamicSettingsEdit_(e) {
  const sheet = e.range.getSheet();
  ensureDynamicSettingsSheet_(sheet);
  const S = getSettingsColMap_(sheet);
  if (e.range.getColumn() !== S.VALUE) return;
  const row = e.range.getRow();
  const key = String(sheet.getRange(row, S.KEY).getDisplayValue() || '').trim();
  const category = String(sheet.getRange(row, S.CATEGORY).getDisplayValue() || '').trim();
  const rawVal = String(e.range.getDisplayValue() || e.range.getValue() || '').trim();
  const driveId = extractDriveId_(rawVal);
  sheet.getRange(row, S.DRIVE_ID).setValue(driveId);
  sheet.getRange(row, S.UPDATED_AT).setValue(dateTimeId_(new Date()));

  if (key === SETTING_KEYS.WEBAPP_FORM_URL) {
    if (!rawVal) {
      const admRow = findSettingRowByKey_(sheet, SETTING_KEYS.WEBAPP_ADMIN_URL);
      if (admRow) sheet.getRange(admRow, S.VALUE).clearContent();
    } else if (isValidAppsScriptWebAppUrl_(rawVal.split(/[?#]/)[0].replace(/\/+$/, ''))) {
      saveWebAppUrl_(rawVal);
    }
    return;
  }

  if (category === 'Template Surat' && driveId) {
    try {
      const scan = inspectTemplateDocument_(driveId);
      sheet.getRange(row, S.MERGE_TOKENS).setValue(scan.tokens.join(', '));
      sheet.getRange(row, S.STATUS).setValue(scan.warnings.length ? 'Perlu Cek: ' + scan.warnings.join('; ') : 'Siap (' + scan.tokens.length + ' field)');
      e.source.toast('Template di-scan: ' + scan.tokens.length + ' placeholder Mail Merge terbaca.', 'Sistem ELEMENTAR', 7);
    } catch (err) {
      sheet.getRange(row, S.STATUS).setValue('Error: ' + errorMessage_(err));
    }
  }
}

function processSheetStatusAction_(sheet, row, col, progressId) {
  const C = getFormColMap_(sheet);
  const registration = String(sheet.getRange(row, C.REGISTRATION).getDisplayValue() || '').trim();
  if (!registration) throw new Error('Nomor registrasi pada baris sheet tidak ditemukan.');

  if (col === C.VERIFICATION) {
    const value = String(sheet.getRange(row, C.VERIFICATION).getDisplayValue() || '').trim();
    if (value !== 'Diterima') throw new Error('Pemrosesan LoA hanya berjalan jika Status Verifikasi berisi Diterima.');
    const missing = [[C.VOLUME, 'Volume'], [C.ISSUE, 'Issue'], [C.PUBLICATION_MONTH, 'Bulan Terbit'], [C.PUBLICATION_YEAR, 'Tahun Terbit']]
      .filter(x => x[0] && !String(sheet.getRange(row, x[0]).getDisplayValue() || '').trim()).map(x => x[1]);
    if (missing.length) throw new Error('Lengkapi ' + missing.join(', ') + ' sebelum menerbitkan LoA.');
    if (String(sheet.getRange(row, C.LOA_STATUS).getDisplayValue() || '') === 'LoA Terbit') return { success: true, skipped: true, message: 'LoA sudah terbit.' };
    writeAdminProgress_(progressId, 3, 'Membuat PDF LoA dan mengirim email...', 72, false, '');
    processLoA_(sheet, row);
    return { success: true, message: 'LoA selesai diproses.' };
  }
  if (col === C.INVOICE_ACTION) {
    const action = String(sheet.getRange(row, C.INVOICE_ACTION).getDisplayValue() || '').trim();
    if (action !== 'Kirim') { handleDocumentActionEdit_(sheet, row, 'invoice', getSpreadsheet_()); return { success: false, message: 'Aksi Invoice harus Kirim atau kosong.' }; }
    writeAdminProgress_(progressId, 1, 'Membuat PDF Invoice dan mengirim email...', 62, false, '');
    handleDocumentActionEdit_(sheet, row, 'invoice', getSpreadsheet_());
    return { success: true, message: 'Invoice selesai diproses.' };
  }
  if (col === C.RECEIPT_ACTION) {
    const action = String(sheet.getRange(row, C.RECEIPT_ACTION).getDisplayValue() || '').trim();
    if (action !== 'Kirim') { handleDocumentActionEdit_(sheet, row, 'receipt', getSpreadsheet_()); return { success: false, message: 'Aksi Kuitansi harus Kirim atau kosong.' }; }
    writeAdminProgress_(progressId, 2, 'Membuat PDF Kuitansi dan mengirim email...', 76, false, '');
    handleDocumentActionEdit_(sheet, row, 'receipt', getSpreadsheet_());
    return { success: true, message: 'Kuitansi selesai diproses.' };
  }
  throw new Error('Kolom kontrol sheet tidak dikenali.');
}

function handleDocumentActionEdit_(sheet, row, type, ss) {
  const C = getFormColMap_(sheet);
  const isInvoice = type === 'invoice', actionCol = isInvoice ? C.INVOICE_ACTION : C.RECEIPT_ACTION, statusCol = isInvoice ? C.INVOICE_STATUS : C.RECEIPT_STATUS;
  const action = String(sheet.getRange(row, actionCol).getValue() || '').trim(), done = isInvoice ? 'Invoice Terbit' : 'Kuitansi Terbit', label = isInvoice ? 'Invoice' : 'Kuitansi';
  if (!action) {
    if (String(sheet.getRange(row, statusCol).getValue() || '') === done) { sheet.getRange(row, actionCol).setValue('Kirim'); applyStatusHighlight_(sheet, row, actionCol, 'Kirim'); safeSheetToast_(ss, label + ' sudah terbit.', 7); return; }
    applyStatusHighlight_(sheet, row, actionCol, ''); applyStatusHighlight_(sheet, row, statusCol, ''); return;
  }
  if (action !== 'Kirim') { sheet.getRange(row, actionCol).clearContent(); applyStatusHighlight_(sheet, row, actionCol, ''); safeSheetToast_(ss, 'Aksi ' + label + ' hanya boleh Kirim atau kosong.', 6); return; }
  if (String(sheet.getRange(row, statusCol).getValue() || '') === done) { applyStatusHighlight_(sheet, row, actionCol, 'Kirim'); safeSheetToast_(ss, label + ' sudah terbit.', 7); return; }
  applyStatusHighlight_(sheet, row, actionCol, 'Kirim'); if (isInvoice) processInvoice_(sheet, row); else processReceipt_(sheet, row); safeSheetToast_(ss, 'Proses ' + label + ' selesai dijalankan.', 6);
}

function safeSheetToast_(ss, message, seconds) {
  try { if (ss && typeof ss.toast === 'function') ss.toast(String(message || ''), 'Sistem ELEMENTAR', Number(seconds) || 6); } catch (err) {}
}

function resetAdministrativeDataForRow_(sheet, row, registration) {
  const C = getFormColMap_(sheet);
  const colsToClear = [
    C.VOLUME, C.ISSUE, C.PUBLICATION_MONTH, C.PUBLICATION_YEAR, C.LEGACY_LETTER_NUMBER, C.LETTER_DAY, C.LETTER_MONTH_ROMAN, C.LETTER_YEAR, C.LETTER_DATE_LONG,
    C.LOA_NUMBER, C.VERIFICATION, C.LOA_STATUS, C.LOA_STATUS_URL, C.LOA_QR, C.LOA_PDF_URL, C.LOA_EMAIL_STATUS,
    C.INVOICE_NUMBER, C.INVOICE_ACTION, C.INVOICE_STATUS, C.INVOICE_STATUS_URL, C.INVOICE_QR, C.INVOICE_PDF_URL, C.INVOICE_EMAIL_STATUS,
    C.RECEIPT_NUMBER, C.RECEIPT_ACTION, C.RECEIPT_STATUS, C.RECEIPT_STATUS_URL, C.RECEIPT_QR, C.RECEIPT_PDF_URL, C.RECEIPT_EMAIL_STATUS, C.VERIFIED_BY
  ].filter(Boolean);
  colsToClear.forEach(c => sheet.getRange(row, c).clearContent().clearNote());
  [C.VERIFICATION, C.LOA_STATUS, C.INVOICE_ACTION, C.INVOICE_STATUS, C.RECEIPT_ACTION, C.RECEIPT_STATUS].filter(Boolean).forEach(col => applyStatusHighlight_(sheet, row, col, ''));
  if (registration) invalidateQrTokensForRegistration_(registration);
}

function invalidateQrTokensForRegistration_(registration) {
  const reg = String(registration || '').trim(); if (!reg) return; const props = PropertiesService.getScriptProperties();
  ['LOA', 'INVOICE', 'RECEIPT'].forEach(type => {
    props.deleteProperty('QR_' + type + '_' + reg);
    const codeKey = 'SHORT_STATUS_CODE_' + type + '_' + reg;
    const code = props.getProperty(codeKey);
    if (code) props.deleteProperty('SHORT_STATUS_' + code);
    props.deleteProperty(codeKey);
    invalidateVerificationCache_(type, reg);
  });
}

/* DOCUMENT GENERATORS (LoA, INVOICE, KUITANSI) */
function processLoA_(sheet, row) {
  const C = ensureQrColumnsAndRefreshMap_(sheet);
  const reg = String(sheet.getRange(row, C.REGISTRATION).getValue() || '').trim();
  if (!reg || String(sheet.getRange(row, C.VERIFICATION).getValue() || '').trim() !== 'Diterima') return;
  const volume = String(sheet.getRange(row, C.VOLUME).getValue() || '').trim(), issue = String(sheet.getRange(row, C.ISSUE).getValue() || '').trim(), year = String(sheet.getRange(row, C.PUBLICATION_YEAR).getValue() || '').trim(), month = String(sheet.getRange(row, C.PUBLICATION_MONTH).getValue() || '').trim();
  if (!volume || !issue || !month || !year) throw new Error('Volume, Issue, Bulan Terbit, dan Tahun Terbit wajib diisi.');
  setLetterDateIfEmpty_(sheet, row);
  const loaNumber = ensureDocumentNumber_(sheet, row, 'loa');
  const token = getOrCreateQrToken_('loa', reg), statusUrl = buildStatusUrl_('loa', reg, token);
  setStatusLinkCell_(sheet, row, C.LOA_STATUS_URL, 'Lihat LoA', statusUrl);
  setQrFormulaCell_(sheet, row, C.LOA_QR, statusUrl);

  let pdfUrl = String(sheet.getRange(row, C.LOA_PDF_URL).getValue() || '').trim(), pdfFile = null, regenerate = !pdfUrl || !isDriveFileUrl_(pdfUrl);
  if (!regenerate) { try { pdfFile = DriveApp.getFileById(extractDriveId_(pdfUrl)); if (pdfFile.isTrashed() || pdfFile.getMimeType() !== 'application/pdf' || pdfFile.getDescription() !== loaPdfDescription_(getRecordData_(sheet, row))) regenerate = true; else ensurePublicPdfAccess_(pdfFile); } catch (err) { regenerate = true; } }
  if (regenerate) { pdfFile = createLoaPdf_(sheet, row, statusUrl); pdfUrl = pdfFile.getUrl(); sheet.getRange(row, C.LOA_PDF_URL).setValue(pdfUrl); sheet.getRange(row, C.LOA_EMAIL_STATUS).clearContent(); ensurePublicPdfAccess_(pdfFile); }
  else pdfFile = pdfFile || DriveApp.getFileById(extractDriveId_(pdfUrl));

  if (statusUrl && pdfUrl) { sheet.getRange(row, C.LOA_STATUS).setValue('LoA Terbit'); applyStatusHighlight_(sheet, row, C.LOA_STATUS, 'LoA Terbit'); }
  appendDocumentNumberRecord_('LoA', loaNumber, pdfFile, getRecordData_(sheet, row));
  const emailStatus = String(sheet.getRange(row, C.LOA_EMAIL_STATUS).getValue() || '');
  if (!emailStatus.startsWith('Terkirim -')) sendDocumentEmail_(sheet, row, 'loa', pdfUrl, statusUrl);
  invalidateVerificationCache_('loa', reg);
  SpreadsheetApp.flush();
}

function createLoaPdf_(sheet, row, statusUrl) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_LOA));
  if (!templateId) throw new Error('Template Surat LoA Google Docs belum diisi pada Template dan Simpan Data.');
  const folder = getFolderFromSetting_(SETTING_KEYS.FOLDER_LOA), d = getRecordData_(sheet, row), fileBase = documentFileBase_(d.loaNumber, 'LoA', d.correspondingAuthor);
  const copy = DriveApp.getFileById(templateId).makeCopy(fileBase, folder), doc = DocumentApp.openById(copy.getId());
  const replacements = documentReplacementTokens_(d, 'loa');
  applyReplacementsToDoc_(doc, replacements, statusUrl, null);
  doc.saveAndClose();
  const pdf = folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase + '.pdf'));
  pdf.setDescription(loaPdfDescription_(d));
  return pdf;
}

function processInvoice_(sheet, row) {
  const C = ensureQrColumnsAndRefreshMap_(sheet);
  const reg = String(sheet.getRange(row, C.REGISTRATION).getValue() || '').trim();
  if (!reg || String(sheet.getRange(row, C.INVOICE_ACTION).getValue() || '').trim() !== 'Kirim') return;
  setLetterDateIfEmpty_(sheet, row);
  const invoiceNumber = ensureDocumentNumber_(sheet, row, 'invoice');
  const token = getOrCreateQrToken_('invoice', reg), statusUrl = buildStatusUrl_('invoice', reg, token);
  setStatusLinkCell_(sheet, row, C.INVOICE_STATUS_URL, 'Lihat Invoice', statusUrl);
  setQrFormulaCell_(sheet, row, C.INVOICE_QR, statusUrl);

  let pdfUrl = String(sheet.getRange(row, C.INVOICE_PDF_URL).getValue() || '').trim(), pdfFile = null, regenerate = !pdfUrl || !isDriveFileUrl_(pdfUrl);
  if (!regenerate) { try { pdfFile = DriveApp.getFileById(extractDriveId_(pdfUrl)); if (pdfFile.isTrashed() || pdfFile.getMimeType() !== 'application/pdf' || pdfFile.getDescription() !== invoicePdfDescription_(getRecordData_(sheet, row))) regenerate = true; else ensurePublicPdfAccess_(pdfFile); } catch (err) { regenerate = true; } }
  if (regenerate) { pdfFile = createInvoicePdf_(sheet, row, statusUrl); pdfUrl = pdfFile.getUrl(); sheet.getRange(row, C.INVOICE_PDF_URL).setValue(pdfUrl); sheet.getRange(row, C.INVOICE_EMAIL_STATUS).clearContent(); ensurePublicPdfAccess_(pdfFile); }
  else pdfFile = pdfFile || DriveApp.getFileById(extractDriveId_(pdfUrl));

  if (statusUrl && pdfUrl) { sheet.getRange(row, C.INVOICE_STATUS).setValue('Invoice Terbit'); applyStatusHighlight_(sheet, row, C.INVOICE_STATUS, 'Invoice Terbit'); }
  appendDocumentNumberRecord_('Invoice', invoiceNumber, pdfFile, getRecordData_(sheet, row));
  const emailStatus = String(sheet.getRange(row, C.INVOICE_EMAIL_STATUS).getValue() || '');
  if (!emailStatus.startsWith('Terkirim -')) sendDocumentEmail_(sheet, row, 'invoice', pdfUrl, statusUrl);
  invalidateVerificationCache_('invoice', reg);
  SpreadsheetApp.flush();
}

function createInvoicePdf_(sheet, row, statusUrl) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_INVOICE));
  if (!templateId) throw new Error('Template Invoice Google Docs belum diisi pada Template dan Simpan Data.');
  const folder = getFolderFromSetting_(SETTING_KEYS.FOLDER_INVOICE), d = getRecordData_(sheet, row), fileBase = documentFileBase_(d.invoiceNumber, 'INV', d.correspondingAuthor);
  const copy = DriveApp.getFileById(templateId).makeCopy(fileBase, folder), doc = DocumentApp.openById(copy.getId());
  const replacements = documentReplacementTokens_(d, 'invoice');
  applyReplacementsToDoc_(doc, replacements, statusUrl, invoiceDateText_(d));
  doc.saveAndClose();
  const pdf = folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase + '.pdf'));
  pdf.setDescription(invoicePdfDescription_(d));
  return pdf;
}

function processReceipt_(sheet, row) {
  const C = ensureQrColumnsAndRefreshMap_(sheet);
  const reg = String(sheet.getRange(row, C.REGISTRATION).getValue() || '').trim();
  if (!reg || String(sheet.getRange(row, C.RECEIPT_ACTION).getValue() || '').trim() !== 'Kirim') return;
  setLetterDateIfEmpty_(sheet, row);
  const receiptNumber = ensureDocumentNumber_(sheet, row, 'receipt');
  const token = getOrCreateQrToken_('receipt', reg), statusUrl = buildStatusUrl_('receipt', reg, token);
  setStatusLinkCell_(sheet, row, C.RECEIPT_STATUS_URL, 'Lihat Kuitansi', statusUrl);
  setQrFormulaCell_(sheet, row, C.RECEIPT_QR, statusUrl);

  let pdfUrl = String(sheet.getRange(row, C.RECEIPT_PDF_URL).getValue() || '').trim(), pdfFile = null, regenerate = !pdfUrl || !isDriveFileUrl_(pdfUrl);
  if (!regenerate) { try { pdfFile = DriveApp.getFileById(extractDriveId_(pdfUrl)); if (pdfFile.isTrashed() || pdfFile.getMimeType() !== 'application/pdf' || pdfFile.getDescription() !== receiptPdfDescription_(getRecordData_(sheet, row))) regenerate = true; else ensurePublicPdfAccess_(pdfFile); } catch (err) { regenerate = true; } }
  if (regenerate) { pdfFile = createReceiptPdf_(sheet, row, statusUrl); pdfUrl = pdfFile.getUrl(); sheet.getRange(row, C.RECEIPT_PDF_URL).setValue(pdfUrl); sheet.getRange(row, C.RECEIPT_EMAIL_STATUS).clearContent(); ensurePublicPdfAccess_(pdfFile); }
  else pdfFile = pdfFile || DriveApp.getFileById(extractDriveId_(pdfUrl));

  if (statusUrl && pdfUrl) { sheet.getRange(row, C.RECEIPT_STATUS).setValue('Kuitansi Terbit'); applyStatusHighlight_(sheet, row, C.RECEIPT_STATUS, 'Kuitansi Terbit'); }
  appendDocumentNumberRecord_('Kuitansi', receiptNumber, pdfFile, getRecordData_(sheet, row));
  const emailStatus = String(sheet.getRange(row, C.RECEIPT_EMAIL_STATUS).getValue() || '');
  if (!emailStatus.startsWith('Terkirim -')) sendDocumentEmail_(sheet, row, 'receipt', pdfUrl, statusUrl);
  invalidateVerificationCache_('receipt', reg);
  SpreadsheetApp.flush();
}

function createReceiptPdf_(sheet, row, statusUrl) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_KUITANSI));
  if (!templateId) throw new Error('Template Kuitansi Google Docs belum diisi pada Template dan Simpan Data.');
  const folder = getFolderFromSetting_(SETTING_KEYS.FOLDER_KUITANSI), d = getRecordData_(sheet, row), fileBase = documentFileBase_(d.receiptNumber, 'Kuitansi', d.correspondingAuthor);
  const copy = DriveApp.getFileById(templateId).makeCopy(fileBase, folder), doc = DocumentApp.openById(copy.getId());
  const replacements = documentReplacementTokens_(d, 'receipt');
  applyReplacementsToDoc_(doc, replacements, statusUrl, invoiceDateText_(d));
  doc.saveAndClose();
  const pdf = folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase + '.pdf'));
  pdf.setDescription(receiptPdfDescription_(d));
  return pdf;
}

function applyReplacementsToDoc_(doc, replacements, statusUrl, fullDateText) {
  const sections = [doc.getHeader(), doc.getBody(), doc.getFooter()].filter(Boolean);
  sections.forEach(sec => {
    if (fullDateText) {
      sec.replaceText('Jakarta,\\s*\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}', 'Jakarta, ' + fullDateText);
      sec.replaceText('\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}', fullDateText);
    }
    Object.keys(replacements).forEach(k => sec.replaceText(escapeRegex_(k), String(replacements[k] || '-')));
    replaceLegacyInstitutionTerm_(sec);
  });
  insertQrAtPlaceholder_(doc.getBody(), statusUrl, true);
}

function setLetterDateIfEmpty_(sheet, row) {
  const C = getFormColMap_(sheet);
  if (C.LETTER_DATE_LONG && String(sheet.getRange(row, C.LETTER_DATE_LONG).getDisplayValue() || '').trim()) return;
  const existingDay = C.LETTER_DAY ? String(sheet.getRange(row, C.LETTER_DAY).getDisplayValue() || '').trim() : '';
  const existingRoman = C.LETTER_MONTH_ROMAN ? String(sheet.getRange(row, C.LETTER_MONTH_ROMAN).getDisplayValue() || '').trim() : '';
  const existingYear = C.LETTER_YEAR ? String(sheet.getRange(row, C.LETTER_YEAR).getDisplayValue() || '').trim() : '';
  if (existingDay && existingRoman && existingYear) {
    const romanMonths = { I: 'Januari', II: 'Februari', III: 'Maret', IV: 'April', V: 'Mei', VI: 'Juni', VII: 'Juli', VIII: 'Agustus', IX: 'September', X: 'Oktober', XI: 'November', XII: 'Desember' };
    if (C.LETTER_DATE_LONG) sheet.getRange(row, C.LETTER_DATE_LONG).setNumberFormat('@').setValue(existingDay + ' ' + (romanMonths[existingRoman] || existingRoman) + ' ' + existingYear);
    return;
  }
  const now = new Date(), day = Number(Utilities.formatDate(now, CFG.TIME_ZONE, 'd')), month = Number(Utilities.formatDate(now, CFG.TIME_ZONE, 'M')), year = Number(Utilities.formatDate(now, CFG.TIME_ZONE, 'yyyy'));
  if (C.LETTER_DAY) sheet.getRange(row, C.LETTER_DAY).setValue(day).setNumberFormat('00');
  if (C.LETTER_MONTH_ROMAN) sheet.getRange(row, C.LETTER_MONTH_ROMAN).setValue(toRomanMonth_(month));
  if (C.LETTER_YEAR) sheet.getRange(row, C.LETTER_YEAR).setValue(year);
  if (C.LETTER_DATE_LONG) sheet.getRange(row, C.LETTER_DATE_LONG).setNumberFormat('@').setValue(dateLongId_(now));
}

/* EMAIL (DYNAMIC HEADER/ROW LOOKUP) */
function sendDocumentEmail_(sheet, row, type, pdfUrl, statusUrl) {
  const C = getFormColMap_(sheet);
  const email = String(sheet.getRange(row, C.EMAIL).getValue() || '').trim();
  if (!isValidEmail_(email)) throw new Error('Email penulis tidak valid.');
  const d = getRecordData_(sheet, row), emailSheet = getSpreadsheet_().getSheetByName(CFG.EMAIL_SHEET);
  const config = {
    loa: { headerMatch: /loa/i, col: 'B', statusCol: C.LOA_EMAIL_STATUS, label: 'LoA', button: 'Unduh Letter of Acceptance', fallbackSubject: 'Letter of Acceptance - ' + d.registration, fallbackBody: 'Yth. {{Corresponding Author}},<br><br>Letter of Acceptance untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:' },
    invoice: { headerMatch: /invoice/i, col: 'C', statusCol: C.INVOICE_EMAIL_STATUS, label: 'Invoice', button: 'Unduh Invoice', fallbackSubject: 'Invoice Pembayaran - ' + d.registration, fallbackBody: 'Yth. {{Corresponding Author}},<br><br>Invoice untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:' },
    receipt: { headerMatch: /kuitansi|receipt/i, col: 'D', statusCol: C.RECEIPT_EMAIL_STATUS, label: 'Kuitansi', button: 'Unduh Kuitansi', fallbackSubject: 'Kuitansi Pembayaran - ' + d.registration, fallbackBody: 'Yth. {{Corresponding Author}},<br><br>Kuitansi pembayaran untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:' }
  }[type];
  if (!config) throw new Error('Jenis dokumen email tidak dikenal.');

  let subject = '', body = '';
  if (emailSheet && emailSheet.getLastRow() >= 3) {
    const headers = emailSheet.getRange(2, 1, 1, Math.max(4, emailSheet.getLastColumn())).getDisplayValues()[0];
    let targetCol = 0;
    for (let c = 1; c < headers.length; c++) {
      if (config.headerMatch.test(String(headers[c] || ''))) { targetCol = c + 1; break; }
    }
    if (!targetCol) targetCol = config.col === 'B' ? 2 : (config.col === 'C' ? 3 : 4);
    const labels = emailSheet.getRange(1, 1, emailSheet.getLastRow(), 1).getDisplayValues();
    let subjRow = 3, bodyRow = 4;
    for (let r = 0; r < labels.length; r++) {
      const lbl = String(labels[r][0] || '').trim().toLowerCase();
      if (lbl.indexOf('subjek') !== -1) subjRow = r + 1;
      if (lbl === 'isi' || lbl.indexOf('isi email') !== -1) bodyRow = r + 1;
    }
    subject = String(emailSheet.getRange(subjRow, targetCol).getDisplayValue() || '');
    body = String(emailSheet.getRange(bodyRow, targetCol).getDisplayValue() || '');
  }
  if (!subject) subject = config.fallbackSubject;
  if (!body) body = config.fallbackBody;

  const tokens = documentReplacementTokens_(d, type);
  tokens['{{Link PDF}}'] = pdfUrl || '';
  tokens['{{Link Sistem Tampilan}}'] = statusUrl || '';

  body = body.replace(/<a\b[^>]*href=["']?[^>]*\{\{Link Sistem Tampilan\}\}[^>]*["']?[^>]*>[\s\S]*?<\/a>/gi, '');
  Object.keys(tokens).forEach(k => { subject = subject.split(k).join(String(tokens[k])); body = body.split(k).join(escapeHtml_(tokens[k])); });
  subject = subject.replace(/\binstansi\b/gi, 'Institusi');
  body = body.replace(/\binstansi\b/gi, 'Institusi').replace(/<a\b(?=[^>]*(?:page=status|[?&]v=|verifikasi|sistem[ _-]*tampilan))[^>]*>[\s\S]*?<\/a>/gi, '').replace(/https?:\/\/[^\s<"']*(?:page=status|[?&]v=)[^\s<"']*/gi, '');
  body = body.replace(/<(p|div|li)[^>]*>[\s\S]*?(halaman\s+verifikasi|link\s+sistem\s+tampilan)[\s\S]*?<\/\1>/gi, '').replace(/halaman\s+verifikasi[^<\n]*/gi, '').replace(/link\s+sistem\s+tampilan[^<\n]*/gi, '').replace(/\{\{Link Sistem Tampilan\}\}/g, '');

  const branding = getBrandingConfig_();
  const html = '<div style="font-family:Arial,sans-serif;color:#23364d;line-height:1.7;max-width:640px;margin:auto">' +
    '<div style="background:' + branding.primaryColor + ';color:#fff;padding:22px 26px;border-radius:12px 12px 0 0"><div style="font-size:20px;font-weight:800;letter-spacing:1px">' + escapeHtml_(branding.journalName) + '</div><div style="font-size:12px;color:#d9e8f6">' + escapeHtml_(branding.journalSubtitle) + '</div></div>' +
    '<div style="padding:24px;border:1px solid #e0e8f0;border-top:0;border-radius:0 0 12px 12px"><div>' + body.replace(/\n/g, '<br>') + '</div><p style="margin:24px 0"><a href="' + escapeHtml_(pdfUrl) + '" style="background:' + branding.accentColor + ';color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold;display:inline-block">' + config.button + '</a></p><p style="font-size:12px;color:#718096">Email ini dikirim otomatis oleh sistem administrasi ' + escapeHtml_(branding.journalName) + '.</p></div></div>';

  const now = dateTimeId_(new Date());
  try {
    MailApp.sendEmail({ to: email, subject: subject, htmlBody: html, name: branding.journalName + ' | ' + branding.journalSubtitle });
    sheet.getRange(row, config.statusCol).setValue('Terkirim - Email: ' + email + ' - ' + dateTimeId_(new Date()) + ' WIB');
  } catch (err) {
    sheet.getRange(row, config.statusCol).setValue('Gagal - ' + errorMessage_(err) + ' - ' + now + ' WIB');
    throw new Error('Email ' + config.label + ' gagal dikirim. ' + errorMessage_(err));
  }
}

/* QR PUBLIC VERIFICATION (STATELESS HMAC-SHA256 + KOMPATIBEL LEGACY) */
function getQrHmacSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('QR_HMAC_SECRET');
  if (!secret) {
    secret = CFG.SPREADSHEET_ID + '|' + Utilities.getUuid();
    props.setProperty('QR_HMAC_SECRET', secret);
  }
  return secret;
}

function computeQrHmac_(type, reg) {
  const raw = String(type || 'loa').toLowerCase() + '|' + String(reg || '').trim();
  const sigBytes = Utilities.computeHmacSha256Signature(raw, getQrHmacSecret_());
  return sigBytes.slice(0, 8).map(b => {
    const n = b < 0 ? b + 256 : b;
    return ('0' + n.toString(16)).slice(-2);
  }).join('');
}

function getOrCreateQrToken_(type, reg) {
  // Stateless HMAC-SHA256: tidak menyimpan token per-dokumen ke Script Properties
  return computeQrHmac_(type, reg);
}

function buildStatusUrl_(type, reg, token) {
  const portalBase = String(getSettingValue_(SETTING_KEYS.PUBLIC_PORTAL_URL) || '').trim();
  const rawBase = portalBase || getSettingValue_(SETTING_KEYS.WEBAPP_FORM_URL) || ScriptApp.getService().getUrl();
  const base = String(rawBase || '').trim().split(/[?#]/)[0].replace(/\/+$/, '');
  if (!base) throw new Error('URL Web Portal Publik / Web App belum diatur pada Template dan Simpan Data.');
  const normalized = String(type || 'loa').toLowerCase();
  const sig = String(token || '').trim() || computeQrHmac_(normalized, reg);
  const compactType = normalized === 'invoice' ? 'inv' : (normalized === 'receipt' ? 'rec' : 'loa');
  // Format ringkas stateless: ?v=loa.Elementar-001.<16-hex-hmac> (tanpa memenuhi Script Properties)
  const payload = compactType + '.' + String(reg).trim() + '.' + sig;
  return base + '?v=' + encodeURIComponent(payload);
}

function resolveShortStatus_(code) {
  const key = String(code || '').trim();
  if (!key) return null;

  // 1. Format stateless baru: <loa|inv|rec>.<reg>.<hmac>
  const dotMatch = key.match(/^(loa|inv|invoice|rec|receipt)\.([^.]+)\.([a-f0-9]{12,64})$/i);
  if (dotMatch) {
    const t = dotMatch[1].toLowerCase();
    const type = t === 'inv' || t === 'invoice' ? 'invoice' : (t === 'rec' || t === 'receipt' ? 'receipt' : 'loa');
    return { type: type, reg: dotMatch[2], token: dotMatch[3].toLowerCase() };
  }

  // 2. Fallback kompatibilitas kode pendek lama di Script Properties
  if (/^[a-z0-9]{6,12}$/i.test(key)) {
    const raw = PropertiesService.getScriptProperties().getProperty('SHORT_STATUS_' + key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (err) { return null; }
  }
  return null;
}

function buildVerificationStatusData_(type, registration, token, brandingOverride) {
  const requested = String(type || 'loa').toLowerCase();
  const safeType = ['invoice', 'receipt'].indexOf(requested) >= 0 ? requested : 'loa';
  const reg = String(registration || '').trim();
  const branding = brandingOverride || getBrandingConfig_();

  if (!reg || !token) {
    return {
      valid: false,
      heading: 'Tautan verifikasi tidak lengkap',
      description: 'QR Code atau tautan yang digunakan tidak memiliki informasi yang cukup.',
      status: 'Tautan tidak valid',
      tone: 'rejected'
    };
  }
  const expectedHmac = computeQrHmac_(safeType, reg);
  const legacyExpected = PropertiesService.getScriptProperties().getProperty('QR_' + safeType.toUpperCase() + '_' + reg);
  const cleanToken = String(token).trim();
  const isValidToken = cleanToken.toLowerCase() === expectedHmac || (legacyExpected && legacyExpected === cleanToken);
  if (!isValidToken) {
    return {
      valid: false,
      heading: 'Verifikasi tidak berhasil',
      description: 'Token verifikasi tidak cocok.',
      status: 'Verifikasi gagal',
      tone: 'rejected'
    };
  }

  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(CFG.FORM_SHEET), rr = findRowByRegistration_(sh, reg);
  if (!rr) {
    return {
      valid: false,
      heading: 'Data tidak ditemukan',
      description: 'Nomor registrasi tidak ditemukan.',
      status: 'Data tidak ditemukan',
      tone: 'rejected'
    };
  }

  const C = getFormColMap_(sh);
  const disp = sh.getRange(rr, 1, 1, C.lastCol).getDisplayValues()[0];
  const dVal = (col) => (col ? String(disp[col - 1] || '').trim() : '');
  const authors = getAuthorsForReg_(reg);

  let status = '', description = '', pdfUrl = '', documentLabel = '', tone = 'pending', documentNumber = '';
  if (safeType === 'loa') {
    documentNumber = dVal(C.LOA_NUMBER);
    if (dVal(C.VERIFICATION) === 'Diterima' && dVal(C.LOA_STATUS) === 'LoA Terbit') {
      status = 'LoA Terbit dan Terverifikasi';
      description = 'Letter of Acceptance ini tercatat dalam sistem administrasi resmi ' + branding.journalName + '.';
      pdfUrl = dVal(C.LOA_PDF_URL);
      documentLabel = 'Unduh PDF LoA';
      tone = 'success';
    } else {
      status = 'Menunggu Verifikasi';
      description = 'Pengajuan artikel telah tercatat, tetapi Letter of Acceptance belum diterbitkan.';
    }
  } else if (safeType === 'invoice') {
    documentNumber = dVal(C.INVOICE_NUMBER);
    if (dVal(C.INVOICE_STATUS) === 'Invoice Terbit') {
      status = 'Invoice Terbit dan Terverifikasi';
      description = 'Invoice ini tercatat dalam sistem administrasi resmi ' + branding.journalName + '.';
      pdfUrl = dVal(C.INVOICE_PDF_URL);
      documentLabel = 'Unduh PDF Invoice';
      tone = 'success';
    } else {
      status = 'Menunggu Penerbitan Invoice';
      description = 'Invoice belum diterbitkan oleh admin redaksi.';
    }
  } else {
    documentNumber = dVal(C.RECEIPT_NUMBER);
    if (dVal(C.RECEIPT_STATUS) === 'Kuitansi Terbit') {
      status = 'Kuitansi Terbit dan Terverifikasi';
      description = 'Kuitansi ini tercatat dalam sistem administrasi resmi ' + branding.journalName + '.';
      pdfUrl = dVal(C.RECEIPT_PDF_URL);
      documentLabel = 'Unduh PDF Kuitansi';
      tone = 'success';
    } else {
      status = 'Menunggu Penerbitan Kuitansi';
      description = 'Kuitansi belum diterbitkan oleh admin redaksi.';
    }
  }

  const fileId = extractDriveId_(pdfUrl);
  const downloadUrl = fileId ? 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fileId) : '';
  const letterDate = dVal(C.LETTER_DATE_LONG) || getLetterDateText_(sh, rr);

  return {
    valid: true,
    docType: safeType,
    heading: safeType === 'loa' ? 'Verifikasi Letter of Acceptance' : (safeType === 'invoice' ? 'Verifikasi Invoice' : 'Verifikasi Kuitansi'),
    description: description,
    status: status,
    tone: tone,
    registration: reg,
    title: dVal(C.TITLE),
    authors: authors.join(', '),
    letterNumber: documentNumber,
    volume: dVal(C.VOLUME),
    issue: dVal(C.ISSUE),
    publicationMonth: dVal(C.PUBLICATION_MONTH),
    publicationYear: dVal(C.PUBLICATION_YEAR),
    letterDate: letterDate,
    pdfUrl: pdfUrl,
    pdfPreviewUrl: fileId ? 'https://drive.google.com/file/d/' + encodeURIComponent(fileId) + '/preview' : '',
    downloadUrl: downloadUrl,
    downloadWarning: '',
    documentLabel: documentLabel
  };
}

function renderPublicStatusPage_(type, registration, token) {
  return statusPageHtml_(buildVerificationStatusData_(type, registration, token));
}

function statusPageHtml_(d) {
  const tone = d.tone === 'success' ? 'success' : (d.tone === 'rejected' ? 'rejected' : 'pending');
  const details = d.registration
    ? '<section class="details"><div class="label">INFORMASI DOKUMEN</div><div class="article">' + escapeHtml_(d.title || 'Dokumen ELEMENTAR') + '</div>' +
      rowHtml_('Nama Penulis', d.authors || '-') + rowHtml_('Nomor Registrasi', d.registration) +
      rowHtml_('Nomor Dokumen', d.letterNumber || '-') + rowHtml_('Volume', d.volume || '-') +
      rowHtml_('Issue', d.issue || '-') + (d.publicationMonth ? rowHtml_('Bulan Terbit', d.publicationMonth) : '') + rowHtml_('Tahun Terbit', d.publicationYear || '-') +
      (d.letterDate ? rowHtml_('Tanggal Surat', d.letterDate) : '') + '</section>'
    : '';
  const download = d.downloadUrl
    ? '<div class="download"><button id="openPdfPreview" type="button">Lihat PDF</button></div>' +
      '<div id="pdfPreviewModal" class="pdf-modal" role="dialog" aria-modal="true" aria-labelledby="pdfModalTitle">' +
      '<div class="pdf-modal-card"><div class="pdf-modal-head"><strong id="pdfModalTitle">Pratinjau ' + escapeHtml_(d.documentLabel || 'Dokumen') + '</strong><button id="closePdfPreview" type="button" aria-label="Tutup">✕</button></div>' +
      (d.pdfPreviewUrl ? '<iframe title="Pratinjau PDF" src="' + escapeHtml_(d.pdfPreviewUrl) + '" loading="lazy"></iframe>' : '<div class="preview-fallback">Pratinjau tidak tersedia.</div>') +
      '<div class="pdf-modal-actions"><a href="' + escapeHtml_(d.downloadUrl) + '" target="_blank" rel="noopener">Unduh PDF</a></div></div></div>'
    : (d.downloadWarning ? '<div class="download-warning">' + escapeHtml_(d.downloadWarning) + '</div>' : '');
  const branding = getBrandingConfig_();
  const logo = branding.logoDataUri;
  const script = download ? '<script>(function(){var modal=document.getElementById("pdfPreviewModal");var open=document.getElementById("openPdfPreview");var close=document.getElementById("closePdfPreview");if(open&&modal)open.addEventListener("click",function(){modal.classList.add("show");});if(close&&modal)close.addEventListener("click",function(){modal.classList.remove("show");});if(modal)modal.addEventListener("click",function(e){if(e.target===modal)modal.classList.remove("show");});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&modal)modal.classList.remove("show");});})();</script>' : '';
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="' + branding.primaryColor + '"><title>Verifikasi Dokumen | ' + escapeHtml_(branding.journalName) + '</title><style>' +
    '*{box-sizing:border-box}body{margin:0;padding:25px 14px;background:radial-gradient(circle at 5% 5%,#e5efff,transparent 22rem),radial-gradient(circle at 95% 45%,#e0f7f6,transparent 22rem),#f3f6fb;color:#20334b;font-family:Arial,sans-serif}.shell{max-width:760px;margin:auto}' +
    '.brand{display:flex;align-items:center;gap:12px;margin:0 0 17px;color:' + branding.primaryColor + ';font-weight:900;letter-spacing:.08em;font-size:12px}.brand img{width:44px;height:44px;object-fit:contain;border-radius:10px;background:#fff;padding:3px}' +
    '.hero{padding:28px 30px;border-radius:18px;color:#fff;background:linear-gradient(115deg,' + branding.primaryColor + ',' + branding.accentColor + ' 65%,' + branding.secondaryColor + ');box-shadow:0 16px 34px #17365d24}.eyebrow{font-size:10px;color:#a8e9e5;font-weight:900;letter-spacing:.14em}.hero h1{font-size:clamp(24px,5vw,34px);line-height:1.15;margin:10px 0}.hero p{font-size:13px;line-height:1.7;color:#e0eaf5;margin:0}' +
    '.card{margin-top:16px;padding:22px;border:1px solid #dce5ef;border-radius:17px;background:#fff;box-shadow:0 12px 30px #17365d0c}.pill{display:inline-flex;padding:9px 12px;border-radius:99px;font-size:11px;font-weight:900}.success{color:#08775e;background:#e8f8f0}.pending{color:#93610c;background:#fff5dc}.rejected{color:#ad3541;background:#fff0f1}' +
    '.details{margin-top:20px;padding:18px;border:1px solid #e5edf4;border-radius:13px;background:#f9fbfe}.label{font-size:10px;font-weight:900;letter-spacing:.12em;color:' + branding.accentColor + ';margin-bottom:12px}.article{font-size:17px;font-weight:850;line-height:1.5;color:' + branding.primaryColor + ';margin-bottom:14px}.row{display:grid;grid-template-columns:145px 1fr;gap:12px;padding:10px 0;border-top:1px solid #e8eef4;font-size:12px;line-height:1.5}.row span{color:#718096}.row strong{overflow-wrap:anywhere;color:#263c55}' +
    '.download{margin-top:20px;padding-top:18px;border-top:1px solid #e6edf4}.download button,.pdf-modal-actions a{display:inline-block;padding:13px 18px;border:0;border-radius:9px;color:#fff;text-decoration:none;font-weight:900;font-size:13px;background:linear-gradient(105deg,' + branding.accentColor + ',' + branding.secondaryColor + ');cursor:pointer}.download-warning{margin-top:18px;padding:12px;border-radius:9px;background:#fff7e5;color:#8a5a13;font-size:11px;line-height:1.6}.foot{text-align:center;color:#8795a6;font-size:10px;line-height:1.6;margin:17px 0}.foot b{color:#536b84}' +
    '.pdf-modal{display:none;position:fixed;z-index:50;inset:0;padding:18px;background:#0b1b30c9;align-items:center;justify-content:center}.pdf-modal.show{display:flex}.pdf-modal-card{width:min(980px,100%);height:min(88vh,820px);display:flex;flex-direction:column;padding:14px;border-radius:15px;background:#fff;box-shadow:0 25px 80px #0005}.pdf-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 12px;color:' + branding.primaryColor + ';font-size:13px}.pdf-modal-head button{border:0;border-radius:8px;padding:8px 10px;background:#edf2f7;color:#52677f;cursor:pointer}.pdf-modal iframe{flex:1;width:100%;min-height:0;border:1px solid #e1e8f0;border-radius:8px;background:#f5f7fa}.preview-fallback{flex:1;display:grid;place-items:center;color:#718096;font-size:12px}.pdf-modal-actions{display:flex;justify-content:flex-end;padding-top:12px}.pdf-modal-actions a{font-size:11px}@media(max-width:520px){body{padding:14px 9px}.hero{padding:22px 19px}.card{padding:16px}.row{grid-template-columns:1fr;gap:3px}.article{font-size:15px}.pdf-modal{padding:6px}.pdf-modal-card{height:94vh;padding:9px}}' +
    '</style></head><body><main class="shell">' +
    '<div class="brand">' + (logo ? '<img src="' + logo + '" alt="Logo ' + escapeHtml_(branding.journalName) + '">' : '<strong>' + escapeHtml_(branding.journalName) + '</strong>') + '<span>' + escapeHtml_(branding.journalName) + '<br><small>' + escapeHtml_(branding.journalSubtitle) + '</small></span></div>' +
    '<section class="hero"><div class="eyebrow">OFFICIAL DOCUMENT VERIFICATION</div><h1>' + escapeHtml_(d.heading || 'Verifikasi Dokumen') + '</h1><p>' + escapeHtml_(d.description || '') + '</p></section>' +
    '<section class="card"><span class="pill ' + tone + '">' + escapeHtml_(d.status || '-') + '</span>' + details + download + '</section>' +
    '<div class="foot"><b>' + escapeHtml_(branding.journalName) + ' · ' + escapeHtml_(branding.journalSubtitle) + '</b><br>Halaman verifikasi resmi dokumen yang diterbitkan oleh sistem administrasi ' + escapeHtml_(branding.journalName) + '.</div></main>' + script + '</body></html>';
}
function rowHtml_(label, value) { return '<div class="row"><span>' + escapeHtml_(label) + '</span><strong>' + escapeHtml_(value) + '</strong></div>'; }

function insertQrAtPlaceholder_(body, url, appendIfMissing) {
  const blob = getQrBlob_(url); if (!blob) throw new Error('QR Code gagal dibuat.');
  const found = body.findText('\\{\\{QR Code\\}\\}');
  if (found) {
    const text = found.getElement().asText();
    text.deleteText(found.getStartOffset(), found.getEndOffsetInclusive());
    const paragraph = text.getParent().asParagraph();
    paragraph.appendInlineImage(blob).setWidth(105).setHeight(105);
    paragraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    return;
  }
  if (appendIfMissing !== false) {
    const p = body.appendParagraph(''); p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    p.appendInlineImage(blob).setWidth(105).setHeight(105);
  }
}

function getQrBlob_(url) {
  const quickChart = 'https://quickchart.io/qr?size=240&margin=1&text=' + encodeURIComponent(String(url || ''));
  try {
    const resp = UrlFetchApp.fetch(quickChart, { muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) return resp.getBlob().setName('QR_ELEMENTAR.png');
  } catch (err) {}
  const endpoint = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=1&data=' + encodeURIComponent(String(url || ''));
  const response = UrlFetchApp.fetch(endpoint, { muteHttpExceptions: true });
  return response.getResponseCode() === 200 ? response.getBlob().setName('QR_ELEMENTAR.png') : null;
}

function ensurePublicPdfAccess_(file) {
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return file.getSharingAccess() === DriveApp.Access.ANYONE_WITH_LINK; }
  catch (err) { return false; }
}

/* DATA HELPERS */
function getSpreadsheet_() { return SpreadsheetApp.openById(CFG.SPREADSHEET_ID); }
function getOrCreateSheet_(ss, name) { return ss.getSheetByName(name) || ss.insertSheet(name); }

function getRecordData_(sheet, row) {
  const C = getFormColMap_(sheet);
  const v = sheet.getRange(row, 1, 1, C.lastCol).getValues()[0];
  const disp = sheet.getRange(row, 1, 1, C.lastCol).getDisplayValues()[0];
  const val = (col) => (col ? v[col - 1] : '');
  const reg = String(val(C.REGISTRATION) || '').trim();
  const authors = getAuthorsForReg_(reg), corr = getCorrespondingAuthorForReg_(reg);

  const customFields = {};
  C.headers.forEach((headerName, idx) => {
    const cleanHeader = String(headerName || '').trim();
    if (cleanHeader) customFields[cleanHeader] = String(disp[idx] || '').trim();
  });

  return {
    timestamp: val(C.TIMESTAMP), email: String(val(C.EMAIL) || ''), title: String(val(C.TITLE) || ''), amount: Number(val(C.AMOUNT) || 0), registration: reg,
    authors: authors, authorDetails: getAuthorDetailsForReg_(reg), correspondingAuthor: corr.name || '-', correspondingInstitution: corr.institution || '-',
    volume: String(val(C.VOLUME) || ''), issue: String(val(C.ISSUE) || ''), publicationMonth: String(val(C.PUBLICATION_MONTH) || ''), publicationYear: String(val(C.PUBLICATION_YEAR) || ''),
    legacyLetterNumber: String(val(C.LEGACY_LETTER_NUMBER) || ''), loaNumber: String(val(C.LOA_NUMBER) || ''), invoiceNumber: String(val(C.INVOICE_NUMBER) || ''), receiptNumber: String(val(C.RECEIPT_NUMBER) || ''),
    verification: String(val(C.VERIFICATION) || ''), loaStatus: String(val(C.LOA_STATUS) || ''), loaPdfUrl: String(val(C.LOA_PDF_URL) || ''),
    invoiceStatus: String(val(C.INVOICE_STATUS) || ''), invoicePdfUrl: String(val(C.INVOICE_PDF_URL) || ''),
    receiptStatus: String(val(C.RECEIPT_STATUS) || ''), receiptPdfUrl: String(val(C.RECEIPT_PDF_URL) || ''),
    letterDay: String(val(C.LETTER_DAY) || ''), letterMonthRoman: String(val(C.LETTER_MONTH_ROMAN) || ''), letterYear: String(val(C.LETTER_YEAR) || ''),
    letterDateLong: getLetterDateText_(sheet, row),
    customFields: customFields
  };
}

function findRowByRegistration_(sheet, reg) {
  if (!sheet || sheet.getLastRow() < CFG.DATA_START_ROW) return 0;
  const C = getFormColMap_(sheet);
  if (!C.REGISTRATION) return 0;
  const target = String(reg || '').trim();
  if (!target) return 0;
  try {
    const range = sheet.getRange(CFG.DATA_START_ROW, C.REGISTRATION, sheet.getLastRow() - CFG.DATA_START_ROW + 1, 1);
    const match = range.createTextFinder(target).matchEntireCell(true).findNext();
    return match ? match.getRow() : 0;
  } catch (err) {
    const values = sheet.getRange(CFG.DATA_START_ROW, C.REGISTRATION, sheet.getLastRow() - CFG.DATA_START_ROW + 1, 1).getDisplayValues();
    for (let i = 0; i < values.length; i++) if (String(values[i][0]).trim() === target) return CFG.DATA_START_ROW + i;
    return 0;
  }
}

function getAuthorsForReg_(reg) { return getAuthorDetailsForReg_(reg).map(a => a.name).filter(Boolean); }

function getAuthorDetailsForReg_(reg) {
  const sheet = getSpreadsheet_().getSheetByName(CFG.AUTHORS_SHEET);
  if (!sheet || sheet.getLastRow() < CFG.DATA_START_ROW) return [];
  const A = getAuthorColMap_(sheet);
  const rows = sheet.getRange(CFG.DATA_START_ROW, 1, sheet.getLastRow() - CFG.DATA_START_ROW + 1, A.lastCol).getDisplayValues();
  return rows.filter(r => String(r[A.REGISTRATION - 1] || '').trim() === String(reg).trim())
    .map(r => ({ name: String(r[A.NAME - 1] || '').trim(), institution: String(r[A.INSTITUTION - 1] || '').trim(), corresponding: /^(ya|yes|true|1)$/i.test(String(r[A.CORRESPONDING - 1] || '').trim()) }))
    .filter(a => a.name);
}

function getCorrespondingAuthorForReg_(reg) {
  const authors = getAuthorDetailsForReg_(reg); return authors.find(a => a.corresponding) || { name: '-', institution: '-' };
}

function nextRegistrationNumber_(sheet) {
  let max = 0;
  const C = getFormColMap_(sheet);
  if (sheet.getLastRow() >= CFG.DATA_START_ROW && C.REGISTRATION) {
    sheet.getRange(CFG.DATA_START_ROW, C.REGISTRATION, sheet.getLastRow() - CFG.DATA_START_ROW + 1, 1).getDisplayValues().forEach(r => {
      const m = String(r[0] || '').match(/Elementar-(\d+)/i); if (m) max = Math.max(max, Number(m[1]));
    });
  }
  return CFG.REG_PREFIX + String(max + 1).padStart(3, '0');
}

function getFolderFromSetting_(keyOrLegacyCell) {
  const value = getSettingValue_(keyOrLegacyCell);
  const id = extractFolderId_(value);
  if (!id) throw new Error('Parameter ' + keyOrLegacyCell + ' harus berisi link folder Google Drive.');
  try {
    let driveItem = DriveApp.getFileById(id), mimeType = driveItem.getMimeType(), actualFolderId = id;
    const FOLDER_MIME = 'application/vnd.google-apps.folder', SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';
    if (mimeType === SHORTCUT_MIME) {
      const targetMime = driveItem.getTargetMimeType(), targetId = driveItem.getTargetId();
      if (targetMime !== FOLDER_MIME || !targetId) throw new Error('Shortcut bukan folder Google Drive.');
      actualFolderId = targetId; driveItem = DriveApp.getFileById(actualFolderId); mimeType = driveItem.getMimeType();
    }
    if (mimeType !== FOLDER_MIME) throw new Error('ID pada ' + keyOrLegacyCell + ' bukan folder Google Drive asli.');
    const folder = DriveApp.getFolderById(actualFolderId); folder.getName();
    return folder;
  } catch (err) {
    throw new Error('Folder pada ' + keyOrLegacyCell + ' tidak dapat digunakan. ' + errorMessage_(err));
  }
}

function extractFolderId_(value) {
  const s = String(value || '').trim(); if (!s) return '';
  const folderMatch = s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/); if (folderMatch) return folderMatch[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return '';
}

function getLogoBlob_(sourceOverride) {
  const src = String(sourceOverride || getSettingValue_(SETTING_KEYS.LOGO_SOURCE) || CFG.LOGO_FILE_ID).trim();
  const driveId = extractDriveId_(src);
  if (driveId) {
    try { return DriveApp.getFileById(driveId).getBlob(); } catch (err) {}
  }
  if (/^https?:\/\//i.test(src)) {
    try {
      const resp = UrlFetchApp.fetch(src, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) return resp.getBlob();
    } catch (err) {}
  }
  try { return DriveApp.getFileById(CFG.LOGO_FILE_ID).getBlob(); } catch (err) { return null; }
}

function getLogoDataUri_(sourceOverride) {
  const src = String(sourceOverride || getSettingValue_(SETTING_KEYS.LOGO_SOURCE) || CFG.LOGO_FILE_ID).trim();
  const cacheKey = 'LOGO_URI_' + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, src).map(b => ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2)).join('');
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return cached;
  } catch (err) {}

  let blob = getLogoBlob_(src); if (!blob) return '';
  let bytes = blob.getBytes(), mime = String(blob.getContentType() || '').toLowerCase();
  if (bytes.length >= 8 && bytes[0] === -119 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) mime = 'image/png';
  else if (bytes.length >= 3 && bytes[0] === -1 && bytes[1] === -40 && bytes[2] === -1) mime = 'image/jpeg';
  else if (bytes.length >= 6 && String.fromCharCode.apply(null, bytes.slice(0, 6)).indexOf('GIF') === 0) mime = 'image/gif';
  else if (mime.indexOf('image/') !== 0) {
    try { blob = blob.getAs(MimeType.PNG); bytes = blob.getBytes(); mime = 'image/png'; } catch (err) { return ''; }
  }
  const uri = 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes);
  try { if (uri.length < 95000) CacheService.getScriptCache().put(cacheKey, uri, 3600); } catch (err) {}
  return uri;
}

function setStatusLinkCell_(sheet, row, col, label, url) {
  if (!col) return;
  if (!url) { sheet.getRange(row, col).clearContent(); return; }
  sheet.getRange(row, col).setRichTextValue(makeLinkRichText_(label, url));
}

function setQrFormulaCell_(sheet, row, col, url) {
  if (!col) return;
  if (!url) { sheet.getRange(row, col).clearContent(); return; }
  const safeUrl = String(url).replace(/"/g, '""');
  const cell = sheet.getRange(row, col);
  cell.setFormula('=IMAGE("https://quickchart.io/qr?text=" & ENCODEURL("' + safeUrl + '"))')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  try {
    if (sheet.getRowHeight(row) < 72) sheet.setRowHeight(row, 72);
  } catch (err) {}
}

function applyStatusHighlight_(sheet, row, col, value) {
  if (!col) return;
  const C = getFormColMap_(sheet);
  const v = String(value || '').trim();
  const cell = sheet.getRange(row, col);
  if (v === 'Menunggu Proses') { cell.setBackground('#FFF4D8').setFontColor('#93610C').setFontWeight('bold'); return; }
  const rules = {
    [C.VERIFICATION]: { match: 'Diterima', background: '#DCEBFF', font: '#1D5BC1' },
    [C.LOA_STATUS]: { match: 'LoA Terbit', background: '#DDF4E8', font: '#08775E' },
    [C.INVOICE_ACTION]: { match: 'Kirim', background: '#DCEBFF', font: '#1D5BC1' },
    [C.INVOICE_STATUS]: { match: 'Invoice Terbit', background: '#DDF4E8', font: '#08775E' },
    [C.RECEIPT_ACTION]: { match: 'Kirim', background: '#DCEBFF', font: '#1D5BC1' },
    [C.RECEIPT_STATUS]: { match: 'Kuitansi Terbit', background: '#DDF4E8', font: '#08775E' }
  };
  const rule = rules[col]; if (!rule) return;
  if (v === rule.match) cell.setBackground(rule.background).setFontColor(rule.font).setFontWeight('bold');
  else cell.setBackground('#FFFFFF').setFontColor('#202124').setFontWeight('normal');
}

function syncStatusHighlights_(sheet) {
  const last = sheet.getLastRow(); if (last < CFG.DATA_START_ROW) return;
  const C = getFormColMap_(sheet), count = last - CFG.DATA_START_ROW + 1;
  [C.VERIFICATION, C.LOA_STATUS, C.INVOICE_ACTION, C.INVOICE_STATUS, C.RECEIPT_ACTION, C.RECEIPT_STATUS].filter(Boolean)
    .forEach(col => sheet.getRange(CFG.DATA_START_ROW, col, count, 1).getDisplayValues().forEach((r, i) => applyStatusHighlight_(sheet, CFG.DATA_START_ROW + i, col, r[0])));
}

function getRichTextLink_(rich) {
  if (!rich) return '';
  const direct = rich.getLinkUrl && rich.getLinkUrl(); if (direct) return direct;
  const runs = rich.getRuns ? rich.getRuns() : [];
  for (let i = 0; i < runs.length; i++) { const url = runs[i].getLinkUrl(); if (url) return url; }
  return '';
}

function getCellLink_(sheet, row, col) {
  if (!col) return '';
  const r = sheet.getRange(row, col), rich = r.getRichTextValue();
  if (rich && rich.getLinkUrl()) return rich.getLinkUrl();
  const formula = r.getFormula(), m = formula && formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
  if (m) return m[1];
  const v = String(r.getValue() || '').trim(); return /^https?:\/\//i.test(v) ? v : '';
}

function makeLinkRichText_(label, url) { return SpreadsheetApp.newRichTextValue().setText(label).setLinkUrl(url).build(); }

function extractDriveId_(value) {
  const s = String(value || '').trim(); if (!s) return '';
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  const patterns = [/\/d\/([a-zA-Z0-9_-]{20,})/, /\/folders\/([a-zA-Z0-9_-]{20,})/, /[?&]id=([a-zA-Z0-9_-]{20,})/];
  for (let i = 0; i < patterns.length; i++) { const m = s.match(patterns[i]); if (m) return m[1]; }
  return '';
}

function isDriveFileUrl_(url) { return /^https:\/\/drive\.google\.com\//i.test(String(url || '')); }
function toRomanMonth_(m) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(m)] || ''; }

function normalizeAuthors_(list) {
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch (err) { list = [list]; } }
  if (!Array.isArray(list)) return [];
  const seen = {}, out = [];
  list.forEach(item => {
    const obj = (item && typeof item === 'object') ? item : { name: item, institution: '', corresponding: false };
    const name = String(obj.name || '').replace(/\s+/g, ' ').trim(), institution = String(obj.institution || obj.institusi || '').replace(/\s+/g, ' ').trim();
    if (!name) return; const key = name.toLowerCase(); if (seen[key]) return; seen[key] = true;
    const corr = obj.corresponding === true || String(obj.corresponding || '').toLowerCase() === 'ya' || String(obj.corresponding || '').toLowerCase() === 'true' || String(obj.corresponding || '') === '1';
    out.push({ name: name, institution: institution, corresponding: corr });
  });
  return out;
}

function ensureDocumentNumber_(sheet, row, type) {
  const C = getFormColMap_(sheet);
  const col = type === 'loa' ? C.LOA_NUMBER : (type === 'invoice' ? C.INVOICE_NUMBER : C.RECEIPT_NUMBER);
  let value = String(sheet.getRange(row, col).getDisplayValue() || '').trim();
  if (!value) {
    const allocation = nextDocumentNumber_(sheet, row, type);
    value = allocation.fullNumber;
    sheet.getRange(row, col).setNumberFormat('@').setValue(value);
  }
  if (type === 'loa' && C.LEGACY_LETTER_NUMBER && !String(sheet.getRange(row, C.LEGACY_LETTER_NUMBER).getDisplayValue() || '').trim()) {
    sheet.getRange(row, C.LEGACY_LETTER_NUMBER).setNumberFormat('@').setValue(value);
  }
  return value;
}

function nextDocumentNumber_(sheet, currentRow, type) {
  const C = getFormColMap_(sheet);
  const meta = documentNumberMeta_(type);
  let highest = 0;
  const numberSheet = getSpreadsheet_().getSheetByName(CFG.NUMBERS_SHEET);
  if (numberSheet && numberSheet.getLastRow() >= CFG.NUMBER_DATA_START_ROW) {
    const N = getNumberColMap_(numberSheet);
    const rows = numberSheet.getRange(CFG.NUMBER_DATA_START_ROW, 1, numberSheet.getLastRow() - CFG.NUMBER_DATA_START_ROW + 1, N.lastCol).getDisplayValues();
    rows.forEach(r => {
      const seqColumn = extractSequenceNumber_(r[N.SEQ - 1]);
      const seqFull = extractSequenceNumber_(r[N.FULL - 1]);
      if (seqColumn) highest = Math.max(highest, Number(seqColumn));
      if (seqFull) highest = Math.max(highest, Number(seqFull));
    });
  }
  const numberColumns = [C.LEGACY_LETTER_NUMBER, C.LOA_NUMBER, C.INVOICE_NUMBER, C.RECEIPT_NUMBER].filter(Boolean);
  const last = sheet.getLastRow();
  if (last >= CFG.DATA_START_ROW) {
    numberColumns.forEach(col => {
      sheet.getRange(CFG.DATA_START_ROW, col, last - CFG.DATA_START_ROW + 1, 1).getDisplayValues().forEach(r => {
        const seq = extractSequenceNumber_(r[0]);
        if (seq) highest = Math.max(highest, Number(seq));
      });
    });
  }
  const next = highest + 1;
  if (next > 999) throw new Error('Nomor surat global sudah mencapai 999.');
  const sequence = String(next).padStart(3, '0');
  const month = String((C.LETTER_MONTH_ROMAN && sheet.getRange(currentRow, C.LETTER_MONTH_ROMAN).getDisplayValue()) || toRomanMonth_(Number(Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'M'))));
  const year = String((C.LETTER_YEAR && sheet.getRange(currentRow, C.LETTER_YEAR).getDisplayValue()) || Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'yyyy'));
  return { sequence: sequence, fullNumber: sequence + '/' + meta.prefix + '/' + month + '/' + year };
}

function documentNumberMeta_(type) {
  const key = String(type || '').toLowerCase();
  if (key === 'loa') return { typeName: 'LoA', prefix: 'LoA-Elementar', fileLabel: 'LoA' };
  if (key === 'invoice' || key === 'inv') return { typeName: 'Invoice', prefix: 'INV-Elementar', fileLabel: 'INV' };
  return { typeName: 'Kuitansi', prefix: 'Kuitansi-Elementar', fileLabel: 'Kuitansi' };
}

function normalizeDocumentType_(type) {
  const value = String(type || '').trim().toLowerCase();
  if (value === 'loa') return 'LoA';
  if (value === 'invoice' || value === 'inv') return 'Invoice';
  if (/^k.?itansi$/.test(value) || value === 'receipt') return 'Kuitansi';
  return String(type || '').trim();
}

function extractSequenceNumber_(value) {
  const match = String(value || '').trim().match(/^(\d+)/);
  if (!match) return '';
  const number = Number(match[1]);
  return number <= 999 ? String(number).padStart(3, '0') : String(number);
}

function normalizeDocumentNumberText_(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(\d+)(\/.*)$/);
  if (!match) return text;
  const number = Number(match[1]);
  return number <= 999 ? String(number).padStart(3, '0') + match[2] : text;
}

function documentFileBase_(number, label, correspondingAuthor) {
  const sequence = extractSequenceNumber_(number) || '000';
  const typeLabel = String(label || 'Dokumen').trim().replace(/\s+/g, '');
  const author = String(correspondingAuthor || 'Penulis').trim();
  return (sequence + '-' + typeLabel + '-' + author).replace(/[\\/:*?"<>|#%{}\[\]]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 180);
}

function appendDocumentNumberRecord_(type, number, file, data) {
  if (!file || !number) return;
  const sheet = getSpreadsheet_().getSheetByName(CFG.NUMBERS_SHEET);
  if (!sheet) throw new Error('Sheet Data Nomor Surat belum tersedia.');
  const N = getNumberColMap_(sheet);
  const typeName = normalizeDocumentType_(type), fullNumber = normalizeDocumentNumberText_(number), sequence = extractSequenceNumber_(fullNumber);
  if (!/^\d{3}$/.test(sequence)) throw new Error('Nomor surat harus tepat tiga digit (001-999).');
  const last = sheet.getLastRow(), fileName = file.getName(), url = file.getUrl();

  if (last >= CFG.NUMBER_DATA_START_ROW) {
    const rows = sheet.getRange(CFG.NUMBER_DATA_START_ROW, 1, last - CFG.NUMBER_DATA_START_ROW + 1, N.lastCol).getDisplayValues();
    for (let i = 0; i < rows.length; i++) {
      const oldSeqCol = extractSequenceNumber_(rows[i][N.SEQ - 1]);
      const oldSeqFull = extractSequenceNumber_(rows[i][N.FULL - 1]);
      if ((oldSeqCol === sequence || oldSeqFull === sequence) && normalizeDocumentType_(rows[i][N.TYPE - 1]) === typeName) {
        const target = CFG.NUMBER_DATA_START_ROW + i;
        sheet.getRange(target, N.SEQ).setNumberFormat('@').setValue(sequence);
        sheet.getRange(target, N.FULL).setNumberFormat('@').setValue(fullNumber);
        sheet.getRange(target, N.TYPE).setValue(typeName);
        sheet.getRange(target, N.FILE_NAME).setValue(fileName);
        sheet.getRange(target, N.PDF_URL).setRichTextValue(makeLinkRichText_('Buka PDF', url));
        sortNumberSheetRecords_(sheet);
        return;
      }
    }
  }

  const row = Math.max(CFG.NUMBER_DATA_START_ROW, last + 1);
  let serial = 1;
  if (last >= CFG.NUMBER_DATA_START_ROW) {
    sheet.getRange(CFG.NUMBER_DATA_START_ROW, N.SERIAL, last - CFG.NUMBER_DATA_START_ROW + 1, 1).getDisplayValues().forEach(r => {
      const n = Number(String(r[0] || '').replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(n)) serial = Math.max(serial, n + 1);
    });
  }
  const line = new Array(N.lastCol).fill('');
  line[N.SERIAL - 1] = serial;
  line[N.SEQ - 1] = sequence;
  line[N.FULL - 1] = fullNumber;
  line[N.TYPE - 1] = typeName;
  line[N.FILE_NAME - 1] = fileName;
  sheet.getRange(row, N.SEQ).setNumberFormat('@');
  sheet.getRange(row, N.FULL).setNumberFormat('@');
  sheet.getRange(row, 1, 1, N.lastCol).setValues([line]);
  sheet.getRange(row, N.PDF_URL).setRichTextValue(makeLinkRichText_('Buka PDF', url));
  sortNumberSheetRecords_(sheet);
}

function syncExistingIssuedDocumentsToNumberSheet_() {
  const ss = getSpreadsheet_(), form = ss.getSheetByName(CFG.FORM_SHEET), numberSheet = ss.getSheetByName(CFG.NUMBERS_SHEET);
  if (!form || !numberSheet || form.getLastRow() < CFG.DATA_START_ROW) return;
  const C = getFormColMap_(form);
  for (let row = CFG.DATA_START_ROW; row <= form.getLastRow(); row++) {
    const reg = String(form.getRange(row, C.REGISTRATION).getDisplayValue() || '').trim(); if (!reg) continue;
    const items = [
      { type: 'LoA', status: C.LOA_STATUS, statusText: 'LoA Terbit', number: C.LOA_NUMBER, pdf: C.LOA_PDF_URL },
      { type: 'Invoice', status: C.INVOICE_STATUS, statusText: 'Invoice Terbit', number: C.INVOICE_NUMBER, pdf: C.INVOICE_PDF_URL },
      { type: 'Kuitansi', status: C.RECEIPT_STATUS, statusText: 'Kuitansi Terbit', number: C.RECEIPT_NUMBER, pdf: C.RECEIPT_PDF_URL }
    ];
    items.forEach(item => {
      if (!item.status || !item.pdf || !item.number) return;
      const status = String(form.getRange(row, item.status).getDisplayValue() || '').trim();
      const url = String(form.getRange(row, item.pdf).getDisplayValue() || '').trim();
      const number = String(form.getRange(row, item.number).getDisplayValue() || '').trim();
      if (status !== item.statusText || !url || !isDriveFileUrl_(url) || !number) return;
      try {
        const file = DriveApp.getFileById(extractDriveId_(url));
        if (!file.isTrashed() && file.getMimeType() === 'application/pdf') appendDocumentNumberRecord_(item.type, number, file, getRecordData_(form, row));
      } catch (err) {}
    });
  }
}

function documentReplacementTokens_(d, type) {
  const number = type === 'loa' ? d.loaNumber : (type === 'invoice' ? d.invoiceNumber : d.receiptNumber);
  const tokens = {};
  // Dukungan kolom dinamis: setiap kolom di sheet Form LoA dan Invoice tersedia sebagai {{Nama Kolom}}
  if (d.customFields) {
    Object.keys(d.customFields).forEach(colName => {
      tokens['{{' + colName + '}}'] = d.customFields[colName] || '-';
    });
  }
  const builtIn = {
    '{{Nomor Surat}}': number, '{{Nomor Surat Lengkap}}': number, '{{Nomor Surat LoA}}': d.loaNumber, '{{Nomor Surat Invoice}}': d.invoiceNumber, '{{Nomor Surat Kuitansi}}': d.receiptNumber,
    '{{Nomor Invoice}}': d.invoiceNumber, '{{Nomor Kuitansi}}': d.receiptNumber, '{{NomorSurat}}': letterSequenceDigits_(number, d.registration),
    '{{Penulis}}': d.authors.join(', '), '{{Corresponding Author}}': d.correspondingAuthor, '{{Nama Corresponding Author}}': d.correspondingAuthor,
    '{{Asal Institusi}}': d.correspondingInstitution, '{{Institusi}}': d.correspondingInstitution, '{{Instansi}}': d.correspondingInstitution,
    '{{Asal Institusi Corresponding Author}}': d.correspondingInstitution, '{{Asal Institusi Hanya Corresponding Author}}': d.correspondingInstitution, '{{Asal Institusi Hanya yang Corresponding Author}}': d.correspondingInstitution,
    '{{JUDUL ARTIKEL}}': d.title, '{{Judul Artikel}}': d.title, '{{Volume}}': d.volume, '{{Issue}}': d.issue, '{{Bulan Terbit}}': d.publicationMonth, '{{Tahun Terbit}}': d.publicationYear,
    '{{Nominal Yang Dibayarkan}}': formatRupiah_(d.amount), '{{Nominal yang Dibayarkan}}': formatRupiah_(d.amount), '{{Terbilang}}': terbilangRupiah_(d.amount), '{{Nomor Registrasi}}': d.registration, '{{Email}}': d.email,
    '{{Tanggal Surat}}': d.letterDay, '{{Bulan Surat}}': d.letterMonthRoman, '{{Tahun Surat}}': d.letterYear, '{{Tanggal, Bulan, Tahun Surat}}': invoiceDateText_(d)
  };
  Object.keys(builtIn).forEach(k => { tokens[k] = builtIn[k]; });
  return tokens;
}

function replaceLegacyInstitutionTerm_(body) {
  body.replaceText('INSTANSI', 'INSTITUSI');
  body.replaceText('Instansi', 'Institusi');
  body.replaceText('instansi', 'institusi');
}

function receiptPdfDescription_(d) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_KUITANSI));
  if (!templateId) throw new Error('Template Kuitansi Google Docs belum diisi.');
  const template = DriveApp.getFileById(templateId);
  return 'ELEMENTAR_DOC|RECEIPT|V2|' + templateId + '|' + template.getLastUpdated().getTime() + '|' + d.receiptNumber;
}

function loaPdfDescription_(d) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_LOA));
  if (!templateId) throw new Error('Template Surat LoA Google Docs belum diisi.');
  const template = DriveApp.getFileById(templateId);
  return 'ELEMENTAR_DOC|LOA|V2|' + templateId + '|' + template.getLastUpdated().getTime() + '|' + d.loaNumber;
}

function invoicePdfDescription_(d) {
  const templateId = extractDriveId_(getSettingValue_(SETTING_KEYS.TEMPLATE_INVOICE));
  if (!templateId) throw new Error('Template Invoice Google Docs belum diisi.');
  const template = DriveApp.getFileById(templateId);
  return 'ELEMENTAR_DOC|INVOICE|V2|' + templateId + '|' + template.getLastUpdated().getTime() + '|' + d.invoiceNumber;
}

function terbilangRupiah_(value) {
  const amount = Math.floor(Math.abs(parseAmount_(value)));
  if (!Number.isFinite(amount)) return 'Nol rupiah';
  if (amount === 0) return 'Nol Rupiah';
  if (amount > 999999999999999) return 'Nominal terlalu besar';
  const words = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function spell(n) {
    n = Math.floor(n);
    if (n < 12) return words[n];
    if (n < 20) return spell(n - 10) + ' belas';
    if (n < 100) return spell(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + spell(n % 10) : '');
    if (n < 200) return 'seratus' + (n - 100 ? ' ' + spell(n - 100) : '');
    if (n < 1000) return spell(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + spell(n % 100) : '');
    if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + spell(n - 1000) : '');
    if (n < 1000000) return spell(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + spell(n % 1000) : '');
    if (n < 1000000000) return spell(Math.floor(n / 1000000)) + ' juta' + (n % 1000000 ? ' ' + spell(n % 1000000) : '');
    if (n < 1000000000000) return spell(Math.floor(n / 1000000000)) + ' miliar' + (n % 1000000000 ? ' ' + spell(n % 1000000000) : '');
    return spell(Math.floor(n / 1000000000000)) + ' triliun' + (n % 1000000000000 ? ' ' + spell(n % 1000000000000) : '');
  }
  return (spell(amount) + ' rupiah').split(' ').map(w => (w ? w.charAt(0).toLocaleUpperCase('id-ID') + w.slice(1) : w)).join(' ');
}

function parseAmount_(v) { if (typeof v === 'number') return v; const d = String(v || '').replace(/[^\d]/g, ''); return d ? Number(d) : 0; }
function formatRupiah_(v) { return 'Rp ' + Number(v || 0).toLocaleString('id-ID'); }

function letterSequenceDigits_(letterNumber, registration) {
  const text = String(letterNumber || '').trim();
  const matches = [], re = /\d+/g; let m;
  while ((m = re.exec(text)) !== null) matches.push(m[0]);
  const target = matches.find(x => !(Number(x) >= 1900 && Number(x) <= 2100));
  if (target) return String(Number(target)).padStart(3, '0');
  const fallback = String(registration || '').match(/(\d+)$/);
  return String(fallback ? Number(fallback[1]) : 1).padStart(3, '0');
}

function invoiceDateText_(d) {
  if (String(d.letterDateLong || '').trim()) return String(d.letterDateLong).trim();
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const romanMonths = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
  const now = new Date();
  const monthNo = romanMonths[String(d.letterMonthRoman || '')] || Number(Utilities.formatDate(now, CFG.TIME_ZONE, 'M'));
  const day = String(d.letterDay || Utilities.formatDate(now, CFG.TIME_ZONE, 'dd')).padStart(2, '0');
  const year = String(d.letterYear || Utilities.formatDate(now, CFG.TIME_ZONE, 'yyyy'));
  return day + ' ' + months[monthNo - 1] + ' ' + year;
}

function isValidEmail_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '')); }

function getLetterDateText_(sheet, row) {
  const C = getFormColMap_(sheet);
  if (!C.LETTER_DATE_LONG) return '';
  const cell = sheet.getRange(row, C.LETTER_DATE_LONG);
  const value = cell.getValue();
  if (value instanceof Date && !isNaN(value.getTime())) return dateLongId_(value);
  return String(cell.getDisplayValue() || '').trim().replace(/[, ]+(?:pukul\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*WIB)?$/i, '').trim();
}

function dateLongId_(d) {
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return Utilities.formatDate(d, CFG.TIME_ZONE, 'dd') + ' ' + months[Number(Utilities.formatDate(d, CFG.TIME_ZONE, 'M')) - 1] + ' ' + Utilities.formatDate(d, CFG.TIME_ZONE, 'yyyy');
}

function dateTimeId_(d) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return days[Number(Utilities.formatDate(d, CFG.TIME_ZONE, 'u')) % 7] + ', ' + Utilities.formatDate(d, CFG.TIME_ZONE, 'dd') + ' ' + months[Number(Utilities.formatDate(d, CFG.TIME_ZONE, 'M')) - 1] + ' ' + Utilities.formatDate(d, CFG.TIME_ZONE, 'yyyy') + ', pukul ' + Utilities.formatDate(d, CFG.TIME_ZONE, 'HH:mm');
}

function sanitizeFileName_(s) { return String(s || 'Dokumen').replace(/[\\/:*?"<>|#%{}[\]]/g, '_').replace(/\s+/g, '_').slice(0, 150); }
function escapeRegex_(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function escapeHtml_(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function stripHtml_(v) { return String(v || '').replace(/<[^>]*>/g, ''); }
function errorMessage_(e) { return e && e.message ? e.message : String(e); }
