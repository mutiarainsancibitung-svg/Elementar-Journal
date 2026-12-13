/**
 * Utilitas Ekspor & Impor Excel (.xlsx) tanpa dependensi eksternal.
 * Menggunakan arsip ZIP (STORE untuk penulisan, STORE/DEFLATE untuk pembacaan)
 * dan OOXML standar agar kompatibel dengan Microsoft Excel, Google Sheets, dan LibreOffice.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() >> 1) & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function buildZipBlob(entries) {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = dosDateTime();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  entries.forEach((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  });

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, endRecord], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(idx) {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function colLetterToIndex(ref) {
  const letters = String(ref || '').replace(/[^A-Za-z]/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function createSharedStringsCollector() {
  const list = [];
  const indexMap = new Map();
  let totalCount = 0;

  function add(text) {
    const str = String(text ?? '');
    totalCount += 1;
    if (indexMap.has(str)) {
      return indexMap.get(str);
    }
    const idx = list.length;
    list.push(str);
    indexMap.set(str, idx);
    return idx;
  }

  function toXml() {
    const itemsXml = list
      .map((str) => `<si><t xml:space="preserve">${escapeXml(str)}</t></si>`)
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalCount}" uniqueCount="${list.length}">${itemsXml}</sst>`;
  }

  return { add, toXml };
}

function buildRowsXml(rows, sharedStrings, styleResolver) {
  return rows
    .map((rowValues, rowIdx) => {
      const rowNum = rowIdx + 1;
      const styleId = typeof styleResolver === 'function' ? styleResolver(rowIdx) : 2;
      const height = rowIdx === 0 ? 26 : 22;
      const cells = rowValues
        .map((val, colIdx) => {
          const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
          const text = String(val ?? '');
          if (text === '') {
            return `<c r="${ref}" s="${styleId}"/>`;
          }
          const strIdx = sharedStrings.add(text);
          return `<c r="${ref}" s="${styleId}" t="s"><v>${strIdx}</v></c>`;
        })
        .join('');
      return `<row r="${rowNum}" ht="${height}" customHeight="1">${cells}</row>`;
    })
    .join('');
}

function buildWorkbookStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FF17365D"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEAF0F7"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD0D7DE"/></left>
      <right style="thin"><color rgb="FFD0D7DE"/></right>
      <top style="thin"><color rgb="FFD0D7DE"/></top>
      <bottom style="thin"><color rgb="FFD0D7DE"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
}

function buildWorksheetXml({ widths, rows, sharedStrings, styleResolver, freezeRow = 1, validations = [], isFirstSheet = true }) {
  const rowCount = Math.max(1, rows.length);
  const colCount = Math.max(1, widths.length);
  const dimensionRef = `A1:${colIndexToLetter(colCount - 1)}${rowCount}`;

  const colsXml = widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const tabSelectedAttr = isFirstSheet ? ' tabSelected="1"' : '';
  const freezeXml = freezeRow
    ? `<sheetViews><sheetView${tabSelectedAttr} workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freezeRow + 1}" sqref="A${freezeRow + 1}"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView${tabSelectedAttr} workbookViewId="0"/></sheetViews>`;

  const rowsXml = buildRowsXml(rows, sharedStrings, styleResolver);

  const validationXml = validations.length
    ? `<dataValidations count="${validations.length}">${validations
        .map(
          (v) =>
            `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${v.sqref}"><formula1>"${escapeXml(
              v.list.join(',')
            )}"</formula1></dataValidation>`
        )
        .join('')}</dataValidations>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="${dimensionRef}"/>
  ${freezeXml}
  <sheetFormatPr defaultRowHeight="15"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${validationXml}
  <pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
</worksheet>`;
}

function buildMultiSheetXlsxBlob(sheets) {
  const sharedStrings = createSharedStringsCollector();

  const sheetXmlFiles = sheets.map((sheet, idx) => ({
    name: `xl/worksheets/sheet${idx + 1}.xml`,
    content: buildWorksheetXml({ ...sheet, sharedStrings, isFirstSheet: idx === 0 })
  }));

  const overrideParts = sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${overrideParts}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbSheetsXml = sheets
    .map((sheet, idx) => `<sheet name="${escapeXml(sheet.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`)
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <fileVersion appName="xl" lastEdited="5" lowestEdited="5" rupBuild="9303"/>
  <workbookPr defaultThemeVersion="124226"/>
  <bookViews>
    <workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="14000"/>
  </bookViews>
  <sheets>${wbSheetsXml}</sheets>
  <calcPr calcId="145621"/>
</workbook>`;

  const wbRelsList = sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('');

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wbRelsList}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId${sheets.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  return buildZipBlob([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rootRels },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: buildWorkbookStylesXml() },
    { name: 'xl/sharedStrings.xml', content: sharedStrings.toXml() },
    ...sheetXmlFiles
  ]);
}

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

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal mengonversi file Excel untuk diunduh.'));
    reader.readAsDataURL(blob);
  });
}

async function triggerBlobDownload(blob, fileName) {
  if (typeof window !== 'undefined' && window.navigator && typeof window.navigator.msSaveOrOpenBlob === 'function') {
    window.navigator.msSaveOrOpenBlob(blob, fileName);
    return;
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

function slugJournalName(journalName) {
  return String(journalName || 'ELEMENTAR')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'ELEMENTAR';
}

/**
 * Mengunduh template Excel (.xlsx) kosong dengan contoh pengisian dan dropdown validasi.
 */
export async function downloadUsersTemplateExcel(journalName = 'ELEMENTAR') {
  const headers = ['Username', 'Nama Lengkap', 'Role', 'Status', 'Password'];
  const sampleRows = [
    ['verifikator1@uinjkt.ac.id', 'Verifikator Redaksi 1', 'Verifikator', 'Aktif', 'Elementar2026!'],
    ['verifikator2@uinjkt.ac.id', 'Verifikator Redaksi 2', 'Verifikator', 'Aktif', 'Verifikator2026!']
  ];

  const blob = buildMultiSheetXlsxBlob([
    {
      name: 'Akun Pengguna',
      widths: [30, 30, 18, 16, 24],
      rows: [headers, ...sampleRows],
      styleResolver: (rowIdx) => (rowIdx === 0 ? 1 : 2),
      freezeRow: 1,
      validations: [
        { sqref: 'C2:C500', list: ['Superadmin', 'Verifikator'] },
        { sqref: 'D2:D500', list: ['Aktif', 'Nonaktif'] }
      ]
    },
    {
      name: 'Panduan Pengisian',
      widths: [28, 22, 76],
      rows: getGuideSheetRows(),
      styleResolver: (rowIdx) => (rowIdx === 0 ? 1 : rowIdx === 1 ? 3 : 2),
      freezeRow: 1
    }
  ]);

  const fileName = `Template_Kelola_Pengguna_${slugJournalName(journalName)}.xlsx`;
  const dataUrl = await triggerBlobDownload(blob, fileName);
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

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const blob = buildMultiSheetXlsxBlob([
    {
      name: 'Akun Pengguna',
      widths: [16, 30, 30, 16, 15, 24, 20, 22],
      rows: [headers, ...dataRows],
      styleResolver: (rowIdx) => (rowIdx === 0 ? 1 : 2),
      freezeRow: 1,
      validations: [
        { sqref: 'D2:D500', list: ['Superadmin', 'Verifikator'] },
        { sqref: 'E2:E500', list: ['Aktif', 'Nonaktif'] }
      ]
    },
    {
      name: 'Panduan Pengisian',
      widths: [28, 22, 76],
      rows: getGuideSheetRows(),
      styleResolver: (rowIdx) => (rowIdx === 0 ? 1 : rowIdx === 1 ? 3 : 2),
      freezeRow: 1
    }
  ]);

  const fileName = `Data_Akun_Pengguna_${slugJournalName(journalName)}_${stamp}.xlsx`;
  const dataUrl = await triggerBlobDownload(blob, fileName);
  return { fileName, dataUrl };
}

/* ========================= PEMBACA XLSX (IMPORT) ========================= */

async function unzipXlsxEntries(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Cari End of Central Directory (0x06054b50) dari akhir file
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('File bukan format Excel (.xlsx) yang valid.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const files = {};

  let ptr = cdOffset;
  for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;

    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);

    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (view.getUint32(localOffset, true) !== 0x04034b50) continue;
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressedSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      files[name] = compressedSlice;
    } else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('Browser Anda tidak mendukung dekompresi file .xlsx secara langsung. Gunakan browser Chrome/Edge terbaru.');
      }
      const stream = new Blob([compressedSlice]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const decompressed = await new Response(stream).arrayBuffer();
      files[name] = new Uint8Array(decompressed);
    }
  }

  return files;
}

function parseXmlText(bytes) {
  if (!bytes) return null;
  const text = new TextDecoder('utf-8').decode(bytes);
  return new DOMParser().parseFromString(text, 'application/xml');
}

function extractSharedStrings(files) {
  const doc = parseXmlText(files['xl/sharedStrings.xml']);
  if (!doc) return [];
  const items = Array.from(doc.getElementsByTagName('si'));
  return items.map((si) => {
    const tNodes = Array.from(si.getElementsByTagName('t'));
    return tNodes.map((n) => n.textContent || '').join('');
  });
}

function resolveTargetWorksheetPath(files) {
  const wbDoc = parseXmlText(files['xl/workbook.xml']);
  const relsDoc = parseXmlText(files['xl/_rels/workbook.xml.rels']);

  if (wbDoc && relsDoc) {
    const relMap = {};
    Array.from(relsDoc.getElementsByTagName('Relationship')).forEach((rel) => {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target') || '';
      if (id && target) {
        relMap[id] = target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target}`;
      }
    });

    const sheetNodes = Array.from(wbDoc.getElementsByTagName('sheet'));
    const preferred =
      sheetNodes.find((s) => /akun\s*pengguna|template\s*pengguna|users/i.test(s.getAttribute('name') || '')) ||
      sheetNodes.find((s) => !/panduan|guide/i.test(s.getAttribute('name') || '')) ||
      sheetNodes[0];

    if (preferred) {
      const rId = preferred.getAttribute('r:id') || preferred.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      if (rId && relMap[rId] && files[relMap[rId]]) {
        return relMap[rId];
      }
    }
  }

  if (files['xl/worksheets/sheet1.xml']) return 'xl/worksheets/sheet1.xml';
  const fallback = Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));
  if (!fallback) throw new Error('Worksheet tidak ditemukan di dalam file .xlsx.');
  return fallback;
}

function parseWorksheetMatrix(sheetDoc, sharedStrings) {
  const rows = Array.from(sheetDoc.getElementsByTagName('row'));
  const matrix = [];

  rows.forEach((rowEl) => {
    const cells = Array.from(rowEl.getElementsByTagName('c'));
    const rowArr = [];
    cells.forEach((cell) => {
      const ref = cell.getAttribute('r') || '';
      const colIdx = ref ? colLetterToIndex(ref) : rowArr.length;
      const cellType = cell.getAttribute('t') || '';

      let value = '';
      if (cellType === 's') {
        const vNode = cell.getElementsByTagName('v')[0];
        const idx = Number(vNode ? vNode.textContent : -1);
        value = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
      } else if (cellType === 'inlineStr') {
        const tNodes = Array.from(cell.getElementsByTagName('t'));
        value = tNodes.map((n) => n.textContent || '').join('');
      } else {
        const vNode = cell.getElementsByTagName('v')[0];
        value = vNode ? vNode.textContent || '' : '';
      }

      rowArr[colIdx] = String(value).trim();
    });

    if (rowArr.some((v) => v && v.trim() !== '')) {
      matrix.push(rowArr);
    }
  });

  return matrix;
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Membaca file .xlsx pengguna dan memetakan kolom secara dinamis berdasarkan header.
 */
export async function parseUsersExcelFile(file, existingUsers = []) {
  if (!file) throw new Error('Pilih file Excel (.xlsx) terlebih dahulu.');
  if (!/\.xlsx$/i.test(file.name || '')) {
    throw new Error('Format file harus .xlsx. Silakan unduh template .xlsx terlebih dahulu.');
  }

  const files = await unzipXlsxEntries(file);
  const sharedStrings = extractSharedStrings(files);
  const sheetPath = resolveTargetWorksheetPath(files);
  const sheetDoc = parseXmlText(files[sheetPath]);
  if (!sheetDoc) throw new Error('Isi worksheet Excel tidak dapat dibaca.');

  const matrix = parseWorksheetMatrix(sheetDoc, sharedStrings);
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
      else if (temp.password === undefined && /^(password|password baru|password baru \(opsional\)|kata sandi)$/i.test(h)) temp.password = idx;
      else if (temp.id === undefined && /^id$/i.test(h)) temp.id = idx;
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
    const username = String(line[colMap.username] || '').trim().toLowerCase();
    const name = colMap.name !== undefined ? String(line[colMap.name] || '').trim() : '';
    const rawRole = colMap.role !== undefined ? String(line[colMap.role] || '').trim() : 'Verifikator';
    const rawStatus = colMap.status !== undefined ? String(line[colMap.status] || '').trim() : 'Aktif';
    const password = colMap.password !== undefined ? String(line[colMap.password] || '') : '';
    const id = colMap.id !== undefined ? String(line[colMap.id] || '').trim() : '';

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
