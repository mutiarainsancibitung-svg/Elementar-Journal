import * as XLSX from 'xlsx';

/**
 * Utilitas Ekspor & Impor Excel (.xlsx) berbasis SheetJS (xlsx)
 * untuk menjamin kompatibilitas penuh dengan Microsoft Excel Desktop, Google Sheets, dan LibreOffice.
 */

function getGuideSheetRows() {
  return [
    ['Kolom', 'Wajib?', 'Aturan & Keterangan Pengisian'],
    ['Username', 'Ya', 'Isi email atau username tanpa spasi (3-80 karakter). Huruf otomatis disimpan kecil. Jangan gunakan "superadmin".'],
    ['Nama Lengkap', 'Ya', 'Nama lengkap Verifikator atau Superadmin yang tampil pada riwayat dan audit verifikasi.'],
    ['Role', 'Ya', 'Pilih salah satu: "Verifikator" (akses verifikasi & penerbitan) atau "Superadmin" (akses penuh sistem).'],
    ['Status', 'Ya', 'Pilih salah satu: "Aktif" (bisa login) atau "Nonaktif" (login ditolak).'],
    ['Password / Password Baru', 'Wajib utk akun baru', 'Minimal 8 karakter. Saat memperbarui akun lama dari file ekspor, kosongkan jika password tidak diubah.'],
    ['ID / Dibuat Oleh / Terakhir Login', 'Opsional / Informasi', 'Kolom informasi hasil ekspor. Diabaikan otomatis saat impor agar keamanan akun tetap terjaga.']
  ];
}

function slugJournalName(journalName) {
  return (
    String(journalName || 'ELEMENTAR')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'ELEMENTAR'
  );
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal mengonversi file Excel untuk diunduh.'));
    reader.readAsDataURL(blob);
  });
}

async function triggerExcelDownload(workbook, fileName) {
  const wbBytes = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
    compression: true
  });

  const blob = new Blob([wbBytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });

  if (
    typeof window !== 'undefined' &&
    window.navigator &&
    typeof window.navigator.msSaveOrOpenBlob === 'function'
  ) {
    window.navigator.msSaveOrOpenBlob(blob, fileName);
    return blobToDataUrl(blob);
  }

  let href = '';
  let isObjectUrl = false;
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      href = URL.createObjectURL(blob);
      isObjectUrl = true;
    } else {
      href = await blobToDataUrl(blob);
    }
  } catch {
    href = await blobToDataUrl(blob);
    isObjectUrl = false;
  }

  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    if (link.parentNode) link.parentNode.removeChild(link);
    if (isObjectUrl) URL.revokeObjectURL(href);
  }, 60000);

  return blobToDataUrl(blob);
}

function appendSheetWithWidths(workbook, sheetName, rows, widths) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = widths.map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(workbook, ws, sheetName);
}

/**
 * Mengunduh template Excel (.xlsx) kosong dengan contoh pengisian dan sheet panduan.
 */
export async function downloadUsersTemplateExcel(journalName = 'ELEMENTAR') {
  const headers = ['Username', 'Nama Lengkap', 'Role', 'Status', 'Password'];
  const sampleRows = [
    ['verifikator1@uinjkt.ac.id', 'Verifikator Redaksi 1', 'Verifikator', 'Aktif', 'Elementar2026!'],
    ['verifikator2@uinjkt.ac.id', 'Verifikator Redaksi 2', 'Verifikator', 'Aktif', 'Verifikator2026!']
  ];

  const wb = XLSX.utils.book_new();
  appendSheetWithWidths(wb, 'Akun Pengguna', [headers, ...sampleRows], [30, 30, 18, 15, 24]);
  appendSheetWithWidths(wb, 'Panduan Pengisian', getGuideSheetRows(), [28, 22, 76]);

  const fileName = `Template_Kelola_Pengguna_${slugJournalName(journalName)}.xlsx`;
  const dataUrl = await triggerExcelDownload(wb, fileName);
  return { fileName, dataUrl };
}

/**
 * Mengekspor seluruh daftar akun pengguna ke Excel (.xlsx) yang siap diedit & diimpor kembali.
 */
export async function downloadUsersExportExcel(users = [], journalName = 'ELEMENTAR') {
  const headers = [
    'ID',
    'Username',
    'Nama Lengkap',
    'Role',
    'Status',
    'Password Baru',
    'Dibuat Oleh',
    'Terakhir Login'
  ];

  const dataRows = (Array.isArray(users) ? users : []).map((u) => [
    u.id || '',
    u.username || '',
    u.name || '',
    u.role || 'Verifikator',
    u.status || 'Aktif',
    '',
    u.createdBy || '-',
    u.lastLogin || '-'
  ]);

  const wb = XLSX.utils.book_new();
  appendSheetWithWidths(
    wb,
    'Akun Pengguna',
    [headers, ...dataRows],
    [16, 30, 30, 16, 15, 24, 20, 22]
  );
  appendSheetWithWidths(wb, 'Panduan Pengisian', getGuideSheetRows(), [28, 22, 76]);

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const fileName = `Data_Akun_Pengguna_${slugJournalName(journalName)}_${stamp}.xlsx`;
  const dataUrl = await triggerExcelDownload(wb, fileName);
  return { fileName, dataUrl };
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Membaca file Excel (.xlsx / .xls / .csv) pengguna dan memetakan kolom secara dinamis berdasarkan header.
 */
export async function parseUsersExcelFile(file, existingUsers = []) {
  if (!file) throw new Error('Pilih file Excel (.xlsx) terlebih dahulu.');
  if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
    throw new Error('Format file harus .xlsx, .xls, atau .csv.');
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('Worksheet tidak ditemukan di dalam file Excel.');
  }

  const targetSheetName =
    wb.SheetNames.find((n) => /akun\s*pengguna|template\s*pengguna|users/i.test(n)) ||
    wb.SheetNames.find((n) => !/panduan|guide/i.test(n)) ||
    wb.SheetNames[0];

  const ws = wb.Sheets[targetSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  const matrix = rawMatrix.filter((row) => Array.isArray(row) && row.some((v) => String(v ?? '').trim() !== ''));

  if (matrix.length < 2) {
    throw new Error('File Excel tidak berisi baris data pengguna.');
  }

  let headerIdx = -1;
  let colMap = {};

  for (let i = 0; i < Math.min(3, matrix.length); i++) {
    const row = matrix[i];
    const temp = {};
    row.forEach((cell, idx) => {
      const h = normalizeHeader(cell);
      if (!h) return;
      if (temp.username === undefined && /^(username|email|username \/ email)$/i.test(h)) temp.username = idx;
      else if (temp.name === undefined && /^(nama lengkap|nama|name|full name)$/i.test(h)) temp.name = idx;
      else if (temp.role === undefined && /^(role|role akses|hak akses|peran)$/i.test(h)) temp.role = idx;
      else if (temp.status === undefined && /^(status|status akun)$/i.test(h)) temp.status = idx;
      else if (
        temp.password === undefined &&
        /^(password|password baru|password baru \(opsional\)|kata sandi)$/i.test(h)
      ) {
        temp.password = idx;
      } else if (temp.id === undefined && /^id$/i.test(h)) temp.id = idx;
    });
    if (temp.username !== undefined) {
      headerIdx = i;
      colMap = temp;
      break;
    }
  }

  if (headerIdx === -1 || colMap.username === undefined) {
    throw new Error('Header kolom "Username" tidak ditemukan. Pastikan menggunakan Template Excel (.xlsx) yang sesuai.');
  }

  const existingMap = {};
  (Array.isArray(existingUsers) ? existingUsers : []).forEach((u) => {
    const uname = String(u.username || '').trim().toLowerCase();
    if (uname) existingMap[uname] = u;
  });

  const seenInFile = {};
  const parsedRows = [];

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const line = matrix[r];
    const username = String(line[colMap.username] ?? '').trim().toLowerCase();
    const name = colMap.name !== undefined ? String(line[colMap.name] ?? '').trim() : '';
    const rawRole = colMap.role !== undefined ? String(line[colMap.role] ?? '').trim() : 'Verifikator';
    const rawStatus = colMap.status !== undefined ? String(line[colMap.status] ?? '').trim() : 'Aktif';
    const password = colMap.password !== undefined ? String(line[colMap.password] ?? '') : '';
    const id = colMap.id !== undefined ? String(line[colMap.id] ?? '').trim() : '';

    if (!username && !name && !password) continue;

    const role = /^superadmin$/i.test(rawRole) ? 'Superadmin' : 'Verifikator';
    const status = /^nonaktif$/i.test(rawStatus) ? 'Nonaktif' : 'Aktif';
    const isMaster = username === 'superadmin' || id.toUpperCase() === 'MASTER';
    const existing = existingMap[username];

    let actionType = existing ? 'update' : 'create';
    let valid = true;
    let note = existing ? 'Perbarui data akun' : 'Buat akun baru';

    if (isMaster) {
      actionType = 'skip';
      valid = true;
      note = 'Akun Superadmin Utama dilindungi (dilewati)';
    } else if (seenInFile[username]) {
      actionType = 'invalid';
      valid = false;
      note = 'Username duplikat di dalam file Excel';
    } else if (!/^[a-z0-9._@-]{3,80}$/.test(username)) {
      actionType = 'invalid';
      valid = false;
      note = 'Username harus 3-80 karakter tanpa spasi';
    } else if (!existing && !name) {
      actionType = 'invalid';
      valid = false;
      note = 'Nama Lengkap wajib diisi untuk akun baru';
    } else if (!existing && password.length < 8) {
      actionType = 'invalid';
      valid = false;
      note = 'Password minimal 8 karakter untuk akun baru';
    } else if (existing && password.length > 0 && password.length < 8) {
      actionType = 'invalid';
      valid = false;
      note = 'Password baru minimal 8 karakter (atau kosongkan jika tidak diubah)';
    }

    if (username && !isMaster) seenInFile[username] = true;

    parsedRows.push({
      rowNumber: r + 1,
      id,
      username,
      name: name || (existing ? existing.name : ''),
      role,
      status,
      password,
      actionType,
      valid,
      note
    });
  }

  if (parsedRows.length === 0) {
    throw new Error('Tidak ada data pengguna valid yang terbaca dari file Excel.');
  }

  return parsedRows;
}
