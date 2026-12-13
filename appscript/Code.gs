/***************************************************************
 * ELEMENTAR | SISTEM LoA & INVOICE
 * Google Apps Script Web App
 * Baris 1 = kelompok header, baris 2 = nama kolom, baris 3+ = data.
 ***************************************************************/
const CFG = Object.freeze({
  SPREADSHEET_ID: '1BWT8qOaoW_8Xr6-ZHlNCE60sdredEPgCmdnA3HUkbXs',
  LOGO_FILE_ID: '1kolbVPanwZqs1vAMhFGR0fxwu1YsbFjb',
  FORM_SHEET: 'Form LoA dan Invoice',
  AUTHORS_SHEET: 'Nama Penulis',
  NUMBERS_SHEET: 'Data Nomor Surat',
  SETTINGS_SHEET: 'Template dan Simpan Data',
  EMAIL_SHEET: 'Template Email',
  HEADER_ROW: 2,
  DATA_START_ROW: 3,
  NUMBER_HEADER_ROW: 1,
  NUMBER_DATA_START_ROW: 2,
  FORM_LAST_COL: 34,
  MAX_UPLOAD_BYTES: 1024 * 1024,
  TIME_ZONE: 'Asia/Jakarta',
  REG_PREFIX: 'Elementar-',
  SESSION_SECONDS: 21600,
  LOGIN_LOCK_SECONDS: 900,
  MAX_LOGIN_ATTEMPTS: 6
});
const COL = Object.freeze({
  TIMESTAMP:1, EMAIL:2, TITLE:3, AMOUNT:4, PAYMENT:5, COPYRIGHT:6,
  REGISTRATION:7, VOLUME:8, ISSUE:9, PUBLICATION_MONTH:10, PUBLICATION_YEAR:11,
  LEGACY_LETTER_NUMBER:12, LETTER_DAY:13, LETTER_MONTH_ROMAN:14, LETTER_YEAR:15, LETTER_DATE_LONG:16,
  LOA_NUMBER:17, VERIFICATION:18, LOA_STATUS:19, LOA_STATUS_URL:20, LOA_PDF_URL:21, LOA_EMAIL_STATUS:22,
  INVOICE_NUMBER:23, INVOICE_ACTION:24, INVOICE_STATUS:25, INVOICE_STATUS_URL:26, INVOICE_PDF_URL:27, INVOICE_EMAIL_STATUS:28,
  RECEIPT_NUMBER:29, RECEIPT_ACTION:30, RECEIPT_STATUS:31, RECEIPT_STATUS_URL:32, RECEIPT_PDF_URL:33, RECEIPT_EMAIL_STATUS:34
});
const FORM_HEADERS = [
  'Timestamp','Email','Judul Artikel','Nominal Yang Dibayarkan','Bukti Pembayaran',
  'Upload Surat Pernyataan Hak Cipta','Nomor Registrasi','Volume','Issue','Bulan Terbit','Tahun Terbit',
  'Nomor Surat','Tanggal Surat','Bulan Surat','Tahun Surat','Tanggal, Bulan, Tahun Surat',
  'Nomor Surat LoA','Status Verifikasi','Status LoA','Link Sistem Tampilan LoA','Link PDF LoA','Status Email LoA',
  'Nomor Surat Invoice','Aksi Invoice','Status Invoice','Link Sistem Tampilan Invoice','Link PDF Invoice','Status Email Invoice',
  'Nomor Surat Kuitansi','Aksi Kuitansi','Status Kuitansi','Link Sistem Tampilan Kuitansi','Link PDF Kuitansi','Status Email Kuitansi'
];
const AUTHOR_HEADERS = ['Nomor','Nama Penulis','Asal Institusi','Corresponding','Nomor Registrasi'];
const NUMBER_HEADERS = ['Nomor','NomorSurat','Nomor Surat Lengkap','Jenis Surat','Nama File','Link Surat PDF'];
const PUBLICATION_MONTHS_ID = Object.freeze(['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']);

/* ROUTER */
function doGet(e) {
  const p=(e&&e.parameter)?e.parameter:{};
  const page=String(p.page||'').toLowerCase();
  if(page==='admin'){
    const t=HtmlService.createTemplateFromFile('admin');
    t.logoDataUri=getLogoDataUri_();
    return t.evaluate().setTitle('Dashboard Admin | ELEMENTAR').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  if(p.v){
    const shortStatus=resolveShortStatus_(p.v);
    const html=shortStatus?renderPublicStatusPage_(shortStatus.type,shortStatus.reg,shortStatus.token):statusPageHtml_({heading:'Tautan verifikasi tidak ditemukan',description:'Tautan verifikasi tidak valid atau sudah tidak tersedia.',status:'Tautan tidak valid',tone:'rejected'});
    return HtmlService.createHtmlOutput(html).setTitle('Verifikasi Dokumen | ELEMENTAR').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  if(page==='status')return HtmlService.createHtmlOutput(renderPublicStatusPage_(p.type,p.reg,p.token)).setTitle('Verifikasi Dokumen | ELEMENTAR').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  const t=HtmlService.createTemplateFromFile('index');
  t.logoDataUri=getLogoDataUri_();
  t.copyrightTemplateUrl=normalizeDocsTemplateUrl_(getSettingValue_('B5'));
  t.webAppUrl=getSettingValue_('B11')||'';
  return t.evaluate().setTitle('Form Bukti Pembayaran Artikel | ELEMENTAR').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const raw=(e&&e.postData&&e.postData.contents)?e.postData.contents:'{}';
    const body=JSON.parse(raw);
    const action=String(body.action||'').trim();
    let data=null;

    if(action==='ping')data={status:'ok',timestamp:new Date().toISOString()};
    else if(action==='getPublicFormConfig')data=getPublicFormConfig();
    else if(action==='getSubmissionProgress')data=getSubmissionProgress(body.progressId);
    else if(action==='submitApplication')data=submitApplication(body.payload);
    else if(action==='adminLogin')data=adminLogin(body.password);
    else if(action==='adminLogout')data=adminLogout(body.token);
    else if(action==='adminGetDashboard')data=adminGetDashboard(body.token,body.searchText||'');
    else if(action==='adminGetProcessProgress')data=getAdminProcessProgress(body.token,body.progressId);
    else if(action==='adminIssueLoA')data=adminIssueLoA(body.token,body.registration,body.updates,body.progressId);
    else if(action==='adminSendInvoice')data=adminSendInvoice(body.token,body.registration,body.progressId);
    else if(action==='adminSendReceipt')data=adminSendReceipt(body.token,body.registration,body.progressId);
    else if(action==='adminExecuteAll')data=adminExecuteAll(body.token,body.registration,body.updates,body.progressId);
    else throw new Error('Action tidak dikenal: '+action);

    return jsonResponse_({ok:true,data:data});
  } catch (err) {
    return jsonResponse_({ok:false,error:errorMessage_(err)});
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
    .addItem('1. Ambil URL dari Web App Aktif','useActiveWebAppUrl')
    .addItem('2. Edit URL Web App (isi manual di B11)','editWebAppUrls')
    .addSeparator()
    .addItem('3. Setup / Perbarui Sistem','setupLoASystem')
    .addItem('4. Cek Folder Drive B6:B10','checkSystemFolders')
    .addItem('5. Otorisasi Layanan','authorizeSystemServices')
    .addItem('6. Eksekusi Kolom Kosong (LoA/Invoice/Kuitansi)','executeMissingOutputs')
    .addSeparator()
    .addItem('Atur / Ganti Password Admin','setAdminPassword')
    .addItem('Buka Dashboard Admin (lihat B12)','openAdminDashboard')
    .addToUi();
}

function useActiveWebAppUrl() {
  const ss=getSpreadsheet_();
  const activeUrl=ScriptApp.getService().getUrl();
  if(!activeUrl){ss.toast('Web App aktif belum ditemukan. Deploy terlebih dahulu melalui Deploy > Manage deployments.','Sistem ELEMENTAR',8);return;}
  saveWebAppUrl_(activeUrl);
  ss.toast('URL Web App aktif disimpan: B11 = Form dan B12 = Dashboard Admin.','Sistem ELEMENTAR',8);
}

function editWebAppUrls() {
  const ss=getSpreadsheet_();
  const settings=ss.getSheetByName(CFG.SETTINGS_SHEET);
  if(!settings)throw new Error('Sheet Template dan Simpan Data belum ditemukan. Jalankan setupLoASystem() terlebih dahulu.');
  ss.setActiveSheet(settings);
  settings.getRange('B11').setBackground('#FFF2CC').setNote('INPUT MANUAL: tempel URL deployment Web App Google Apps Script yang berakhiran /exec, lalu tekan Enter. Sistem akan mengisi B12 secara otomatis.');
  settings.getRange('B11').activate();
  ss.toast('Tempel URL Web App terbaru pada B11, lalu tekan Enter. B12 akan terisi otomatis sebagai URL Dashboard Admin.','Sistem ELEMENTAR',10);
}

function updateWebAppUrl(webAppUrl) {
  const raw=String(webAppUrl||'').trim();
  const base=raw.split(/[?#]/)[0].replace(/\/+$/,'');
  if(!isValidAppsScriptWebAppUrl_(base))throw new Error('URL tidak valid. Tempel URL deployment Web App Google Apps Script yang berakhiran /exec.');
  saveWebAppUrl_(base);
  return 'URL manual berhasil disimpan. B11 berisi URL Form dan B12 berisi URL Dashboard Admin.';
}

function saveWebAppUrl_(baseUrl) {
  const base=String(baseUrl||'').trim().split(/[?#]/)[0].replace(/\/+$/,'');
  if(!isValidAppsScriptWebAppUrl_(base))throw new Error('URL Web App tidak valid.');
  const settings=getSpreadsheet_().getSheetByName(CFG.SETTINGS_SHEET);
  if(!settings)throw new Error('Sheet Template dan Simpan Data belum ditemukan.');
  const adminUrl=base+'?page=admin';
  settings.getRange('B11').setRichTextValue(makeLinkRichText_(base,base)).setBackground('#FFF2CC');
  settings.getRange('B12').setRichTextValue(makeLinkRichText_(adminUrl,adminUrl)).setBackground('#EAF2FF');
  getSpreadsheet_().toast('URL Web App disimpan ke B11 dan B12.','Sistem ELEMENTAR',5);
}

function isValidAppsScriptWebAppUrl_(url) {
  return /^https:\/\/script\.google\.com\/(?:macros\/s\/[^/?#]+|a\/macros\/[^/?#]+\/s\/[^/?#]+)\/exec(?:\?[^#]*)?$/i.test(String(url || '').trim());
}
function openAdminDashboard() {
  const ss=getSpreadsheet_(),settings=ss.getSheetByName(CFG.SETTINGS_SHEET);
  if(!settings){ss.toast('Sheet Template dan Simpan Data belum ditemukan.','Sistem ELEMENTAR',7);return;}
  const url=String(settings.getRange('B12').getDisplayValue()||'').trim();
  ss.setActiveSheet(settings);settings.getRange('B12').activate();
  if(!url)ss.toast('URL Dashboard Admin belum tersedia. Isi B11 atau gunakan Ambil URL dari Web App Aktif.','Sistem ELEMENTAR',8);
  else ss.toast('URL Dashboard Admin tersedia pada B12. Klik tautan di sel tersebut untuk membukanya.','Sistem ELEMENTAR',8);
}

function checkSystemFolders() {
  const ss=getSpreadsheet_(),settings=ss.getSheetByName(CFG.SETTINGS_SHEET);
  const checks=[['B6','Hasil Generate LoA'],['B7','Hasil Generate Invoice'],['B8','Hasil Generate Kuitansi'],['B9','Upload Bukti Pembayaran'],['B10','Upload Surat Pernyataan Hak Cipta']];
  const lines=checks.map(item=>{
    try{const folder=getFolderFromSetting_(item[0]);const result='OK - '+folder.getName();if(settings)settings.getRange(item[0]).setNote(result);return item[0]+': '+result;}
    catch(err){const result='PERLU DIPERBAIKI - '+errorMessage_(err);if(settings)settings.getRange(item[0]).setNote(result);return item[0]+': '+result;}
  });
  ss.toast(lines.join(' | '),'Pemeriksaan Folder Drive',10);
}

function authorizeSystemServices() {
  const ss=getSpreadsheet_();
  DriveApp.getRootFolder().getName();MailApp.getRemainingDailyQuota();
  ['B2','B3','B4','B5'].forEach(cell=>{const id=extractDriveId_(getSettingValue_(cell));if(id)DocumentApp.openById(id).getBody().getText();});
  try{UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=24x24&data=ELEMENTAR',{muteHttpExceptions:true});}catch(err){}
  ss.toast('Pemeriksaan izin layanan selesai. Jika Google menampilkan layar izin, setujui semua izin yang diminta.','Sistem ELEMENTAR',8);
}

function setupLoASystem() {
  const ss=getSpreadsheet_();
  try{ss.setSpreadsheetLocale('id_ID');ss.setSpreadsheetTimeZone(CFG.TIME_ZONE);}catch(err){}
  const form=getOrCreateSheet_(ss,CFG.FORM_SHEET);
  const authors=getOrCreateSheet_(ss,CFG.AUTHORS_SHEET);
  const numbers=getOrCreateSheet_(ss,CFG.NUMBERS_SHEET);
  const settings=getOrCreateSheet_(ss,CFG.SETTINGS_SHEET);
  const email=getOrCreateSheet_(ss,CFG.EMAIL_SHEET);
  migrateFormLayout_(form);
  migrateAuthorsLayout_(authors);
  setupFormSheet_(form);
  setupAuthorsSheet_(authors);
  setupNumberSheet_(numbers);
  setupSettingsSheet_(settings);
  setupEmailSheet_(email);
  syncExistingIssuedDocumentsToNumberSheet_();
  installEditTrigger_(ss);
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID',CFG.SPREADSHEET_ID);
  ss.setActiveSheet(form);
  ss.toast('Setup ELEMENTAR selesai. Periksa template B2:B5, folder B6:B10, URL B11:B12, dan Template Email.','Sistem ELEMENTAR',10);
}

/* SHEET LAYOUT */
function setupFormSheet_(sheet) {
  if(sheet.getMaxColumns()<CFG.FORM_LAST_COL)sheet.insertColumnsAfter(sheet.getMaxColumns(),CFG.FORM_LAST_COL-sheet.getMaxColumns());
  const groups=[
    {s:1,e:7,t:'DIISI OLEH USER',c:'#17365D'},
    {s:8,e:16,t:'DATA ADMINISTRASI & TANGGAL SURAT',c:'#176B75'},
    {s:17,e:22,t:'PENERBITAN LoA',c:'#2368D8'},
    {s:23,e:28,t:'PENERBITAN INVOICE',c:'#9A6414'},
    {s:29,e:34,t:'PENERBITAN KUITANSI',c:'#6B4CA5'}
  ];
  sheet.getRange(1,1,1,CFG.FORM_LAST_COL).breakApart();
  groups.forEach(g=>sheet.getRange(1,g.s,1,g.e-g.s+1).merge().setValue(g.t).setBackground(g.c).setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center'));
  sheet.getRange(CFG.HEADER_ROW,1,1,FORM_HEADERS.length).setValues([FORM_HEADERS]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle').setHorizontalAlignment('center');
  sheet.setFrozenRows(CFG.HEADER_ROW);sheet.setRowHeight(1,30);sheet.setRowHeight(2,52);
  [150,210,360,175,190,230,155,90,90,125,110,180,100,105,100,180,220,145,135,260,260,260,220,130,145,260,260,260,220,130,145,260,260,260].forEach((w,i)=>sheet.setColumnWidth(i+1,w));
  const n=Math.max(sheet.getMaxRows(),1000)-2;
  sheet.getRange(3,COL.TIMESTAMP,n,1).setNumberFormat('dd mmm yyyy hh:mm');
  sheet.getRange(3,COL.AMOUNT,n,1).setNumberFormat('"Rp" #,##0');
  [COL.LEGACY_LETTER_NUMBER,COL.LOA_NUMBER,COL.INVOICE_NUMBER,COL.RECEIPT_NUMBER].forEach(c=>sheet.getRange(3,c,n,1).setNumberFormat('@'));
  sheet.getRange(3,COL.LETTER_DAY,n,1).setNumberFormat('00');sheet.getRange(3,COL.LETTER_YEAR,n,1).setNumberFormat('0');sheet.getRange(3,COL.LETTER_DATE_LONG,n,1).setNumberFormat('@');
  const vRule=SpreadsheetApp.newDataValidation().requireValueInList(['Diterima'],true).setAllowInvalid(false).build();
  const actionRule=SpreadsheetApp.newDataValidation().requireValueInList(['Kirim'],true).setAllowInvalid(false).build();
  const monthRule=SpreadsheetApp.newDataValidation().requireValueInList(PUBLICATION_MONTHS_ID,true).setAllowInvalid(false).build();
  sheet.getRange(3,COL.PUBLICATION_MONTH,n,1).setDataValidation(monthRule);
  sheet.getRange(3,COL.VERIFICATION,n,1).setDataValidation(vRule);
  [COL.INVOICE_ACTION,COL.RECEIPT_ACTION].forEach(c=>sheet.getRange(3,c,n,1).setDataValidation(actionRule));
  sheet.getRange(3,1,n,CFG.FORM_LAST_COL).setWrap(true).setVerticalAlignment('middle');
  sheet.getRange(2,COL.LEGACY_LETTER_NUMBER).setNote('Kolom Nomor Surat lama dipertahankan untuk kompatibilitas dan otomatis mengikuti nomor LoA pada kolom Q. Nomor Invoice ada di W dan nomor Kuitansi di AC.');
  const filter=sheet.getFilter();if(filter)filter.remove();
  sheet.getRange(2,1,Math.max(2,sheet.getMaxRows()-1),CFG.FORM_LAST_COL).createFilter();
  syncStatusHighlights_(sheet);
}

function setupAuthorsSheet_(sheet) {
  sheet.getRange('A1:E1').breakApart();sheet.getRange('A1:E1').merge().setValue('DATABASE NAMA PENULIS ELEMENTAR').setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(2,1,1,AUTHOR_HEADERS.length).setValues([AUTHOR_HEADERS]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
  sheet.setFrozenRows(2);[80,280,280,130,180].forEach((w,i)=>sheet.setColumnWidth(i+1,w));sheet.getRange(2,4).setNote('Centang corresponding pada penulis yang menjadi kontak utama. Jika lebih dari satu dicentang, pilihan pertama sesuai urutan penulis yang dipakai pada dokumen.');
}

function setupSettingsSheet_(sheet) {
  migrateSettingsLayout_(sheet);
  sheet.getRange('A1:B1').setValues([['PARAMETER SISTEM','NILAI / LINK']]).setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold');
  [
    ['Template Surat LoA (Google Docs)',2],['Template Invoice (Google Docs)',3],['Template Kuitansi (Google Docs)',4],
    ['Template Surat Pernyataan Hak Cipta (Google Docs)',5],['Folder Hasil Generate LoA (Google Drive)',6],
    ['Folder Hasil Generate Invoice (Google Drive)',7],['Folder Hasil Generate Kuitansi (Google Drive)',8],
    ['Folder Upload Bukti Pembayaran (Google Drive)',9],['Folder Upload Surat Pernyataan Hak Cipta (Google Drive)',10],
    ['URL Web App Form',11],['URL Dashboard Admin',12]
  ].forEach(x=>sheet.getRange(x[1],1).setValue(x[0]));
  const folders=[['B6','ELEMENTAR - Hasil Generate LoA'],['B7','ELEMENTAR - Hasil Generate Invoice'],['B8','ELEMENTAR - Hasil Generate Kuitansi'],['B9','ELEMENTAR - Bukti Pembayaran'],['B10','ELEMENTAR - Surat Pernyataan Hak Cipta']];
  folders.forEach(item=>{if(!String(sheet.getRange(item[0]).getDisplayValue()).trim()){const folder=DriveApp.createFolder(item[1]);sheet.getRange(item[0]).setValue(folder.getUrl());}});
  sheet.setColumnWidth(1,470);sheet.setColumnWidth(2,520);sheet.getRange('A1:B12').setVerticalAlignment('middle').setWrap(true);sheet.getRange('A2:A12').setFontWeight('bold').setFontColor('#28415D');
  sheet.getRange('B11').setBackground('#FFF2CC').setNote('INPUT MANUAL URL WEB APP: tempel URL deployment /exec di sini, lalu tekan Enter. B12 akan dibuat otomatis sebagai URL Dashboard Admin.');
  sheet.getRange('B12').setBackground('#EAF2FF').setNote('URL Dashboard Admin dibuat otomatis dari URL pada B11 dengan tambahan ?page=admin.');
}

function migrateSettingsLayout_(sheet) {
  const labelA4=String(sheet.getRange('A4').getDisplayValue()||'').trim();
  if(labelA4==='Template Kuitansi (Google Docs)')return;
  const labelA3=String(sheet.getRange('A3').getDisplayValue()||'').trim();
  const readCell=row=>{
    const cell=sheet.getRange(row,2),rich=cell.getRichTextValue(),formula=cell.getFormula();
    const match=formula&&formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
    return (rich&&rich.getLinkUrl())||(match&&match[1])||String(cell.getDisplayValue()||cell.getValue()||'').trim();
  };
  const old={};for(let row=2;row<=10;row++)old[row]=readCell(row);
  let mapped=null;
  if(labelA3==='Template Invoice (Google Docs)'){
    // Existing current layout: B2 LoA, B3 Invoice, B4 Copyright, B5:B8 folders, B9:B10 URLs.
    mapped=[old[2],old[3],'',old[4],old[5],old[6],'',old[7],old[8],old[9],old[10]];
  }else if(/Folder Hasil Generate LoA/i.test(labelA3)){
    // Older layout retained for compatibility with the first version of this workbook.
    mapped=[old[2],'','',old[5],old[3],old[7],'',old[4],old[6],old[8],old[9]];
  }
  if(mapped){sheet.getRange('B2:B12').setValues(mapped.map(v=>[v||'']));}
}

function setupEmailSheet_(sheet) {
  sheet.getRange('A1:D1').breakApart();sheet.getRange('A1:D1').merge().setValue('TEMPLATE EMAIL OTOMATIS ELEMENTAR').setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange('A2:D2').setValues([['KETERANGAN','TEMPLATE LoA','TEMPLATE INVOICE','TEMPLATE KUITANSI']]).setBackground('#EAF0F7').setFontColor('#17365D').setFontWeight('bold');
  if(!sheet.getRange('A3').getValue())sheet.getRange('A3').setValue('Subjek Email');if(!sheet.getRange('A4').getValue())sheet.getRange('A4').setValue('Isi Email');
  sheet.setColumnWidth(1,160);[2,3,4].forEach(c=>sheet.setColumnWidth(c,430));sheet.getRange('B4:D4').setWrap(true).setVerticalAlignment('top');sheet.setRowHeight(4,180);
}

function installEditTrigger_(ss) {
  ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='handleFormSheetEdit') ScriptApp.deleteTrigger(t);});
  ScriptApp.newTrigger('handleFormSheetEdit').forSpreadsheet(ss).onEdit().create();
}
function getSpreadsheet_(){ return SpreadsheetApp.openById(CFG.SPREADSHEET_ID); }
function getOrCreateSheet_(ss,name){ return ss.getSheetByName(name)||ss.insertSheet(name); }
function migrateFormLayout_(sheet) {
  if(sheet.getMaxColumns()<CFG.FORM_LAST_COL)sheet.insertColumnsAfter(sheet.getMaxColumns(),CFG.FORM_LAST_COL-sheet.getMaxColumns());
  const qHeader=String(sheet.getRange(2,17).getDisplayValue()||'').trim();
  if(qHeader==='Nomor Surat LoA')return;
  const last=sheet.getLastRow();
  if(last>=3){
    const old=sheet.getRange(3,1,last-2,26).getValues();
    const oldRich={5:sheet.getRange(3,5,last-2,1).getRichTextValues(),6:sheet.getRange(3,6,last-2,1).getRichTextValues(),19:sheet.getRange(3,19,last-2,1).getRichTextValues(),24:sheet.getRange(3,24,last-2,1).getRichTextValues()};
    const next=old.map(r=>{
      const n=new Array(CFG.FORM_LAST_COL).fill('');
      for(let c=0;c<=15;c++)n[c]=r[c];
      n[COL.LOA_NUMBER-1]=r[11]||''; // Nomor LoA lama dipertahankan di kolom khusus LoA.
      n[COL.VERIFICATION-1]=r[16]||'';n[COL.LOA_STATUS-1]=r[17]||'';n[COL.LOA_STATUS_URL-1]=r[18]||'';n[COL.LOA_PDF_URL-1]=r[19]||'';n[COL.LOA_EMAIL_STATUS-1]=r[20]||'';
      n[COL.INVOICE_ACTION-1]=r[21]||'';n[COL.INVOICE_STATUS-1]=r[22]||'';n[COL.INVOICE_STATUS_URL-1]=r[23]||'';n[COL.INVOICE_PDF_URL-1]=r[24]||'';n[COL.INVOICE_EMAIL_STATUS-1]=r[25]||'';
      return n;
    });
    sheet.getRange(3,1,next.length,CFG.FORM_LAST_COL).clearContent();
    sheet.getRange(3,1,next.length,CFG.FORM_LAST_COL).setValues(next);
    [5,6].forEach(c=>sheet.getRange(3,c,last-2,1).setRichTextValues(oldRich[c]));
    // Preserve the legacy shared number in L as well as copying it into Q for old LoA records.
    sheet.getRange(3,COL.LEGACY_LETTER_NUMBER,last-2,1).setValues(old.map(r=>[r[11]||'']));
    const migrated=sheet.getRange(3,1,next.length,CFG.FORM_LAST_COL).getValues();
    migrated.forEach((r,i)=>{if(String(r[COL.INVOICE_STATUS-1]||'')==='Invoice Terbit'&&!r[COL.INVOICE_NUMBER-1])r[COL.INVOICE_NUMBER-1]=legacyInvoiceNumber_(r);});
    sheet.getRange(3,1,migrated.length,CFG.FORM_LAST_COL).setValues(migrated);
    [5,6].forEach(c=>sheet.getRange(3,c,last-2,1).setRichTextValues(oldRich[c]));
    sheet.getRange(3,COL.LOA_STATUS_URL,last-2,1).setRichTextValues(oldRich[19]);
    sheet.getRange(3,COL.INVOICE_STATUS_URL,last-2,1).setRichTextValues(oldRich[24]);
  }
}
function migrateAuthorsLayout_(sheet) {
  const header=String(sheet.getRange(2,5).getDisplayValue()||'').trim();
  if(header==='Nomor Registrasi')return;
  const last=sheet.getLastRow();
  if(last>=3){
    const old=sheet.getRange(3,1,last-2,Math.max(3,sheet.getLastColumn())).getValues();
    const rows=old.map(r=>[r[0]||'',r[1]||'','', 'Tidak', r[2]||'']);
    sheet.getRange(3,1,rows.length,5).clearContent();sheet.getRange(3,1,rows.length,5).setValues(rows);
  }
}
function setupNumberSheet_(sheet) {
  migrateNumberSheetLayout_(sheet);
  if(sheet.getMaxColumns()<6)sheet.insertColumnsAfter(sheet.getMaxColumns(),6-sheet.getMaxColumns());
  sheet.getRange(1,1,1,6).breakApart();
  sheet.getRange(CFG.NUMBER_HEADER_ROW,1,1,NUMBER_HEADERS.length).setValues([NUMBER_HEADERS]).setBackground('#17365D').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
  sheet.setFrozenRows(CFG.NUMBER_HEADER_ROW);[75,115,300,145,420,320].forEach((w,i)=>sheet.setColumnWidth(i+1,w));
  if(sheet.getLastRow()>=CFG.NUMBER_DATA_START_ROW){
    const count=sheet.getLastRow()-CFG.NUMBER_DATA_START_ROW+1;
    sheet.getRange(CFG.NUMBER_DATA_START_ROW,2,count,2).setNumberFormat('@');
    normalizeNumberSheetRecords_(sheet);
    sortNumberSheetRecords_(sheet);
    sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,count,6).setVerticalAlignment('middle').setWrap(true);
  }
  sheet.getRange(CFG.NUMBER_HEADER_ROW,2).setNote('Nomor urut global tiga digit untuk semua jenis surat: 001, 002, 003, dan seterusnya.');
  sheet.getRange(CFG.NUMBER_HEADER_ROW,3).setNote('Nomor surat lengkap. Nomor urutnya sama untuk LoA, Invoice, dan Kuitansi, misalnya 003/INV-Elementar/XI/2026.');
}

function normalizeNumberSheetRecords_(sheet) {
  const last=sheet.getLastRow();
  if(last<CFG.NUMBER_DATA_START_ROW)return;
  const count=last-CFG.NUMBER_DATA_START_ROW+1;
  const rows=sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,count,6).getDisplayValues();
  const sequences=[],fullNumbers=[],types=[];
  rows.forEach(r=>{
    const full=normalizeDocumentNumberText_(r[2]||'');
    const seq=extractSequenceNumber_(full)||extractSequenceNumber_(r[1]);
    sequences.push([seq||String(r[1]||'')]);
    fullNumbers.push([full||String(r[2]||'')]);
    types.push([normalizeDocumentType_(r[3]||'')||String(r[3]||'')]);
  });
  sheet.getRange(CFG.NUMBER_DATA_START_ROW,2,count,1).setNumberFormat('@').setValues(sequences);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW,3,count,1).setNumberFormat('@').setValues(fullNumbers);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW,4,count,1).setValues(types);
}

function sortNumberSheetRecords_(sheet) {
  const last=sheet.getLastRow();
  if(last<CFG.NUMBER_DATA_START_ROW)return;
  const count=last-CFG.NUMBER_DATA_START_ROW+1;
  if(count>1)sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,count,6).sort({column:2,ascending:true});
  const serials=Array.from({length:count},(_,i)=>[i+1]);
  sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,count,1).setValues(serials);
}

function migrateNumberSheetLayout_(sheet) {
  if(sheet.getMaxColumns()<6)sheet.insertColumnsAfter(sheet.getMaxColumns(),6-sheet.getMaxColumns());
  const firstHeader=sheet.getRange(CFG.NUMBER_HEADER_ROW,1,1,6).getDisplayValues()[0].map(v=>String(v||'').trim());
  const firstIsNew=firstHeader[1]==='NomorSurat'&&firstHeader[2]==='Nomor Surat Lengkap'&&firstHeader[3]==='Jenis Surat'&&firstHeader[5]==='Link Surat PDF';
  if(firstIsNew)return;

  // Migrasi dari versi sebelumnya: judul di baris 1, header di baris 2,
  // dan data mulai baris 3. Versi baru memakai header baris 1 dan data baris 2.
  const oldHeader=sheet.getRange(2,1,1,6).getDisplayValues()[0].map(v=>String(v||'').trim());
  const oldIsNew=oldHeader[1]==='NomorSurat'&&oldHeader[2]==='Nomor Surat Lengkap'&&oldHeader[3]==='Jenis Surat'&&oldHeader[5]==='Link Surat PDF';
  const oldIsLegacy=oldHeader[1]==='Nomor Surat'&&oldHeader[2]==='Jenis Surat';
  if(!oldIsNew&&!oldIsLegacy)return;

  const last=sheet.getLastRow();
  let migrated=[],linkValues=[];
  if(last>=3){
    const count=last-2;
    if(oldIsNew){
      const old=sheet.getRange(3,1,count,6).getValues();
      linkValues=sheet.getRange(3,6,count,1).getRichTextValues();
      migrated=old.map(r=>[r[0]||'',extractSequenceNumber_(r[1]||r[2]),String(r[2]||''),String(r[3]||''),String(r[4]||''),'']);
    }else{
      const old=sheet.getRange(3,1,count,5).getValues();
      linkValues=sheet.getRange(3,5,count,1).getRichTextValues();
      migrated=old.map(r=>[r[0]||'',extractSequenceNumber_(r[1]),String(r[1]||''),String(r[2]||''),String(r[3]||''),'']);
    }
  }
  sheet.getRange(1,1,Math.max(2,last),6).breakApart();
  sheet.getRange(1,1,Math.max(2,last),6).clearContent();
  if(migrated.length){
    sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,migrated.length,6).setValues(migrated);
    for(let i=0;i<migrated.length;i++){
      const rich=linkValues[i]&&linkValues[i][0];
      if(rich&&rich.getLinkUrl())sheet.getRange(CFG.NUMBER_DATA_START_ROW+i,6).setRichTextValue(rich);
      else if(migrated[i][5])sheet.getRange(CFG.NUMBER_DATA_START_ROW+i,6).setValue(migrated[i][5]);
    }
  }
}
function legacyInvoiceNumber_(record) {
  const oldNo=String(record[COL.LEGACY_LETTER_NUMBER-1]||'').trim();
  const seq=letterSequenceDigits_(oldNo,String(record[COL.REGISTRATION-1]||''));
  const month=String(record[COL.LETTER_MONTH_ROMAN-1]||toRomanMonth_(Number(Utilities.formatDate(new Date(),CFG.TIME_ZONE,'M'))));
  const year=String(record[COL.LETTER_YEAR-1]||Utilities.formatDate(new Date(),CFG.TIME_ZONE,'yyyy'));
  return seq+'/INV-Elementar/'+month+'/'+year;
}
/* USER FORM API */
function getPublicFormConfig() {
  return {journalName:'ELEMENTAR',journalSubtitle:'Jurnal Pendidikan Dasar',copyrightUrl:normalizeDocsTemplateUrl_(getSettingValue_('B5')),maxUploadBytes:CFG.MAX_UPLOAD_BYTES,logoDataUri:getLogoDataUri_()};
}

function normalizeDocsTemplateUrl_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const id = extractDriveId_(s);
  return id ? 'https://docs.google.com/document/d/' + encodeURIComponent(id) + '/edit' : '';
}
function writeSubmissionProgress_(progressId,stage,message,percent,done,error) {
  const id=String(progressId||'').trim();if(!/^[a-zA-Z0-9_-]{12,100}$/.test(id))return;
  try{CacheService.getScriptCache().put('SUBMIT_PROGRESS_'+id,JSON.stringify({stage:String(stage||''),message:String(message||''),percent:Number(percent)||0,done:!!done,error:String(error||'')}),600);}catch(err){console.warn('Progress pengajuan tidak dapat disimpan: '+errorMessage_(err));}
}
function getSubmissionProgress(progressId) {
  const id=String(progressId||'').trim();if(!/^[a-zA-Z0-9_-]{12,100}$/.test(id))throw new Error('ID proses tidak valid.');
  const raw=CacheService.getScriptCache().get('SUBMIT_PROGRESS_'+id);
  if(!raw)return {stage:'waiting',message:'Menunggu proses penyimpanan dimulai...',percent:8,done:false};
  try{return JSON.parse(raw);}catch(err){return {stage:'waiting',message:'Sedang memproses pengajuan...',percent:12,done:false};}
}

function submitApplication(payload) {
  payload=payload||{};
  const progressId=String(payload.progressId||'');
  writeSubmissionProgress_(progressId,'validating','Memvalidasi data pengajuan...',8,false,'');
  if(payload.confirmed!==true)throw new Error('Pengajuan belum dikonfirmasi. Periksa rangkuman dan centang persetujuan sebelum mengirim.');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    const email=String(payload.email||'').trim().toLowerCase();
    const title=String(payload.title||'').trim().toLocaleUpperCase('id-ID');
    const amount=parseAmount_(payload.amount);
    const authors=normalizeAuthors_(payload.authors);
    if(!isValidEmail_(email))throw new Error('Alamat email tidak valid. Periksa kembali email yang dimasukkan.');
    if(title.length<8)throw new Error('Judul artikel minimal 8 karakter.');
    if(!amount||amount<=0)throw new Error('Nominal pembayaran harus lebih dari Rp0.');
    if(!authors.length)throw new Error('Tambahkan minimal satu nama penulis.');
    if(authors.some(a=>!a.institution))throw new Error('Asal institusi wajib diisi untuk setiap penulis.');
    if(authors.filter(a=>a.corresponding).length!==1)throw new Error('Pilih tepat satu Corresponding Author sebelum mengirim pengajuan.');
    const payment=validateUploadedFile_(payload.paymentFile,'Bukti pembayaran');
    const copyright=validateUploadedFile_(payload.copyrightFile,'Surat pernyataan hak cipta');
    writeSubmissionProgress_(progressId,'uploading','Data valid. Mengunggah bukti pembayaran dan surat pernyataan...',28,false,'');
    const ss=getSpreadsheet_(),form=ss.getSheetByName(CFG.FORM_SHEET),authorSheet=ss.getSheetByName(CFG.AUTHORS_SHEET);
    if(!form||!authorSheet)throw new Error('Sheet database belum siap. Jalankan setupLoASystem() terlebih dahulu.');
    const registration=nextRegistrationNumber_(form),now=new Date();
    const paymentFolder=getFolderFromSetting_('B9'),copyrightFolder=getFolderFromSetting_('B10');
    let paymentFile=null,copyrightFile=null;
    try{
      paymentFile=saveUploadedFile_(paymentFolder,payment,registration+'_Bukti_Pembayaran','Bukti Pembayaran','B9');
      copyrightFile=saveUploadedFile_(copyrightFolder,copyright,registration+'_Surat_Pernyataan_Hak_Cipta','Surat Pernyataan Hak Cipta','B10');
      writeSubmissionProgress_(progressId,'saving','Dokumen berhasil diunggah. Menyimpan data pengajuan dan daftar penulis...',76,false,'');
    }catch(uploadError){if(paymentFile){try{paymentFile.setTrashed(true);}catch(cleanupError){}}throw uploadError;}
    const row=Math.max(CFG.DATA_START_ROW,form.getLastRow()+1),values=new Array(CFG.FORM_LAST_COL).fill('');
    values[COL.TIMESTAMP-1]=now;values[COL.EMAIL-1]=email;values[COL.TITLE-1]=title;values[COL.AMOUNT-1]=amount;values[COL.REGISTRATION-1]=registration;
    form.getRange(row,1,1,CFG.FORM_LAST_COL).setValues([values]);
    form.getRange(row,COL.TIMESTAMP).setNumberFormat('dd mmm yyyy hh:mm');form.getRange(row,COL.AMOUNT).setNumberFormat('"Rp" #,##0');
    form.getRange(row,COL.PAYMENT).setRichTextValue(makeLinkRichText_('Lihat Bukti Pembayaran',paymentFile.getUrl()));
    form.getRange(row,COL.COPYRIGHT).setRichTextValue(makeLinkRichText_('Lihat Surat Pernyataan Hak Cipta',copyrightFile.getUrl()));
    appendAuthors_(authorSheet,authors,registration);
    const corr=authors.find(a=>a.corresponding)||authors[0];
    writeSubmissionProgress_(progressId,'complete','Pengajuan berhasil disimpan ke sistem ELEMENTAR.',100,true,'');
    return {success:true,registration:registration,email:email,title:title,correspondingAuthor:corr.name,correspondingInstitution:corr.institution,timestamp:Utilities.formatDate(now,CFG.TIME_ZONE,'dd MMMM yyyy, HH:mm'),message:'Pengajuan berhasil direkam. Simpan nomor registrasi untuk pengecekan berikutnya.'};
  }catch(err){writeSubmissionProgress_(progressId,'failed','Pengajuan gagal dikirim: '+errorMessage_(err),100,true,errorMessage_(err));throw new Error(errorMessage_(err));}
  finally{lock.releaseLock();}
}

function validateUploadedFile_(file,label) {
  if(!file||!file.base64||!file.name||!file.mimeType) throw new Error(label+' wajib diunggah.');
  const base64=String(file.base64).replace(/^data:[^,]+,/,'');
  const bytes=Utilities.base64Decode(base64);
  if(!bytes.length) throw new Error(label+' kosong atau tidak dapat dibaca.');
  if(bytes.length>CFG.MAX_UPLOAD_BYTES) throw new Error(label+' melebihi batas 1 MB. Ukuran file: '+(bytes.length/1024).toFixed(0)+' KB.');
  let mime=String(file.mimeType).toLowerCase();
  const ext=String(file.name).toLowerCase().split('.').pop();
  if(mime==='application/octet-stream'||!mime){
    const byExt={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
    mime=byExt[ext]||mime;
  }
  const allowed=['application/pdf','image/jpeg','image/png','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if(allowed.indexOf(mime)===-1) throw new Error(label+' harus berupa PDF, JPG, PNG, DOC, atau DOCX.');
  return {name:sanitizeFileName_(file.name),mimeType:mime,bytes:bytes};
}
function saveUploadedFile_(folder,file,prefix,label,settingCell) {
  const fileName = prefix + '_' + file.name;
  try {
    const folderName = folder.getName();
    const blob = Utilities.newBlob(file.bytes,file.mimeType,fileName);
    const created = folder.createFile(blob);
    if (!created || !created.getId()) throw new Error('Google Drive tidak mengembalikan file hasil upload.');
    return created;
  } catch (err) {
    throw new Error('Gagal menyimpan ' + label + ' ke ' + settingCell + ' (' + safeFolderName_(folder) + '). Periksa bahwa sel tersebut menunjuk ke FOLDER asli dan akun Apps Script memiliki izin Editor. Jenis file: ' + file.mimeType + '. Detail: ' + errorMessage_(err));
  }
}
function safeFolderName_(folder) {
  try { return folder.getName(); } catch (err) { return 'folder tidak terbaca'; }
}
function appendAuthors_(sheet,authors,registration) {
  const row=Math.max(CFG.DATA_START_ROW,sheet.getLastRow()+1),currentNo=Math.max(0,sheet.getLastRow()-CFG.HEADER_ROW);
  const rows=authors.map((author,i)=>[currentNo+i+1,author.name,author.institution,author.corresponding?'Ya':'Tidak',registration]);
  sheet.getRange(row,1,rows.length,5).setValues(rows);
}

/* ADMIN AUTHENTICATION */
function setAdminPassword() {
  const ui=SpreadsheetApp.getUi();
  const response=ui.prompt('Atur Password Admin ELEMENTAR','Masukkan password minimal 12 karakter. Password disimpan sebagai hash, bukan teks asli.',ui.ButtonSet.OK_CANCEL);
  if(response.getSelectedButton()!==ui.Button.OK) return;
  const password=String(response.getResponseText()||'');
  if(password.length<12){ui.alert('Password minimal 12 karakter.');return;}
  const salt=Utilities.getUuid()+Utilities.getUuid();
  const props=PropertiesService.getScriptProperties();
  props.setProperty('ADMIN_PASSWORD_SALT',salt);
  props.setProperty('ADMIN_PASSWORD_HASH',hashPassword_(password,salt));
  const cache=CacheService.getScriptCache(); cache.remove('ADMIN_LOGIN_FAILS'); cache.remove('ADMIN_LOGIN_LOCK');
  ui.alert('Password admin berhasil disimpan. Dashboard admin siap digunakan.');
}
function adminLogin(password) {
  const props=PropertiesService.getScriptProperties();
  const salt=props.getProperty('ADMIN_PASSWORD_SALT');
  const savedHash=props.getProperty('ADMIN_PASSWORD_HASH');
  if(!salt||!savedHash) throw new Error('Password admin belum diatur. Atur melalui menu Sistem ELEMENTAR pada Spreadsheet.');
  const cache=CacheService.getScriptCache();
  if(cache.get('ADMIN_LOGIN_LOCK')) throw new Error('Login dikunci sementara karena terlalu banyak percobaan. Coba kembali setelah 15 menit.');
  if(hashPassword_(String(password||''),salt)!==savedHash){
    const attempts=Number(cache.get('ADMIN_LOGIN_FAILS')||0)+1;
    if(attempts>=CFG.MAX_LOGIN_ATTEMPTS){cache.put('ADMIN_LOGIN_LOCK','1',CFG.LOGIN_LOCK_SECONDS);cache.remove('ADMIN_LOGIN_FAILS');}
    else cache.put('ADMIN_LOGIN_FAILS',String(attempts),CFG.LOGIN_LOCK_SECONDS);
    throw new Error('Password admin tidak sesuai.');
  }
  cache.remove('ADMIN_LOGIN_FAILS');
  const token=Utilities.getUuid()+Utilities.getUuid();
  cache.put('ADMIN_SESSION_'+token,'VALID',CFG.SESSION_SECONDS);
  return {success:true,token:token,expiresIn:CFG.SESSION_SECONDS};
}
function adminLogout(token) {
  if(token) CacheService.getScriptCache().remove('ADMIN_SESSION_'+String(token));
  return {success:true};
}
function requireAdmin_(token) {
  const value=String(token||'');
  if(value.length<30||CacheService.getScriptCache().get('ADMIN_SESSION_'+value)!=='VALID') throw new Error('Sesi admin berakhir. Silakan login kembali.');
}
function hashPassword_(password,salt) {
  const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(salt)+'|'+String(password),Utilities.Charset.UTF_8);
  return digest.map(b=>{const n=b<0?b+256:b;return ('0'+n.toString(16)).slice(-2);}).join('');
}

/* ADMIN DASHBOARD API */
function writeAdminProgress_(progressId,stage,message,percent,done,error) {
  const id=String(progressId||'').trim();if(!/^[a-zA-Z0-9_-]{8,100}$/.test(id))return;
  try{CacheService.getScriptCache().put('ADMIN_PROGRESS_'+id,JSON.stringify({stage:Number(stage)||0,message:String(message||''),percent:Number(percent)||0,done:!!done,success:!error,error:String(error||'')}),600);}catch(err){console.warn('Progress admin tidak dapat disimpan: '+errorMessage_(err));}
}
function getAdminProcessProgress(token,progressId) {
  requireAdmin_(token);const id=String(progressId||'').trim();if(!/^[a-zA-Z0-9_-]{8,100}$/.test(id))throw new Error('ID proses admin tidak valid.');
  const raw=CacheService.getScriptCache().get('ADMIN_PROGRESS_'+id);
  if(!raw)return {stage:0,message:'Menyiapkan proses administrasi...',percent:3,done:false,success:true};
  try{return JSON.parse(raw);}catch(err){return {stage:0,message:'Proses administrasi sedang berjalan...',percent:5,done:false,success:true};}
}

function adminGetDashboard(token,searchText) {
  requireAdmin_(token);
  const ss=getSpreadsheet_(),form=ss.getSheetByName(CFG.FORM_SHEET),authorSheet=ss.getSheetByName(CFG.AUTHORS_SHEET);
  if(!form||form.getLastRow()<CFG.DATA_START_ROW)return {stats:{total:0,waiting:0,accepted:0,loaIssued:0,invoiceIssued:0,receiptIssued:0},records:[],totalFiltered:0};
  const last=form.getLastRow(),rowCount=last-CFG.DATA_START_ROW+1;
  const raw=form.getRange(CFG.DATA_START_ROW,1,rowCount,CFG.FORM_LAST_COL).getValues();
  const display=form.getRange(CFG.DATA_START_ROW,1,rowCount,CFG.FORM_LAST_COL).getDisplayValues();
  const paymentRich=form.getRange(CFG.DATA_START_ROW,COL.PAYMENT,rowCount,2).getRichTextValues();
  const loaRich=form.getRange(CFG.DATA_START_ROW,COL.LOA_STATUS_URL,rowCount,1).getRichTextValues();
  const invoiceRich=form.getRange(CFG.DATA_START_ROW,COL.INVOICE_STATUS_URL,rowCount,1).getRichTextValues();
  const receiptRich=form.getRange(CFG.DATA_START_ROW,COL.RECEIPT_STATUS_URL,rowCount,1).getRichTextValues();
  const authorMap=buildAuthorMap_(authorSheet),all=[];
  raw.forEach((r,i)=>{
    const reg=String(r[COL.REGISTRATION-1]||'').trim();if(!reg)return;
    const authors=authorMap[reg]||{names:[],correspondingAuthor:'',correspondingInstitution:''};
    all.push({
      rowNumber:CFG.DATA_START_ROW+i,timestamp:display[i][COL.TIMESTAMP-1],email:String(r[COL.EMAIL-1]||''),title:String(r[COL.TITLE-1]||''),amount:display[i][COL.AMOUNT-1],
      paymentUrl:getRichTextLink_(paymentRich[i][0])||String(r[COL.PAYMENT-1]||''),copyrightUrl:getRichTextLink_(paymentRich[i][1])||String(r[COL.COPYRIGHT-1]||''),
      registration:reg,authors:authors.names,correspondingAuthor:authors.correspondingAuthor,correspondingInstitution:authors.correspondingInstitution,
      volume:String(r[COL.VOLUME-1]||''),issue:String(r[COL.ISSUE-1]||''),publicationMonth:String(r[COL.PUBLICATION_MONTH-1]||''),publicationYear:String(r[COL.PUBLICATION_YEAR-1]||''),
      loaNumber:String(r[COL.LOA_NUMBER-1]||''),verification:String(r[COL.VERIFICATION-1]||''),loaStatus:String(r[COL.LOA_STATUS-1]||''),
      loaStatusUrl:getRichTextLink_(loaRich[i][0])||String(r[COL.LOA_STATUS_URL-1]||''),loaPdfUrl:String(r[COL.LOA_PDF_URL-1]||''),loaEmail:String(r[COL.LOA_EMAIL_STATUS-1]||''),
      invoiceNumber:String(r[COL.INVOICE_NUMBER-1]||''),invoiceAction:String(r[COL.INVOICE_ACTION-1]||''),invoiceStatus:String(r[COL.INVOICE_STATUS-1]||''),
      invoiceStatusUrl:getRichTextLink_(invoiceRich[i][0])||String(r[COL.INVOICE_STATUS_URL-1]||''),invoicePdfUrl:String(r[COL.INVOICE_PDF_URL-1]||''),invoiceEmail:String(r[COL.INVOICE_EMAIL_STATUS-1]||''),
      receiptNumber:String(r[COL.RECEIPT_NUMBER-1]||''),receiptAction:String(r[COL.RECEIPT_ACTION-1]||''),receiptStatus:String(r[COL.RECEIPT_STATUS-1]||''),
      receiptStatusUrl:getRichTextLink_(receiptRich[i][0])||String(r[COL.RECEIPT_STATUS_URL-1]||''),receiptPdfUrl:String(r[COL.RECEIPT_PDF_URL-1]||''),receiptEmail:String(r[COL.RECEIPT_EMAIL_STATUS-1]||'')
    });
  });
  const stats={total:all.length,waiting:all.filter(x=>!x.verification).length,accepted:all.filter(x=>x.verification==='Diterima').length,loaIssued:all.filter(x=>x.loaStatus==='LoA Terbit').length,invoiceIssued:all.filter(x=>x.invoiceStatus==='Invoice Terbit').length,receiptIssued:all.filter(x=>x.receiptStatus==='Kuitansi Terbit').length};
  const q=String(searchText||'').trim().toLowerCase();let filtered=all.slice().reverse();
  if(q)filtered=filtered.filter(x=>[x.registration,x.email,x.title,x.authors.join(' '),x.correspondingAuthor,x.correspondingInstitution,x.verification,x.loaStatus,x.invoiceStatus,x.receiptStatus].join(' ').toLowerCase().indexOf(q)!==-1);
  return {stats:stats,records:filtered.slice(0,300),totalFiltered:filtered.length};
}

function adminIssueLoA(token,registration,updates,progressId) {
  requireAdmin_(token);updates=updates||{};writeAdminProgress_(progressId,0,'Memvalidasi data publikasi dan status pengajuan...',8,false,'');const reg=String(registration||'').trim();if(!reg)throw new Error('Nomor registrasi tidak valid.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw new Error('Sistem sedang memproses pengajuan lain. Tunggu sebentar lalu perbarui dashboard.');
  try{
    const form=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET),row=findRowByRegistration_(form,reg);if(!row)throw new Error('Data pengajuan tidak ditemukan.');
    if(String(form.getRange(row,COL.LOA_STATUS).getValue()||'')==='LoA Terbit')throw new Error('LoA sudah diterbitkan. Penerbitan ulang dinonaktifkan.');
    const volume=String(updates.volume||'').trim(),issue=String(updates.issue||'').trim(),month=String(updates.publicationMonth||'').trim(),year=String(updates.publicationYear||'').trim();
    if(!volume||!issue||!month||!year)throw new Error('Volume, Issue, Bulan Terbit, dan Tahun Terbit wajib diisi sebelum LoA diterbitkan.');
    if(PUBLICATION_MONTHS_ID.indexOf(month)===-1)throw new Error('Bulan Terbit harus dipilih menggunakan nama bulan Bahasa Indonesia.');
    form.getRange(row,COL.VOLUME,1,4).setValues([[volume,issue,month,year]]);
    form.getRange(row,COL.VERIFICATION).setValue('Diterima');applyStatusHighlight_(form,row,COL.VERIFICATION,'Diterima');
    writeAdminProgress_(progressId,1,'Status Diterima tersimpan. Pemroses sheet sedang membuat LoA dan mengirim email...',42,false,'');
    processSheetStatusAction_(form,row,COL.VERIFICATION,progressId);
    writeAdminProgress_(progressId,1,'Pemroses sheet menyelesaikan penerbitan LoA dan pengiriman email.',100,true,'');
    return {success:true,message:'Verifikasi berhasil dan LoA telah diterbitkan.'};
  }catch(err){writeAdminProgress_(progressId,1,'Penerbitan LoA gagal: '+errorMessage_(err),100,true,errorMessage_(err));throw new Error(errorMessage_(err));}
  finally{lock.releaseLock();}
}

function adminSendInvoice(token,registration,progressId) {
  requireAdmin_(token);writeAdminProgress_(progressId,0,'Memeriksa data dan menyiapkan Invoice...',8,false,'');const reg=String(registration||'').trim();if(!reg)throw new Error('Nomor registrasi tidak valid.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw new Error('Sistem sedang memproses pengajuan lain. Tunggu sebentar lalu perbarui dashboard.');
  try{
    const form=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET),row=findRowByRegistration_(form,reg);if(!row)throw new Error('Data pengajuan tidak ditemukan.');
    if(String(form.getRange(row,COL.INVOICE_STATUS).getValue()||'')==='Invoice Terbit')throw new Error('Invoice sudah diterbitkan. Jika email perlu dikirim ulang, kosongkan Status Email Invoice pada kolom AB.');
    form.getRange(row,COL.INVOICE_ACTION).setValue('Kirim');applyStatusHighlight_(form,row,COL.INVOICE_ACTION,'Kirim');
    writeAdminProgress_(progressId,1,'Status Kirim tersimpan. Pemroses sheet sedang membuat Invoice dan mengirim email...',42,false,'');
    processSheetStatusAction_(form,row,COL.INVOICE_ACTION,progressId);
    writeAdminProgress_(progressId,1,'Pemroses sheet menyelesaikan penerbitan Invoice dan pengiriman email.',100,true,'');
    return {success:true,message:'Invoice berhasil diterbitkan dan diproses.'};
  }catch(err){writeAdminProgress_(progressId,1,'Pengiriman Invoice gagal: '+errorMessage_(err),100,true,errorMessage_(err));throw new Error(errorMessage_(err));}
  finally{lock.releaseLock();}
}

function adminSendReceipt(token,registration,progressId) {
  requireAdmin_(token);writeAdminProgress_(progressId,0,'Memeriksa data dan menyiapkan Kuitansi...',8,false,'');const reg=String(registration||'').trim();if(!reg)throw new Error('Nomor registrasi tidak valid.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw new Error('Sistem sedang memproses pengajuan lain. Tunggu sebentar lalu perbarui dashboard.');
  try{
    const form=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET),row=findRowByRegistration_(form,reg);if(!row)throw new Error('Data pengajuan tidak ditemukan.');
    if(String(form.getRange(row,COL.RECEIPT_STATUS).getValue()||'')==='Kuitansi Terbit')throw new Error('Kuitansi sudah diterbitkan. Jika email perlu dikirim ulang, kosongkan Status Email Kuitansi pada kolom AH.');
    form.getRange(row,COL.RECEIPT_ACTION).setValue('Kirim');applyStatusHighlight_(form,row,COL.RECEIPT_ACTION,'Kirim');
    writeAdminProgress_(progressId,1,'Status Kirim tersimpan. Pemroses sheet sedang membuat Kuitansi dan mengirim email...',42,false,'');
    processSheetStatusAction_(form,row,COL.RECEIPT_ACTION,progressId);
    writeAdminProgress_(progressId,1,'Pemroses sheet menyelesaikan penerbitan Kuitansi dan pengiriman email.',100,true,'');
    return {success:true,message:'Kuitansi berhasil diterbitkan dan diproses.'};
  }catch(err){writeAdminProgress_(progressId,1,'Penerbitan Kuitansi gagal: '+errorMessage_(err),100,true,errorMessage_(err));throw new Error(errorMessage_(err));}
  finally{lock.releaseLock();}
}


function adminExecuteAll(token,registration,updates,progressId) {
  requireAdmin_(token);writeAdminProgress_(progressId,0,'Memeriksa data pengajuan dan kelengkapan publikasi...',5,false,'');
  const reg=String(registration||'').trim();if(!reg)throw new Error('Nomor registrasi tidak valid.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw new Error('Sistem sedang memproses pengajuan lain. Tunggu sebentar lalu perbarui dashboard.');
  try{
    const form=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET),row=findRowByRegistration_(form,reg);
    if(!row)throw new Error('Data pengajuan tidak ditemukan.');
    updates=updates||{};
    const currentLoA=String(form.getRange(row,COL.LOA_STATUS).getValue()||'').trim();
    if(currentLoA!=='LoA Terbit'){
      const volume=String(updates.volume||'').trim(),issue=String(updates.issue||'').trim(),month=String(updates.publicationMonth||'').trim(),year=String(updates.publicationYear||'').trim();
      if(!volume||!issue||!month||!year)throw new Error('Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit LoA sebelum menjalankan semua proses.');
      if(PUBLICATION_MONTHS_ID.indexOf(month)===-1)throw new Error('Bulan Terbit harus dipilih menggunakan nama bulan Bahasa Indonesia.');
      form.getRange(row,COL.VOLUME,1,4).setValues([[volume,issue,month,year]]);
    }

    // Tanggal surat disiapkan untuk kebutuhan Invoice/Kuitansi. Status verifikasi
    // baru diubah pada tahap ketiga, setelah Invoice dan Kuitansi selesai diproses.
    setLetterDateIfEmpty_(form,row);

    const isComplete=(status,email,pdf,done,number)=>status===done&&email.startsWith('Terkirim -')&&isDriveFileUrl_(pdf)&&!!String(number||'').trim();
    const invoiceComplete=isComplete(
      String(form.getRange(row,COL.INVOICE_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.INVOICE_EMAIL_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.INVOICE_PDF_URL).getValue()||'').trim(),'Invoice Terbit',
      form.getRange(row,COL.INVOICE_NUMBER).getDisplayValue());
    const receiptComplete=isComplete(
      String(form.getRange(row,COL.RECEIPT_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.RECEIPT_EMAIL_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.RECEIPT_PDF_URL).getValue()||'').trim(),'Kuitansi Terbit',
      form.getRange(row,COL.RECEIPT_NUMBER).getDisplayValue());
    const loaComplete=isComplete(
      String(form.getRange(row,COL.LOA_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.LOA_EMAIL_STATUS).getValue()||'').trim(),
      String(form.getRange(row,COL.LOA_PDF_URL).getValue()||'').trim(),'LoA Terbit',
      form.getRange(row,COL.LOA_NUMBER).getDisplayValue());

    // Alokasikan nomor mengikuti urutan bulk: Invoice, Kuitansi, lalu LoA.
    // Nomor LoA disiapkan sebelum PDF Kuitansi dibuat agar placeholder {{Nomor Surat LoA}} terisi.
    if(!invoiceComplete){form.getRange(row,COL.INVOICE_ACTION).setValue('Kirim');applyStatusHighlight_(form,row,COL.INVOICE_ACTION,'Kirim');ensureDocumentNumber_(form,row,'invoice');}
    if(!receiptComplete){form.getRange(row,COL.RECEIPT_ACTION).setValue('Kirim');applyStatusHighlight_(form,row,COL.RECEIPT_ACTION,'Kirim');ensureDocumentNumber_(form,row,'receipt');}
    if(!loaComplete)ensureDocumentNumber_(form,row,'loa');

    const results=[],errors=[];
    // 1. Invoice.
    writeAdminProgress_(progressId,1,'Tahap 1 dari 3: menerbitkan dan mengirim Invoice...',22,false,'');
    try{
      if(!invoiceComplete){processSheetStatusAction_(form,row,COL.INVOICE_ACTION,progressId);results.push('Invoice: diproses melalui sheet');}
      else results.push('Invoice: sudah lengkap, dilewati');
    }catch(err){errors.push('Invoice: '+errorMessage_(err));}

    // 2. Kuitansi. Nomor LoA sudah dicadangkan sehingga placeholder LoA tetap terisi.
    writeAdminProgress_(progressId,2,'Tahap 2 dari 3: menerbitkan dan mengirim Kuitansi...',52,false,'');
    try{
      if(!receiptComplete){processSheetStatusAction_(form,row,COL.RECEIPT_ACTION,progressId);results.push('Kuitansi: diproses melalui sheet');}
      else results.push('Kuitansi: sudah lengkap, dilewati');
    }catch(err){errors.push('Kuitansi: '+errorMessage_(err));}

    // 3. LoA. Status verifikasi baru disahkan setelah Invoice dan Kuitansi diproses.
    writeAdminProgress_(progressId,3,'Tahap 3 dari 3: memverifikasi dan menerbitkan LoA...',82,false,'');
    try{
      if(!loaComplete){
        form.getRange(row,COL.VERIFICATION).setValue('Diterima');
        applyStatusHighlight_(form,row,COL.VERIFICATION,'Diterima');
        processSheetStatusAction_(form,row,COL.VERIFICATION,progressId);results.push('LoA: diproses melalui sheet');
      }else results.push('LoA: sudah lengkap, dilewati');
    }catch(err){errors.push('LoA: '+errorMessage_(err));}

    const statuses={
      verification:String(form.getRange(row,COL.VERIFICATION).getValue()||''),
      loaStatus:String(form.getRange(row,COL.LOA_STATUS).getValue()||''),loaEmail:String(form.getRange(row,COL.LOA_EMAIL_STATUS).getValue()||''),
      invoiceStatus:String(form.getRange(row,COL.INVOICE_STATUS).getValue()||''),invoiceEmail:String(form.getRange(row,COL.INVOICE_EMAIL_STATUS).getValue()||''),
      receiptStatus:String(form.getRange(row,COL.RECEIPT_STATUS).getValue()||''),receiptEmail:String(form.getRange(row,COL.RECEIPT_EMAIL_STATUS).getValue()||'')
    };
    const message=results.concat(errors).join(' | ');
    writeAdminProgress_(progressId,3,errors.length?'Proses selesai dengan sebagian kendala. Periksa hasil tiap dokumen.':'Semua proses selesai: Invoice, Kuitansi, dan LoA.',100,true,errors.join(' | '));
    return {success:errors.length===0,message:message||'Tidak ada proses baru yang perlu dijalankan.',statuses:statuses,errors:errors};
  }catch(err){writeAdminProgress_(progressId,0,'Eksekusi semua gagal: '+errorMessage_(err),100,true,errorMessage_(err));throw new Error(errorMessage_(err));}
  finally{lock.releaseLock();}
}

function executeMissingOutputs() {
  const ss=getSpreadsheet_(),sheet=ss.getSheetByName(CFG.FORM_SHEET);
  if(!sheet||sheet.getLastRow()<CFG.DATA_START_ROW){ss.toast('Belum ada data pengajuan untuk diproses.','Sistem ELEMENTAR',7);return;}
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000)){ss.toast('Sistem sedang menjalankan proses lain. Tunggu sebentar, lalu pilih menu ini kembali.','Sistem ELEMENTAR',8);return;}
  const started=Date.now(),maxRunMs=210000;let loaDone=0,invoiceDone=0,receiptDone=0,failed=0,remaining=0;const errors=[];
  try{
    const last=sheet.getLastRow();
    for(let row=CFG.DATA_START_ROW;row<=last;row++){
      const reg=String(sheet.getRange(row,COL.REGISTRATION).getDisplayValue()||'').trim();if(!reg)continue;
      if(Date.now()-started>maxRunMs){remaining++;continue;}
      const tasks=[
        {kind:'Invoice',type:'invoice',actionCol:COL.INVOICE_ACTION,active:String(sheet.getRange(row,COL.INVOICE_ACTION).getValue()||'').trim()==='Kirim',statusCol:COL.INVOICE_STATUS,linkCol:COL.INVOICE_STATUS_URL,pdfCol:COL.INVOICE_PDF_URL,emailCol:COL.INVOICE_EMAIL_STATUS,numberCol:COL.INVOICE_NUMBER,done:'Invoice Terbit'},
        {kind:'Kuitansi',type:'receipt',actionCol:COL.RECEIPT_ACTION,active:String(sheet.getRange(row,COL.RECEIPT_ACTION).getValue()||'').trim()==='Kirim',statusCol:COL.RECEIPT_STATUS,linkCol:COL.RECEIPT_STATUS_URL,pdfCol:COL.RECEIPT_PDF_URL,emailCol:COL.RECEIPT_EMAIL_STATUS,numberCol:COL.RECEIPT_NUMBER,done:'Kuitansi Terbit'},
        {kind:'LoA',type:'loa',actionCol:COL.VERIFICATION,active:String(sheet.getRange(row,COL.VERIFICATION).getValue()||'').trim()==='Diterima',statusCol:COL.LOA_STATUS,linkCol:COL.LOA_STATUS_URL,pdfCol:COL.LOA_PDF_URL,emailCol:COL.LOA_EMAIL_STATUS,numberCol:COL.LOA_NUMBER,done:'LoA Terbit'}
      ];
      // Nomor dialokasikan sesuai urutan penerbitan Invoice, Kuitansi, lalu LoA.
      // Nomor LoA tetap disiapkan sebelum Kuitansi dibuat agar placeholder pada kuitansi tersedia.
      tasks.forEach(task=>{
        if(!task.active)return;
        const status=String(sheet.getRange(row,task.statusCol).getValue()||'').trim();
        const email=String(sheet.getRange(row,task.emailCol).getValue()||'').trim();
        const pdf=String(sheet.getRange(row,task.pdfCol).getValue()||'').trim();
        const number=String(sheet.getRange(row,task.numberCol).getDisplayValue()||'').trim();
        if(!(status===task.done&&email.startsWith('Terkirim -')&&isDriveFileUrl_(pdf)&&number))ensureDocumentNumber_(sheet,row,task.type);
      });
      tasks.forEach(task=>{
        if(!task.active)return;
        const status=String(sheet.getRange(row,task.statusCol).getValue()||'').trim(),linkUrl=getCellLink_(sheet,row,task.linkCol)||String(sheet.getRange(row,task.linkCol).getValue()||'').trim(),pdf=String(sheet.getRange(row,task.pdfCol).getValue()||'').trim(),email=String(sheet.getRange(row,task.emailCol).getValue()||'').trim();
        if(status===task.done&&linkUrl&&pdf&&email.startsWith('Terkirim -'))return;
        if(Date.now()-started>maxRunMs){remaining++;return;}
        try{processSheetStatusAction_(sheet,row,task.actionCol);if(task.kind==='LoA')loaDone++;else if(task.kind==='Invoice')invoiceDone++;else receiptDone++;}
        catch(err){failed++;errors.push(reg+' ('+task.kind+'): '+errorMessage_(err));console.error('Eksekusi '+task.kind+' '+reg+': '+errorMessage_(err));}
      });
    }
  }finally{lock.releaseLock();}
  let summary='Selesai. LoA: '+loaDone+', Invoice: '+invoiceDone+', Kuitansi: '+receiptDone+', gagal: '+failed+'.';
  if(remaining)summary+=' Sebagian baris belum diproses karena batas waktu aman; jalankan menu ini kembali.';
  if(errors.length)summary+=' Contoh kendala: '+errors.slice(0,2).join(' | ');
  if(!loaDone&&!invoiceDone&&!receiptDone&&!failed&&!remaining)summary='Tidak ada keluaran LoA, Invoice, atau Kuitansi yang perlu diproses.';
  ss.toast(summary,'Eksekusi Kolom Kosong',10);
}

function buildAuthorMap_(sheet) {
  const map={};if(!sheet||sheet.getLastRow()<CFG.DATA_START_ROW)return map;
  const rows=sheet.getRange(CFG.DATA_START_ROW,1,sheet.getLastRow()-CFG.DATA_START_ROW+1,5).getDisplayValues();
  rows.forEach(r=>{
    const name=String(r[1]||'').trim(),institution=String(r[2]||'').trim(),corr=String(r[3]||'').trim().toLowerCase(),reg=String(r[4]||'').trim();
    if(!name||!reg)return;if(!map[reg])map[reg]={names:[],details:[],correspondingAuthor:'',correspondingInstitution:''};
    map[reg].names.push(name);map[reg].details.push({name:name,institution:institution,corresponding:corr==='ya'||corr==='yes'||corr==='true'||corr==='1'});
    if(!map[reg].correspondingAuthor&&(corr==='ya'||corr==='yes'||corr==='true'||corr==='1')){map[reg].correspondingAuthor=name;map[reg].correspondingInstitution=institution;}
  });
  Object.keys(map).forEach(reg=>{if(!map[reg].correspondingAuthor&&map[reg].details.length){map[reg].correspondingAuthor=map[reg].details[0].name;map[reg].correspondingInstitution=map[reg].details[0].institution;}});
  return map;
}

/* SHEET EDIT TRIGGER */
function handleFormSheetEdit(e) {
  if(!e||!e.range)return;
  const sheet=e.range.getSheet(),sheetName=sheet.getName();
  if(sheetName===CFG.SETTINGS_SHEET&&e.range.getRow()===11&&e.range.getColumn()===2&&e.range.getNumRows()===1&&e.range.getNumColumns()===1){handleManualWebUrlEdit_(e);return;}
  if(sheetName!==CFG.FORM_SHEET||e.range.getRow()<CFG.DATA_START_ROW||e.range.getNumColumns()!==1)return;
  const col=e.range.getColumn(),firstRow=e.range.getRow(),rowCount=e.range.getNumRows();
  const watched=[COL.VERIFICATION,COL.INVOICE_ACTION,COL.RECEIPT_ACTION,COL.LOA_EMAIL_STATUS,COL.INVOICE_EMAIL_STATUS,COL.RECEIPT_EMAIL_STATUS];
  if(watched.indexOf(col)===-1)return;
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000)){try{e.source.toast('Sistem sedang memproses pengajuan lain. Perubahan akan perlu dicoba kembali setelah proses selesai.','Sistem ELEMENTAR',6);}catch(err){}return;}
  try{
    for(let offset=0;offset<rowCount;offset++){
      const row=firstRow+offset;
      if(col===COL.VERIFICATION){
        const value=String(sheet.getRange(row,COL.VERIFICATION).getValue()||'').trim();
        if(!value){const reg=String(sheet.getRange(row,COL.REGISTRATION).getValue()||'').trim();resetAdministrativeDataForRow_(sheet,row,reg);e.source.toast('Status Verifikasi dihapus. Kolom H sampai AH dikosongkan; file dan riwayat nomor surat tetap tersimpan di Drive/Database Nomor Surat. QR lama dinonaktifkan.','Sistem ELEMENTAR',9);continue;}
        if(value!=='Diterima'){sheet.getRange(row,COL.VERIFICATION).clearContent();applyStatusHighlight_(sheet,row,COL.VERIFICATION,'');e.source.toast('Status verifikasi hanya boleh Diterima atau kosong.','Sistem ELEMENTAR',6);continue;}
        if(String(sheet.getRange(row,COL.LOA_STATUS).getValue()||'')==='LoA Terbit'){applyStatusHighlight_(sheet,row,COL.VERIFICATION,'Diterima');e.source.toast('LoA untuk pengajuan ini sudah terbit. Tidak ada penerbitan ulang.','Sistem ELEMENTAR',6);continue;}
        const missing=[[COL.VOLUME,'Volume'],[COL.ISSUE,'Issue'],[COL.PUBLICATION_MONTH,'Bulan Terbit'],[COL.PUBLICATION_YEAR,'Tahun Terbit']].filter(x=>!String(sheet.getRange(row,x[0]).getValue()||'').trim()).map(x=>x[1]);
        if(missing.length){sheet.getRange(row,COL.VERIFICATION).clearContent();applyStatusHighlight_(sheet,row,COL.VERIFICATION,'');sheet.getRange(row,COL.VERIFICATION).setNote('Lengkapi: '+missing.join(', '));e.source.toast('LoA belum dapat diterbitkan. Lengkapi '+missing.join(', ')+'.','Sistem ELEMENTAR',8);continue;}
        applyStatusHighlight_(sheet,row,COL.VERIFICATION,'Diterima');processSheetStatusAction_(sheet,row,COL.VERIFICATION);e.source.toast('Verifikasi dan penerbitan LoA selesai untuk '+sheet.getRange(row,COL.REGISTRATION).getDisplayValue()+'.','Sistem ELEMENTAR',7);
      }
      if(col===COL.INVOICE_ACTION){processSheetStatusAction_(sheet,row,COL.INVOICE_ACTION);continue;}
      if(col===COL.RECEIPT_ACTION){processSheetStatusAction_(sheet,row,COL.RECEIPT_ACTION);continue;}
      if(col===COL.LOA_EMAIL_STATUS){
        if(!String(sheet.getRange(row,COL.LOA_EMAIL_STATUS).getValue()||'').trim()){
          if(String(sheet.getRange(row,COL.VERIFICATION).getValue()||'')==='Diterima'&&String(sheet.getRange(row,COL.LOA_STATUS).getValue()||'')==='LoA Terbit'){processLoA_(sheet,row);e.source.toast('Email LoA dikirim ulang; status dicatat pada kolom V.','Sistem ELEMENTAR',7);}
          else e.source.toast('Email LoA belum dapat dikirim ulang karena LoA belum terbit.','Sistem ELEMENTAR',6);
        }
      }
      if(col===COL.INVOICE_EMAIL_STATUS&&!String(sheet.getRange(row,COL.INVOICE_EMAIL_STATUS).getValue()||'').trim()){
        if(String(sheet.getRange(row,COL.INVOICE_ACTION).getValue()||'')==='Kirim'&&String(sheet.getRange(row,COL.INVOICE_STATUS).getValue()||'')==='Invoice Terbit'){processInvoice_(sheet,row);e.source.toast('Email Invoice dikirim ulang; status dicatat pada kolom AB.','Sistem ELEMENTAR',7);}
        else e.source.toast('Email Invoice belum dapat dikirim ulang karena Invoice belum terbit.','Sistem ELEMENTAR',6);
      }
      if(col===COL.RECEIPT_EMAIL_STATUS&&!String(sheet.getRange(row,COL.RECEIPT_EMAIL_STATUS).getValue()||'').trim()){
        if(String(sheet.getRange(row,COL.RECEIPT_ACTION).getValue()||'')==='Kirim'&&String(sheet.getRange(row,COL.RECEIPT_STATUS).getValue()||'')==='Kuitansi Terbit'){processReceipt_(sheet,row);e.source.toast('Email Kuitansi dikirim ulang; status dicatat pada kolom AH.','Sistem ELEMENTAR',7);}
        else e.source.toast('Email Kuitansi belum dapat dikirim ulang karena Kuitansi belum terbit.','Sistem ELEMENTAR',6);
      }
    }
  }catch(err){e.source.toast(errorMessage_(err),'Sistem ELEMENTAR',9);console.error(err);}
  finally{lock.releaseLock();}
}
/**
 * Pemroses pusat berbasis nilai kontrol pada sheet.
 * Dashboard hanya menulis Diterima/Kirim; fungsi ini membaca nilai dari sheet
 * dan menjalankan proses dokumen/email. Penulisan melalui setValue() tidak
 * memicu trigger onEdit Google, sehingga dashboard memanggil dispatcher ini
 * secara eksplisit setelah menulis nilai kontrol. Edit manual di sheet masuk
 * ke dispatcher yang sama melalui handleFormSheetEdit().
 */
function processSheetStatusAction_(sheet,row,col,progressId) {
  const registration=String(sheet.getRange(row,COL.REGISTRATION).getDisplayValue()||'').trim();
  if(!registration)throw new Error('Nomor registrasi pada baris sheet tidak ditemukan.');
  if(col===COL.VERIFICATION){
    const value=String(sheet.getRange(row,COL.VERIFICATION).getDisplayValue()||'').trim();
    if(value!=='Diterima')throw new Error('Pemrosesan LoA hanya berjalan jika Status Verifikasi berisi Diterima.');
    const missing=[[COL.VOLUME,'Volume'],[COL.ISSUE,'Issue'],[COL.PUBLICATION_MONTH,'Bulan Terbit'],[COL.PUBLICATION_YEAR,'Tahun Terbit']]
      .filter(x=>!String(sheet.getRange(row,x[0]).getDisplayValue()||'').trim()).map(x=>x[1]);
    if(missing.length)throw new Error('Lengkapi '+missing.join(', ')+' sebelum pemroses sheet menerbitkan LoA.');
    if(String(sheet.getRange(row,COL.LOA_STATUS).getDisplayValue()||'')==='LoA Terbit')return {success:true,skipped:true,message:'LoA sudah terbit.'};
    writeAdminProgress_(progressId,3,'Pemroses sheet: membaca Diterima, membuat PDF LoA, mencatat nomor, dan mengirim email...',72,false,'');
    processLoA_(sheet,row);
    return {success:true,message:'LoA selesai diproses oleh sheet.'};
  }
  if(col===COL.INVOICE_ACTION){
    const action=String(sheet.getRange(row,COL.INVOICE_ACTION).getDisplayValue()||'').trim();
    if(action!=='Kirim'){handleDocumentActionEdit_(sheet,row,'invoice',getSpreadsheet_());return {success:false,message:'Aksi Invoice harus Kirim atau kosong.'};}
    writeAdminProgress_(progressId,1,'Pemroses sheet: membaca Kirim pada Aksi Invoice, membuat PDF, mencatat nomor, dan mengirim email...',62,false,'');
    handleDocumentActionEdit_(sheet,row,'invoice',getSpreadsheet_());
    return {success:true,message:'Invoice selesai diproses oleh sheet.'};
  }
  if(col===COL.RECEIPT_ACTION){
    const action=String(sheet.getRange(row,COL.RECEIPT_ACTION).getDisplayValue()||'').trim();
    if(action!=='Kirim'){handleDocumentActionEdit_(sheet,row,'receipt',getSpreadsheet_());return {success:false,message:'Aksi Kuitansi harus Kirim atau kosong.'};}
    writeAdminProgress_(progressId,2,'Pemroses sheet: membaca Kirim pada Aksi Kuitansi, membuat PDF, mencatat nomor, dan mengirim email...',76,false,'');
    handleDocumentActionEdit_(sheet,row,'receipt',getSpreadsheet_());
    return {success:true,message:'Kuitansi selesai diproses oleh sheet.'};
  }
  throw new Error('Kolom kontrol sheet tidak dikenali oleh pemroses dokumen.');
}

function handleDocumentActionEdit_(sheet,row,type,ss) {
  const isInvoice=type==='invoice',actionCol=isInvoice?COL.INVOICE_ACTION:COL.RECEIPT_ACTION,statusCol=isInvoice?COL.INVOICE_STATUS:COL.RECEIPT_STATUS;
  const action=String(sheet.getRange(row,actionCol).getValue()||'').trim(),done=isInvoice?'Invoice Terbit':'Kuitansi Terbit',label=isInvoice?'Invoice':'Kuitansi';
  if(!action){
    if(String(sheet.getRange(row,statusCol).getValue()||'')===done){sheet.getRange(row,actionCol).setValue('Kirim');applyStatusHighlight_(sheet,row,actionCol,'Kirim');safeSheetToast_(ss,label+' sudah terbit. Aksi Kirim dipertahankan dan tidak dapat diulang.',7);return;}
    applyStatusHighlight_(sheet,row,actionCol,'');applyStatusHighlight_(sheet,row,statusCol,'');return;
  }
  if(action!=='Kirim'){sheet.getRange(row,actionCol).clearContent();applyStatusHighlight_(sheet,row,actionCol,'');safeSheetToast_(ss,'Aksi '+label+' hanya boleh Kirim atau kosong.',6);return;}
  if(String(sheet.getRange(row,statusCol).getValue()||'')===done){applyStatusHighlight_(sheet,row,actionCol,'Kirim');safeSheetToast_(ss,label+' sudah terbit. Kosongkan status email untuk mengirim ulang email.',7);return;}
  applyStatusHighlight_(sheet,row,actionCol,'Kirim');if(isInvoice)processInvoice_(sheet,row);else processReceipt_(sheet,row);safeSheetToast_(ss,'Proses '+label+' selesai dijalankan.',6);
}

function safeSheetToast_(ss,message,seconds) {
  try { if(ss&&typeof ss.toast==='function')ss.toast(String(message||''),'Sistem ELEMENTAR',Number(seconds)||6); }
  catch(err) { console.warn('Toast sheet tidak tersedia pada konteks ini: '+errorMessage_(err)); }
}

function handleManualWebUrlEdit_(e) {
  const ss=e.source||getSpreadsheet_(),settings=e.range.getSheet(),raw=String(e.range.getDisplayValue()||e.range.getValue()||'').trim(),adminCell=settings.getRange('B12');
  if(!raw){adminCell.clearContent();e.range.setNote('Tempel URL deployment Web App yang berakhiran /exec di sel B11. B12 akan terisi otomatis.');ss.toast('B11 dikosongkan. URL Dashboard Admin pada B12 juga dikosongkan.','Sistem ELEMENTAR',7);return;}
  const base=raw.split(/[?#]/)[0].replace(/\/+$/,'');
  if(!isValidAppsScriptWebAppUrl_(base)){adminCell.clearContent();e.range.setNote('URL tidak valid. Gunakan URL deployment Google Apps Script yang berakhiran /exec.');ss.toast('URL pada B11 tidak valid. Tempel URL deployment Google Apps Script yang berakhiran /exec.','Sistem ELEMENTAR',9);return;}
  saveWebAppUrl_(base);settings.getRange('B11').setNote('URL Web App Form tersimpan. Jika deployment berubah, tempel URL terbaru di sini.');settings.getRange('B12').setNote('URL Dashboard Admin dibuat otomatis dari B11 dengan tambahan ?page=admin.');ss.toast('URL manual berhasil disimpan. B11 = Form dan B12 = Dashboard Admin.','Sistem ELEMENTAR',8);
}

function resetAdministrativeDataForRow_(sheet,row,registration) {
  sheet.getRange(row,COL.VOLUME,1,CFG.FORM_LAST_COL-COL.VOLUME+1).clearContent().clearNote();
  [COL.VERIFICATION,COL.LOA_STATUS,COL.INVOICE_ACTION,COL.INVOICE_STATUS,COL.RECEIPT_ACTION,COL.RECEIPT_STATUS].forEach(col=>applyStatusHighlight_(sheet,row,col,''));
  if(registration)invalidateQrTokensForRegistration_(registration);
}

function invalidateQrTokensForRegistration_(registration) {
  const reg=String(registration||'').trim();if(!reg)return;const props=PropertiesService.getScriptProperties();
  ['LOA','INVOICE','RECEIPT'].forEach(type=>{props.deleteProperty('QR_'+type+'_'+reg);const codeKey='SHORT_STATUS_CODE_'+type+'_'+reg;const code=props.getProperty(codeKey);if(code)props.deleteProperty('SHORT_STATUS_'+code);props.deleteProperty(codeKey);});
}

/* LoA */
function processLoA_(sheet,row) {
  const reg=String(sheet.getRange(row,COL.REGISTRATION).getValue()||'').trim();
  if(!reg||String(sheet.getRange(row,COL.VERIFICATION).getValue()||'').trim()!=='Diterima')return;
  const volume=String(sheet.getRange(row,COL.VOLUME).getValue()||'').trim(),issue=String(sheet.getRange(row,COL.ISSUE).getValue()||'').trim(),year=String(sheet.getRange(row,COL.PUBLICATION_YEAR).getValue()||'').trim(),month=String(sheet.getRange(row,COL.PUBLICATION_MONTH).getValue()||'').trim();
  if(!volume||!issue||!month||!year)throw new Error('Volume, Issue, Bulan Terbit, dan Tahun Terbit wajib diisi.');
  setLetterDateIfEmpty_(sheet,row);
  const loaNumber=ensureDocumentNumber_(sheet,row,'loa');
  const token=getOrCreateQrToken_('loa',reg),statusUrl=buildStatusUrl_('loa',reg,token);
  setStatusLinkCell_(sheet,row,COL.LOA_STATUS_URL,'Lihat LoA',statusUrl);
  let pdfUrl=String(sheet.getRange(row,COL.LOA_PDF_URL).getValue()||'').trim(),pdfFile=null,regenerate=!pdfUrl||!isDriveFileUrl_(pdfUrl);
  if(!regenerate){try{pdfFile=DriveApp.getFileById(extractDriveId_(pdfUrl));if(pdfFile.isTrashed()||pdfFile.getMimeType()!=='application/pdf'||pdfFile.getDescription()!==loaPdfDescription_(getRecordData_(sheet,row)))regenerate=true;else ensurePublicPdfAccess_(pdfFile);}catch(err){regenerate=true;console.warn('PDF LoA lama tidak dapat digunakan: '+errorMessage_(err));}}
  if(regenerate){pdfFile=createLoaPdf_(sheet,row,statusUrl);pdfUrl=pdfFile.getUrl();sheet.getRange(row,COL.LOA_PDF_URL).setValue(pdfUrl);sheet.getRange(row,COL.LOA_EMAIL_STATUS).clearContent();ensurePublicPdfAccess_(pdfFile);}
  else pdfFile=pdfFile||DriveApp.getFileById(extractDriveId_(pdfUrl));
  if(statusUrl&&pdfUrl){sheet.getRange(row,COL.LOA_STATUS).setValue('LoA Terbit');applyStatusHighlight_(sheet,row,COL.LOA_STATUS,'LoA Terbit');}
  appendDocumentNumberRecord_('LoA',loaNumber,pdfFile,getRecordData_(sheet,row));
  const emailStatus=String(sheet.getRange(row,COL.LOA_EMAIL_STATUS).getValue()||'');if(!emailStatus.startsWith('Terkirim -'))sendDocumentEmail_(sheet,row,'loa',pdfUrl,statusUrl);
}

function setLetterDateIfEmpty_(sheet,row) {
  if(String(sheet.getRange(row,COL.LETTER_DATE_LONG).getDisplayValue()||'').trim())return;
  const existingDay=String(sheet.getRange(row,COL.LETTER_DAY).getDisplayValue()||'').trim(),existingRoman=String(sheet.getRange(row,COL.LETTER_MONTH_ROMAN).getDisplayValue()||'').trim(),existingYear=String(sheet.getRange(row,COL.LETTER_YEAR).getDisplayValue()||'').trim();
  if(existingDay&&existingRoman&&existingYear){
    const romanMonths={I:'Januari',II:'Februari',III:'Maret',IV:'April',V:'Mei',VI:'Juni',VII:'Juli',VIII:'Agustus',IX:'September',X:'Oktober',XI:'November',XII:'Desember'};
    sheet.getRange(row,COL.LETTER_DATE_LONG).setNumberFormat('@').setValue(existingDay+' '+(romanMonths[existingRoman]||existingRoman)+' '+existingYear);return;
  }
  const now=new Date(),day=Number(Utilities.formatDate(now,CFG.TIME_ZONE,'d')),month=Number(Utilities.formatDate(now,CFG.TIME_ZONE,'M')),year=Number(Utilities.formatDate(now,CFG.TIME_ZONE,'yyyy'));
  sheet.getRange(row,COL.LETTER_DAY).setValue(day).setNumberFormat('00');sheet.getRange(row,COL.LETTER_MONTH_ROMAN).setValue(toRomanMonth_(month));sheet.getRange(row,COL.LETTER_YEAR).setValue(year);sheet.getRange(row,COL.LETTER_DATE_LONG).setNumberFormat('@').setValue(dateLongId_(now));
}

function createLoaPdf_(sheet,row,statusUrl) {
  const templateId=extractDriveId_(getSettingValue_('B2'));if(!templateId)throw new Error('Template Surat LoA Google Docs belum diisi pada Template dan Simpan Data!B2.');
  const folder=getFolderFromSetting_('B6'),d=getRecordData_(sheet,row),fileBase=documentFileBase_(d.loaNumber,'LoA',d.correspondingAuthor);
  const copy=DriveApp.getFileById(templateId).makeCopy(fileBase,folder),doc=DocumentApp.openById(copy.getId()),body=doc.getBody();
  const replacements=documentReplacementTokens_(d,'loa');
  Object.keys(replacements).forEach(k=>body.replaceText(escapeRegex_(k),String(replacements[k]||'-')));
  replaceLegacyInstitutionTerm_(body);
  insertQrAtPlaceholder_(body,statusUrl,true);doc.saveAndClose();
  const pdf=folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase+'.pdf'));
  pdf.setDescription(loaPdfDescription_(d));return pdf;
}

/* Invoice */
function processInvoice_(sheet,row) {
  const reg=String(sheet.getRange(row,COL.REGISTRATION).getValue()||'').trim();if(!reg||String(sheet.getRange(row,COL.INVOICE_ACTION).getValue()||'').trim()!=='Kirim')return;
  setLetterDateIfEmpty_(sheet,row);const invoiceNumber=ensureDocumentNumber_(sheet,row,'invoice');
  const token=getOrCreateQrToken_('invoice',reg),statusUrl=buildStatusUrl_('invoice',reg,token);setStatusLinkCell_(sheet,row,COL.INVOICE_STATUS_URL,'Lihat Invoice',statusUrl);
  let pdfUrl=String(sheet.getRange(row,COL.INVOICE_PDF_URL).getValue()||'').trim(),pdfFile=null,regenerate=!pdfUrl||!isDriveFileUrl_(pdfUrl);
  if(!regenerate){try{pdfFile=DriveApp.getFileById(extractDriveId_(pdfUrl));if(pdfFile.isTrashed()||pdfFile.getMimeType()!=='application/pdf'||pdfFile.getDescription()!==invoicePdfDescription_(getRecordData_(sheet,row)))regenerate=true;else ensurePublicPdfAccess_(pdfFile);}catch(err){regenerate=true;console.warn(errorMessage_(err));}}
  if(regenerate){pdfFile=createInvoicePdf_(sheet,row,statusUrl);pdfUrl=pdfFile.getUrl();sheet.getRange(row,COL.INVOICE_PDF_URL).setValue(pdfUrl);sheet.getRange(row,COL.INVOICE_EMAIL_STATUS).clearContent();ensurePublicPdfAccess_(pdfFile);}
  else pdfFile=pdfFile||DriveApp.getFileById(extractDriveId_(pdfUrl));
  if(statusUrl&&pdfUrl){sheet.getRange(row,COL.INVOICE_STATUS).setValue('Invoice Terbit');applyStatusHighlight_(sheet,row,COL.INVOICE_STATUS,'Invoice Terbit');}
  appendDocumentNumberRecord_('Invoice',invoiceNumber,pdfFile,getRecordData_(sheet,row));
  const emailStatus=String(sheet.getRange(row,COL.INVOICE_EMAIL_STATUS).getValue()||'');if(!emailStatus.startsWith('Terkirim -'))sendDocumentEmail_(sheet,row,'invoice',pdfUrl,statusUrl);
}

function createInvoicePdf_(sheet,row,statusUrl) {
  const templateId=extractDriveId_(getSettingValue_('B3'));if(!templateId)throw new Error('Template Invoice Google Docs belum diisi pada Template dan Simpan Data!B3.');
  const folder=getFolderFromSetting_('B7'),d=getRecordData_(sheet,row),fileBase=documentFileBase_(d.invoiceNumber,'INV',d.correspondingAuthor),copy=DriveApp.getFileById(templateId).makeCopy(fileBase,folder);
  const doc=DocumentApp.openById(copy.getId()),body=doc.getBody(),invoiceDate=invoiceDateText_(d);
  body.replaceText('Jakarta,\\s*\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}','Jakarta, '+invoiceDate);
  body.replaceText('\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}',invoiceDate);
  const replacements=documentReplacementTokens_(d,'invoice');Object.keys(replacements).forEach(k=>body.replaceText(escapeRegex_(k),String(replacements[k]||'-')));
  replaceLegacyInstitutionTerm_(body);
  insertQrAtPlaceholder_(body,statusUrl,true);doc.saveAndClose();
  const pdf=folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase+'.pdf'));
  pdf.setDescription(invoicePdfDescription_(d));return pdf;
}

/* KUITANSI */
function processReceipt_(sheet,row) {
  const reg=String(sheet.getRange(row,COL.REGISTRATION).getValue()||'').trim();if(!reg||String(sheet.getRange(row,COL.RECEIPT_ACTION).getValue()||'').trim()!=='Kirim')return;
  setLetterDateIfEmpty_(sheet,row);const receiptNumber=ensureDocumentNumber_(sheet,row,'receipt');
  const token=getOrCreateQrToken_('receipt',reg),statusUrl=buildStatusUrl_('receipt',reg,token);setStatusLinkCell_(sheet,row,COL.RECEIPT_STATUS_URL,'Lihat Kuitansi',statusUrl);
  let pdfUrl=String(sheet.getRange(row,COL.RECEIPT_PDF_URL).getValue()||'').trim(),pdfFile=null,regenerate=!pdfUrl||!isDriveFileUrl_(pdfUrl);
  if(!regenerate){try{pdfFile=DriveApp.getFileById(extractDriveId_(pdfUrl));if(pdfFile.isTrashed()||pdfFile.getMimeType()!=='application/pdf'||pdfFile.getDescription()!==receiptPdfDescription_(getRecordData_(sheet,row)))regenerate=true;else ensurePublicPdfAccess_(pdfFile);}catch(err){regenerate=true;console.warn(errorMessage_(err));}}
  if(regenerate){pdfFile=createReceiptPdf_(sheet,row,statusUrl);pdfUrl=pdfFile.getUrl();sheet.getRange(row,COL.RECEIPT_PDF_URL).setValue(pdfUrl);sheet.getRange(row,COL.RECEIPT_EMAIL_STATUS).clearContent();ensurePublicPdfAccess_(pdfFile);}
  else pdfFile=pdfFile||DriveApp.getFileById(extractDriveId_(pdfUrl));
  if(statusUrl&&pdfUrl){sheet.getRange(row,COL.RECEIPT_STATUS).setValue('Kuitansi Terbit');applyStatusHighlight_(sheet,row,COL.RECEIPT_STATUS,'Kuitansi Terbit');}
  appendDocumentNumberRecord_('Kuitansi',receiptNumber,pdfFile,getRecordData_(sheet,row));
  const emailStatus=String(sheet.getRange(row,COL.RECEIPT_EMAIL_STATUS).getValue()||'');if(!emailStatus.startsWith('Terkirim -'))sendDocumentEmail_(sheet,row,'receipt',pdfUrl,statusUrl);
}
function createReceiptPdf_(sheet,row,statusUrl) {
  const templateId=extractDriveId_(getSettingValue_('B4'));if(!templateId)throw new Error('Template Kuitansi Google Docs belum diisi pada Template dan Simpan Data!B4.');
  const folder=getFolderFromSetting_('B8'),d=getRecordData_(sheet,row),fileBase=documentFileBase_(d.receiptNumber,'Kuitansi',d.correspondingAuthor),copy=DriveApp.getFileById(templateId).makeCopy(fileBase,folder);
  const doc=DocumentApp.openById(copy.getId()),body=doc.getBody(),replacements=documentReplacementTokens_(d,'receipt'),receiptDate=invoiceDateText_(d);
  body.replaceText('Jakarta,\\s*\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}','Jakarta, '+receiptDate);
  body.replaceText('\\{\\{Tanggal Surat\\}\\}\\s*\\{\\{Bulan Surat\\}\\}\\s*\\{\\{Tahun Surat\\}\\}',receiptDate);
  Object.keys(replacements).forEach(k=>body.replaceText(escapeRegex_(k),String(replacements[k]||'-')));
  replaceLegacyInstitutionTerm_(body);
  insertQrAtPlaceholder_(body,statusUrl,true);doc.saveAndClose();
  const pdf=folder.createFile(DriveApp.getFileById(copy.getId()).getAs(MimeType.PDF).setName(fileBase+'.pdf'));
  pdf.setDescription(receiptPdfDescription_(d));return pdf;
}

/* EMAIL */
function sendDocumentEmail_(sheet,row,type,pdfUrl,statusUrl) {
  const email=String(sheet.getRange(row,COL.EMAIL).getValue()||'').trim();if(!isValidEmail_(email))throw new Error('Email penulis tidak valid. Periksa kolom B.');
  const d=getRecordData_(sheet,row),emailSheet=getSpreadsheet_().getSheetByName(CFG.EMAIL_SHEET);
  const config={
    loa:{col:'B',statusCol:COL.LOA_EMAIL_STATUS,label:'LoA',button:'Unduh Letter of Acceptance',fallbackSubject:'Letter of Acceptance - '+d.registration,fallbackBody:'Yth. {{Corresponding Author}},<br><br>Letter of Acceptance untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:'},
    invoice:{col:'C',statusCol:COL.INVOICE_EMAIL_STATUS,label:'Invoice',button:'Unduh Invoice',fallbackSubject:'Invoice Pembayaran - '+d.registration,fallbackBody:'Yth. {{Corresponding Author}},<br><br>Invoice untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:'},
    receipt:{col:'D',statusCol:COL.RECEIPT_EMAIL_STATUS,label:'Kuitansi',button:'Unduh Kuitansi',fallbackSubject:'Kuitansi Pembayaran - '+d.registration,fallbackBody:'Yth. {{Corresponding Author}},<br><br>Kuitansi pembayaran untuk artikel <b>{{JUDUL ARTIKEL}}</b> telah diterbitkan. Silakan unduh dokumen melalui tombol berikut:'}
  }[type];
  if(!config)throw new Error('Jenis dokumen email tidak dikenal.');
  let subject=emailSheet?String(emailSheet.getRange(config.col+'3').getDisplayValue()||''):'';
  let body=emailSheet?String(emailSheet.getRange(config.col+'4').getDisplayValue()||''):'';
  if(!subject)subject=config.fallbackSubject;if(!body)body=config.fallbackBody;
  const currentNumber=type==='loa'?d.loaNumber:(type==='invoice'?d.invoiceNumber:d.receiptNumber);
  const tokens={
    '{{Penulis}}':d.authors.join(', '),'{{Corresponding Author}}':d.correspondingAuthor,'{{Nama Corresponding Author}}':d.correspondingAuthor,
    '{{Asal Institusi}}':d.correspondingInstitution,'{{Institusi}}':d.correspondingInstitution,'{{Instansi}}':d.correspondingInstitution,'{{Asal Institusi Corresponding Author}}':d.correspondingInstitution,'{{Asal Institusi Hanya Corresponding Author}}':d.correspondingInstitution,'{{Asal Institusi Hanya yang Corresponding Author}}':d.correspondingInstitution,
    '{{JUDUL ARTIKEL}}':d.title,'{{Judul Artikel}}':d.title,'{{Nomor Registrasi}}':d.registration,'{{Nomor Surat}}':currentNumber,'{{Nomor Surat Lengkap}}':currentNumber,'{{NomorSurat}}':letterSequenceDigits_(currentNumber,d.registration),'{{Bulan Surat}}':d.letterMonthRoman,'{{Tahun Surat}}':d.letterYear,
    '{{Nomor Surat LoA}}':d.loaNumber,'{{Nomor Surat Invoice}}':d.invoiceNumber,'{{Nomor Surat Kuitansi}}':d.receiptNumber,
    '{{Nomor Invoice}}':d.invoiceNumber,'{{Nomor Kuitansi}}':d.receiptNumber,'{{Tanggal, Bulan, Tahun Surat}}':d.letterDateLong||'-',
    '{{Volume}}':d.volume||'-','{{Issue}}':d.issue||'-','{{Bulan Terbit}}':d.publicationMonth||'-','{{Tahun Terbit}}':d.publicationYear||'-',
    '{{Nominal Yang Dibayarkan}}':formatRupiah_(d.amount),'{{Nominal yang Dibayarkan}}':formatRupiah_(d.amount),'{{Email}}':email,'{{Link PDF}}':pdfUrl||'','{{Link Sistem Tampilan}}':statusUrl||''
  };
  body=body.replace(/<a\b[^>]*href=["']?[^>]*\{\{Link Sistem Tampilan\}\}[^>]*["']?[^>]*>[\s\S]*?<\/a>/gi,'');
  Object.keys(tokens).forEach(k=>{subject=subject.split(k).join(String(tokens[k]));body=body.split(k).join(escapeHtml_(tokens[k]));});
  subject=subject.replace(/\binstansi\b/gi,'Institusi');
  body=body.replace(/\binstansi\b/gi,'Institusi').replace(/<a\b(?=[^>]*(?:page=status|[?&]v=|verifikasi|sistem[ _-]*tampilan))[^>]*>[\s\S]*?<\/a>/gi,'').replace(/https?:\/\/[^\s<"']*(?:page=status|[?&]v=)[^\s<"']*/gi,'');
  body=body.replace(/<(p|div|li)[^>]*>[\s\S]*?(halaman\s+verifikasi|link\s+sistem\s+tampilan)[\s\S]*?<\/\1>/gi,'').replace(/halaman\s+verifikasi[^<\n]*/gi,'').replace(/link\s+sistem\s+tampilan[^<\n]*/gi,'').replace(/\{\{Link Sistem Tampilan\}\}/g,'');
  const html='<div style="font-family:Arial,sans-serif;color:#23364d;line-height:1.7;max-width:640px;margin:auto">'+
    '<div style="background:#17365D;color:#fff;padding:22px 26px;border-radius:12px 12px 0 0"><div style="font-size:20px;font-weight:800;letter-spacing:1px">ELEMENTAR</div><div style="font-size:12px;color:#d9e8f6">Jurnal Pendidikan Dasar</div></div>'+ 
    '<div style="padding:24px;border:1px solid #e0e8f0;border-top:0;border-radius:0 0 12px 12px"><div>'+body.replace(/\n/g,'<br>')+'</div><p style="margin:24px 0"><a href="'+escapeHtml_(pdfUrl)+'" style="background:#2368D8;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold;display:inline-block">'+config.button+'</a></p><p style="font-size:12px;color:#718096">Email ini dikirim otomatis oleh sistem administrasi ELEMENTAR.</p></div></div>';
  const now=dateTimeId_(new Date());
  try{MailApp.sendEmail({to:email,subject:subject,htmlBody:html,name:'ELEMENTAR | Jurnal Pendidikan Dasar'});sheet.getRange(row,config.statusCol).setValue('Terkirim - Email: '+email+' - '+dateTimeId_(new Date())+' WIB');}
  catch(err){sheet.getRange(row,config.statusCol).setValue('Gagal - '+errorMessage_(err)+' - '+now+' WIB');throw new Error('Email '+config.label+' gagal dikirim. '+errorMessage_(err)+'. Kosongkan kembali kolom status email '+config.label+' untuk mencoba ulang.');}
}

/* QR PUBLIC VERIFICATION */
function getOrCreateQrToken_(type,reg) {
  const key='QR_'+String(type).toUpperCase()+'_'+reg;
  const props=PropertiesService.getScriptProperties();
  let token=props.getProperty(key);
  if(!token){token=Utilities.getUuid()+Utilities.getUuid();props.setProperty(key,token);}
  return token;
}
function buildStatusUrl_(type,reg,token) {
  const base=getSettingValue_('B11')||ScriptApp.getService().getUrl();if(!base)throw new Error('Web App belum di-deploy. Deploy terlebih dahulu agar QR Code memiliki URL verifikasi.');
  const normalized=String(type||'loa').toLowerCase(),props=PropertiesService.getScriptProperties(),codeKey='SHORT_STATUS_CODE_'+normalized.toUpperCase()+'_'+String(reg);
  let code=props.getProperty(codeKey);if(!code){code=Utilities.getUuid().replace(/-/g,'').substring(0,8).toLowerCase();props.setProperty(codeKey,code);}
  props.setProperty('SHORT_STATUS_'+code,JSON.stringify({type:normalized,reg:String(reg),token:String(token)}));return base+'?v='+encodeURIComponent(code);
}

function resolveShortStatus_(code) {
  const key=String(code||'').trim();
  if(!/^[a-z0-9]{6,12}$/i.test(key))return null;
  const raw=PropertiesService.getScriptProperties().getProperty('SHORT_STATUS_'+key);
  if(!raw)return null;
  try{return JSON.parse(raw);}catch(err){return null;}
}
function renderPublicStatusPage_(type,registration,token) {
  const requested=String(type||'loa').toLowerCase(),safeType=['invoice','receipt'].indexOf(requested)>=0?requested:'loa',reg=String(registration||'').trim();
  if(!reg||!token)return statusPageHtml_({heading:'Tautan verifikasi tidak lengkap',description:'QR Code atau tautan yang digunakan tidak memiliki informasi yang cukup.',status:'Tautan tidak valid',tone:'rejected'});
  const expected=PropertiesService.getScriptProperties().getProperty('QR_'+safeType.toUpperCase()+'_'+reg);
  if(!expected||expected!==token)return statusPageHtml_({heading:'Verifikasi tidak berhasil',description:'Token verifikasi tidak cocok. Gunakan QR Code yang tercetak pada dokumen resmi.',status:'Verifikasi gagal',tone:'rejected'});
  const record=findRecordByRegistration_(reg);if(!record)return statusPageHtml_({heading:'Data tidak ditemukan',description:'Nomor registrasi tidak ditemukan pada database ELEMENTAR.',status:'Data tidak ditemukan',tone:'rejected'});
  const authors=getAuthorsForReg_(reg),title=String(record[COL.TITLE-1]||''),volume=String(record[COL.VOLUME-1]||''),issue=String(record[COL.ISSUE-1]||''),publicationMonth=String(record[COL.PUBLICATION_MONTH-1]||''),publicationYear=String(record[COL.PUBLICATION_YEAR-1]||'');
  let status='',description='',pdfUrl='',documentLabel='',tone='pending',documentNumber='';
  if(safeType==='loa'){
    documentNumber=String(record[COL.LOA_NUMBER-1]||'');
    if(String(record[COL.VERIFICATION-1]||'')==='Diterima'&&String(record[COL.LOA_STATUS-1]||'')==='LoA Terbit'){status='LoA Terbit dan Terverifikasi';description='Letter of Acceptance ini tercatat dalam sistem administrasi resmi ELEMENTAR.';pdfUrl=String(record[COL.LOA_PDF_URL-1]||'');documentLabel='Unduh PDF LoA';tone='success';}
    else{status='Menunggu Verifikasi';description='Pengajuan artikel telah tercatat, tetapi Letter of Acceptance belum diterbitkan.';}
  }else if(safeType==='invoice'){
    documentNumber=String(record[COL.INVOICE_NUMBER-1]||'');
    if(String(record[COL.INVOICE_STATUS-1]||'')==='Invoice Terbit'){status='Invoice Terbit dan Terverifikasi';description='Invoice ini tercatat dalam sistem administrasi resmi ELEMENTAR.';pdfUrl=String(record[COL.INVOICE_PDF_URL-1]||'');documentLabel='Unduh PDF Invoice';tone='success';}
    else{status='Menunggu Penerbitan Invoice';description='Invoice belum diterbitkan oleh admin redaksi.';}
  }else{
    documentNumber=String(record[COL.RECEIPT_NUMBER-1]||'');
    if(String(record[COL.RECEIPT_STATUS-1]||'')==='Kuitansi Terbit'){status='Kuitansi Terbit dan Terverifikasi';description='Kuitansi ini tercatat dalam sistem administrasi resmi ELEMENTAR.';pdfUrl=String(record[COL.RECEIPT_PDF_URL-1]||'');documentLabel='Unduh PDF Kuitansi';tone='success';}
    else{status='Menunggu Penerbitan Kuitansi';description='Kuitansi belum diterbitkan oleh admin redaksi.';}
  }
  const fileId=extractDriveId_(pdfUrl);let downloadUrl='',downloadWarning='';
  if(fileId){try{const pdfFile=DriveApp.getFileById(fileId);if(pdfFile.getSharingAccess()===DriveApp.Access.ANYONE_WITH_LINK)downloadUrl='https://drive.google.com/uc?export=download&id='+encodeURIComponent(fileId);else downloadWarning='PDF sudah diterbitkan, tetapi kebijakan berbagi Google Drive membatasi akses publik. Silakan hubungi admin redaksi.';}catch(err){downloadWarning='PDF sudah tercatat, tetapi belum dapat diakses publik. Silakan hubungi admin redaksi.';}}
  const sh=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET),rr=findRowByRegistration_(sh,reg);
  return statusPageHtml_({heading:safeType==='loa'?'Verifikasi Letter of Acceptance':(safeType==='invoice'?'Verifikasi Invoice':'Verifikasi Kuitansi'),description:description,status:status,tone:tone,registration:reg,title:title,authors:authors.join(', '),letterNumber:documentNumber,volume:volume,issue:issue,publicationMonth:publicationMonth,publicationYear:publicationYear,letterDate:rr?getLetterDateText_(sh,rr):'',pdfUrl:pdfUrl,pdfPreviewUrl:fileId?'https://drive.google.com/file/d/'+encodeURIComponent(fileId)+'/preview':'',downloadUrl:downloadUrl,downloadWarning:downloadWarning,documentLabel:documentLabel});
}

function statusPageHtml_(d) {
  const tone=d.tone==='success'?'success':(d.tone==='rejected'?'rejected':'pending');
  const details=d.registration
    ?'<section class="details"><div class="label">INFORMASI DOKUMEN</div><div class="article">'+escapeHtml_(d.title||'Dokumen ELEMENTAR')+'</div>'+
      rowHtml_('Nama Penulis',d.authors||'-')+rowHtml_('Nomor Registrasi',d.registration)+
      rowHtml_('Nomor Dokumen',d.letterNumber||'-')+rowHtml_('Volume',d.volume||'-')+
      rowHtml_('Issue',d.issue||'-')+(d.publicationMonth?rowHtml_('Bulan Terbit',d.publicationMonth):'')+rowHtml_('Tahun Terbit',d.publicationYear||'-')+
      (d.letterDate?rowHtml_('Tanggal Surat',d.letterDate):'')+'</section>'
    :'';
  const download=d.downloadUrl
    ?'<div class="download"><button id="openPdfPreview" type="button">Lihat PDF</button></div>'+
      '<div id="pdfPreviewModal" class="pdf-modal" role="dialog" aria-modal="true" aria-labelledby="pdfModalTitle">'+
      '<div class="pdf-modal-card"><div class="pdf-modal-head"><strong id="pdfModalTitle">Pratinjau '+escapeHtml_(d.documentLabel||'Dokumen')+'</strong><button id="closePdfPreview" type="button" aria-label="Tutup">✕</button></div>'+
      (d.pdfPreviewUrl?'<iframe title="Pratinjau PDF" src="'+escapeHtml_(d.pdfPreviewUrl)+'" loading="lazy"></iframe>':'<div class="preview-fallback">Pratinjau tidak tersedia. Gunakan tombol unduh di bawah.</div>')+
      '<div class="pdf-modal-actions"><a href="'+escapeHtml_(d.downloadUrl)+'" target="_blank" rel="noopener">Unduh PDF</a></div></div></div>'
    :(d.downloadWarning?'<div class="download-warning">'+escapeHtml_(d.downloadWarning)+'</div>':'');
  const logo=getLogoDataUri_();
  const script=download?'<script>(function(){var modal=document.getElementById("pdfPreviewModal");var open=document.getElementById("openPdfPreview");var close=document.getElementById("closePdfPreview");if(open&&modal)open.addEventListener("click",function(){modal.classList.add("show");});if(close&&modal)close.addEventListener("click",function(){modal.classList.remove("show");});if(modal)modal.addEventListener("click",function(e){if(e.target===modal)modal.classList.remove("show");});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&modal)modal.classList.remove("show");});})();</script>':'';
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#17365D"><title>Verifikasi Dokumen | ELEMENTAR</title><style>'+
    '*{box-sizing:border-box}body{margin:0;padding:25px 14px;background:radial-gradient(circle at 5% 5%,#e5efff,transparent 22rem),radial-gradient(circle at 95% 45%,#e0f7f6,transparent 22rem),#f3f6fb;color:#20334b;font-family:Arial,sans-serif}.shell{max-width:760px;margin:auto}'+
    '.brand{display:flex;align-items:center;gap:12px;margin:0 0 17px;color:#17365D;font-weight:900;letter-spacing:.08em;font-size:12px}.brand img{width:44px;height:44px;object-fit:contain;border-radius:10px;background:#fff;padding:3px}'+
    '.hero{padding:28px 30px;border-radius:18px;color:#fff;background:linear-gradient(115deg,#17365D,#2368D8 65%,#087F8C);box-shadow:0 16px 34px #17365d24}.eyebrow{font-size:10px;color:#a8e9e5;font-weight:900;letter-spacing:.14em}.hero h1{font-size:clamp(24px,5vw,34px);line-height:1.15;margin:10px 0}.hero p{font-size:13px;line-height:1.7;color:#e0eaf5;margin:0}'+
    '.card{margin-top:16px;padding:22px;border:1px solid #dce5ef;border-radius:17px;background:#fff;box-shadow:0 12px 30px #17365d0c}.pill{display:inline-flex;padding:9px 12px;border-radius:99px;font-size:11px;font-weight:900}.success{color:#08775e;background:#e8f8f0}.pending{color:#93610c;background:#fff5dc}.rejected{color:#ad3541;background:#fff0f1}'+
    '.details{margin-top:20px;padding:18px;border:1px solid #e5edf4;border-radius:13px;background:#f9fbfe}.label{font-size:10px;font-weight:900;letter-spacing:.12em;color:#2368a5;margin-bottom:12px}.article{font-size:17px;font-weight:850;line-height:1.5;color:#17365D;margin-bottom:14px}.row{display:grid;grid-template-columns:145px 1fr;gap:12px;padding:10px 0;border-top:1px solid #e8eef4;font-size:12px;line-height:1.5}.row span{color:#718096}.row strong{overflow-wrap:anywhere;color:#263c55}'+
    '.download{margin-top:20px;padding-top:18px;border-top:1px solid #e6edf4}.download button,.pdf-modal-actions a{display:inline-block;padding:13px 18px;border:0;border-radius:9px;color:#fff;text-decoration:none;font-weight:900;font-size:13px;background:linear-gradient(105deg,#2368D8,#087F8C);cursor:pointer}.download-warning{margin-top:18px;padding:12px;border-radius:9px;background:#fff7e5;color:#8a5a13;font-size:11px;line-height:1.6}.foot{text-align:center;color:#8795a6;font-size:10px;line-height:1.6;margin:17px 0}.foot b{color:#536b84}'+
    '.pdf-modal{display:none;position:fixed;z-index:50;inset:0;padding:18px;background:#0b1b30c9;align-items:center;justify-content:center}.pdf-modal.show{display:flex}.pdf-modal-card{width:min(980px,100%);height:min(88vh,820px);display:flex;flex-direction:column;padding:14px;border-radius:15px;background:#fff;box-shadow:0 25px 80px #0005}.pdf-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 12px;color:#17365D;font-size:13px}.pdf-modal-head button{border:0;border-radius:8px;padding:8px 10px;background:#edf2f7;color:#52677f;cursor:pointer}.pdf-modal iframe{flex:1;width:100%;min-height:0;border:1px solid #e1e8f0;border-radius:8px;background:#f5f7fa}.preview-fallback{flex:1;display:grid;place-items:center;color:#718096;font-size:12px}.pdf-modal-actions{display:flex;justify-content:flex-end;padding-top:12px}.pdf-modal-actions a{font-size:11px}@media(max-width:520px){body{padding:14px 9px}.hero{padding:22px 19px}.card{padding:16px}.row{grid-template-columns:1fr;gap:3px}.article{font-size:15px}.pdf-modal{padding:6px}.pdf-modal-card{height:94vh;padding:9px}}'+
    '</style></head><body><main class="shell">'+
    '<div class="brand">'+(logo?'<img src="'+logo+'" alt="Logo ELEMENTAR">':'<strong>ELEMENTAR</strong>')+'<span>ELEMENTAR<br><small>Jurnal Pendidikan Dasar</small></span></div>'+
    '<section class="hero"><div class="eyebrow">OFFICIAL DOCUMENT VERIFICATION</div><h1>'+escapeHtml_(d.heading||'Verifikasi Dokumen')+'</h1><p>'+escapeHtml_(d.description||'')+'</p></section>'+
    '<section class="card"><span class="pill '+tone+'">'+escapeHtml_(d.status||'-')+'</span>'+details+download+'</section>'+
    '<div class="foot"><b>ELEMENTAR · Jurnal Pendidikan Dasar</b><br>Halaman verifikasi resmi dokumen yang diterbitkan oleh sistem administrasi ELEMENTAR.</div></main>'+script+'</body></html>';
}
function rowHtml_(label,value){return '<div class="row"><span>'+escapeHtml_(label)+'</span><strong>'+escapeHtml_(value)+'</strong></div>';}
function insertQrAtPlaceholder_(body,url,appendIfMissing) {
  const blob=getQrBlob_(url); if(!blob)throw new Error('QR Code gagal dibuat. Periksa izin UrlFetchApp atau layanan QR.');
  const found=body.findText('\\{\\{QR Code\\}\\}');
  if(found){
    const text=found.getElement().asText();
    text.deleteText(found.getStartOffset(),found.getEndOffsetInclusive());
    const paragraph=text.getParent().asParagraph();
    paragraph.appendInlineImage(blob).setWidth(105).setHeight(105);
    paragraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    return;
  }
  if(appendIfMissing!==false){
    const p=body.appendParagraph('');p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    p.appendInlineImage(blob).setWidth(105).setHeight(105);
  }
}
function getQrBlob_(url) {
  const endpoint='https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=1&data='+encodeURIComponent(String(url||''));
  const response=UrlFetchApp.fetch(endpoint,{muteHttpExceptions:true});
  return response.getResponseCode()===200?response.getBlob().setName('QR_ELEMENTAR.png'):null;
}
function ensurePublicPdfAccess_(file) {
  try{file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);return file.getSharingAccess()===DriveApp.Access.ANYONE_WITH_LINK;}
  catch(err){console.warn('Google Drive membatasi akses publik: '+errorMessage_(err));return false;}
}

/* DATA HELPERS */
function getRecordData_(sheet,row) {
  const v=sheet.getRange(row,1,1,CFG.FORM_LAST_COL).getValues()[0],reg=String(v[COL.REGISTRATION-1]||'').trim(),authors=getAuthorsForReg_(reg),corr=getCorrespondingAuthorForReg_(reg);
  return {
    timestamp:v[COL.TIMESTAMP-1],email:String(v[COL.EMAIL-1]||''),title:String(v[COL.TITLE-1]||''),amount:Number(v[COL.AMOUNT-1]||0),registration:reg,
    authors:authors,authorDetails:getAuthorDetailsForReg_(reg),correspondingAuthor:corr.name||'-',correspondingInstitution:corr.institution||'-',
    volume:String(v[COL.VOLUME-1]||''),issue:String(v[COL.ISSUE-1]||''),publicationMonth:String(v[COL.PUBLICATION_MONTH-1]||''),publicationYear:String(v[COL.PUBLICATION_YEAR-1]||''),
    legacyLetterNumber:String(v[COL.LEGACY_LETTER_NUMBER-1]||''),loaNumber:String(v[COL.LOA_NUMBER-1]||''),invoiceNumber:String(v[COL.INVOICE_NUMBER-1]||''),receiptNumber:String(v[COL.RECEIPT_NUMBER-1]||''),
    letterDay:String(v[COL.LETTER_DAY-1]||''),letterMonthRoman:String(v[COL.LETTER_MONTH_ROMAN-1]||''),letterYear:String(v[COL.LETTER_YEAR-1]||''),letterDateLong:getLetterDateText_(sheet,row)
  };
}

function findRecordByRegistration_(reg) {
  const sheet=getSpreadsheet_().getSheetByName(CFG.FORM_SHEET);
  const row=findRowByRegistration_(sheet,reg);
  return row?sheet.getRange(row,1,1,CFG.FORM_LAST_COL).getValues()[0]:null;
}
function findRowByRegistration_(sheet,reg) {
  if(!sheet||sheet.getLastRow()<CFG.DATA_START_ROW)return 0;
  const values=sheet.getRange(CFG.DATA_START_ROW,COL.REGISTRATION,sheet.getLastRow()-CFG.DATA_START_ROW+1,1).getDisplayValues();
  for(let i=0;i<values.length;i++)if(String(values[i][0]).trim()===String(reg).trim())return CFG.DATA_START_ROW+i;
  return 0;
}
function getAuthorsForReg_(reg) {
  return getAuthorDetailsForReg_(reg).map(a=>a.name).filter(Boolean);
}
function getAuthorDetailsForReg_(reg) {
  const sheet=getSpreadsheet_().getSheetByName(CFG.AUTHORS_SHEET);if(!sheet||sheet.getLastRow()<CFG.DATA_START_ROW)return [];
  const rows=sheet.getRange(CFG.DATA_START_ROW,1,sheet.getLastRow()-CFG.DATA_START_ROW+1,5).getDisplayValues();
  return rows.filter(r=>String(r[4]||'').trim()===String(reg).trim()).map(r=>({name:String(r[1]||'').trim(),institution:String(r[2]||'').trim(),corresponding:/^(ya|yes|true|1)$/i.test(String(r[3]||'').trim())})).filter(a=>a.name);
}
function getCorrespondingAuthorForReg_(reg) {
  const authors=getAuthorDetailsForReg_(reg);return authors.find(a=>a.corresponding)||{name:'-',institution:'-'};
}

function nextRegistrationNumber_(sheet) {
  let max=0;
  if(sheet.getLastRow()>=CFG.DATA_START_ROW){
    sheet.getRange(CFG.DATA_START_ROW,COL.REGISTRATION,sheet.getLastRow()-CFG.DATA_START_ROW+1,1).getDisplayValues().forEach(r=>{
      const m=String(r[0]||'').match(/Elementar-(\d+)/i);if(m)max=Math.max(max,Number(m[1]));
    });
  }
  return CFG.REG_PREFIX+String(max+1).padStart(3,'0');
}
function getSettingValue_(cell) {
  const sheet = getSpreadsheet_().getSheetByName(CFG.SETTINGS_SHEET);
  if (!sheet) return '';
  const range = sheet.getRange(cell);
  const rich = range.getRichTextValue();
  if (rich) {
    const wholeLink = rich.getLinkUrl();
    if (wholeLink) return wholeLink;
    const runs = rich.getRuns ? rich.getRuns() : [];
    for (let i = 0; i < runs.length; i++) {
      const runLink = runs[i].getLinkUrl();
      if (runLink) return runLink;
    }
  }
  const formula = range.getFormula();
  const match = formula && formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
  if (match) return match[1];
  return String(range.getDisplayValue() || range.getValue() || '').trim();
}
function getFolderFromSetting_(cell) {
  const value = getSettingValue_(cell);
  const id = extractFolderId_(value);
  if (!id) {
    throw new Error('Sel ' + cell + ' pada Template dan Simpan Data harus berisi link folder Google Drive yang memuat /folders/....');
  }
  try {
    // DriveApp.getFolderById dapat menghasilkan objek Folder untuk ID shortcut.
    // Karena itu, cek MIME type item Drive lebih dahulu sebelum membuat file.
    let driveItem = DriveApp.getFileById(id);
    let mimeType = driveItem.getMimeType();
    let actualFolderId = id;
    const FOLDER_MIME = 'application/vnd.google-apps.folder';
    const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

    if (mimeType === SHORTCUT_MIME) {
      const targetMime = driveItem.getTargetMimeType();
      const targetId = driveItem.getTargetId();
      if (targetMime !== FOLDER_MIME || !targetId) {
        throw new Error('Link pada ' + cell + ' adalah shortcut, tetapi targetnya bukan folder Google Drive. Tempel link folder asli.');
      }
      actualFolderId = targetId;
      driveItem = DriveApp.getFileById(actualFolderId);
      mimeType = driveItem.getMimeType();
    }

    if (mimeType !== FOLDER_MIME) {
      throw new Error('ID pada ' + cell + ' bukan folder Google Drive asli (MIME type terbaca: ' + mimeType + '). Salin link folder asli, bukan link file, dokumen, atau shortcut non-folder.');
    }

    const folder = DriveApp.getFolderById(actualFolderId);
    folder.getName(); // Pastikan akun Apps Script dapat mengakses folder.

    // Jika B6:B10 sebelumnya berisi shortcut folder, ganti dengan URL folder target asli.
    if (actualFolderId !== id) {
      const settings = getSpreadsheet_().getSheetByName(CFG.SETTINGS_SHEET);
      if (settings) settings.getRange(cell).setValue(folder.getUrl());
    }
    return folder;
  } catch (err) {
    throw new Error('Folder pada sel ' + cell + ' tidak dapat digunakan. ' + errorMessage_(err) + ' Pastikan akun pemilik Apps Script memiliki akses Editor.');
  }
}
function extractFolderId_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  const folderMatch = s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/);
  if (folderMatch) return folderMatch[1];
  // ID polos hanya diterima jika nanti berhasil diverifikasi oleh DriveApp.getFolderById.
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return '';
}
function getLogoBlob_() {
  try{return DriveApp.getFileById(CFG.LOGO_FILE_ID).getBlob();}
  catch(err){console.warn('Logo tidak dapat diakses: '+errorMessage_(err));return null;}
}
function getLogoDataUri_() {
  let blob=getLogoBlob_();if(!blob)return '';
  let bytes=blob.getBytes();
  let mime=String(blob.getContentType()||'').toLowerCase();
  if(bytes.length>=8&&bytes[0]===-119&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71)mime='image/png';
  else if(bytes.length>=3&&bytes[0]===-1&&bytes[1]===-40&&bytes[2]===-1)mime='image/jpeg';
  else if(bytes.length>=6&&String.fromCharCode.apply(null,bytes.slice(0,6)).indexOf('GIF')===0)mime='image/gif';
  else if(mime.indexOf('image/')!==0){
    try{blob=blob.getAs(MimeType.PNG);bytes=blob.getBytes();mime='image/png';}
    catch(err){console.warn('Format logo tidak didukung: '+errorMessage_(err));return '';}
  }
  return 'data:'+mime+';base64,'+Utilities.base64Encode(bytes);
}
function setStatusLinkCell_(sheet,row,col,label,url) {
  if(!url){sheet.getRange(row,col).clearContent();return;}
  sheet.getRange(row,col).setRichTextValue(makeLinkRichText_(label,url));
}
function compactExistingStatusLinks_(sheet) {
  const last=sheet.getLastRow();if(last<CFG.DATA_START_ROW)return;const base=getSettingValue_('B11')||ScriptApp.getService().getUrl();if(!base)return;
  for(let row=CFG.DATA_START_ROW;row<=last;row++){
    const reg=String(sheet.getRange(row,COL.REGISTRATION).getDisplayValue()||'').trim();if(!reg)continue;
    [[COL.LOA_STATUS_URL,'loa','Lihat LoA'],[COL.INVOICE_STATUS_URL,'invoice','Lihat Invoice'],[COL.RECEIPT_STATUS_URL,'receipt','Lihat Kuitansi']].forEach(item=>{
      const url=getCellLink_(sheet,row,item[0]);if(!url||/[?&]v=/i.test(url))return;
      const typeMatch=url.match(/[?&]type=([^&]+)/i),regMatch=url.match(/[?&]reg=([^&]+)/i),tokenMatch=url.match(/[?&]token=([^&]+)/i);if(!typeMatch||!regMatch||!tokenMatch)return;
      let oldType='',oldReg='',token='';try{oldType=decodeURIComponent(typeMatch[1]);oldReg=decodeURIComponent(regMatch[1]);token=decodeURIComponent(tokenMatch[1]);}catch(err){return;}
      if(oldType!==item[1]||oldReg!==reg||!token)return;setStatusLinkCell_(sheet,row,item[0],item[2],buildStatusUrl_(item[1],reg,token));
    });
  }
}

function applyStatusHighlight_(sheet,row,col,value) {
  const rules={
    [COL.VERIFICATION]:{match:'Diterima',background:'#DCEBFF',font:'#1D5BC1'},
    [COL.LOA_STATUS]:{match:'LoA Terbit',background:'#DDF4E8',font:'#08775E'},
    [COL.INVOICE_ACTION]:{match:'Kirim',background:'#DCEBFF',font:'#1D5BC1'},
    [COL.INVOICE_STATUS]:{match:'Invoice Terbit',background:'#DDF4E8',font:'#08775E'},
    [COL.RECEIPT_ACTION]:{match:'Kirim',background:'#DCEBFF',font:'#1D5BC1'},
    [COL.RECEIPT_STATUS]:{match:'Kuitansi Terbit',background:'#DDF4E8',font:'#08775E'}
  };
  const rule=rules[col];if(!rule)return;const cell=sheet.getRange(row,col);
  if(String(value||'').trim()===rule.match)cell.setBackground(rule.background).setFontColor(rule.font).setFontWeight('bold');else cell.setBackground('#FFFFFF').setFontColor('#202124').setFontWeight('normal');
}

function syncStatusHighlights_(sheet) {
  const last=sheet.getLastRow();if(last<CFG.DATA_START_ROW)return;const count=last-CFG.DATA_START_ROW+1;
  [COL.VERIFICATION,COL.LOA_STATUS,COL.INVOICE_ACTION,COL.INVOICE_STATUS,COL.RECEIPT_ACTION,COL.RECEIPT_STATUS].forEach(col=>sheet.getRange(CFG.DATA_START_ROW,col,count,1).getDisplayValues().forEach((r,i)=>applyStatusHighlight_(sheet,CFG.DATA_START_ROW+i,col,r[0])));
}

function getRichTextLink_(rich) {
  if(!rich)return '';
  const direct=rich.getLinkUrl&&rich.getLinkUrl();
  if(direct)return direct;
  const runs=rich.getRuns?rich.getRuns():[];
  for(let i=0;i<runs.length;i++){const url=runs[i].getLinkUrl();if(url)return url;}
  return '';
}
function getCellLink_(sheet,row,col) {
  const r=sheet.getRange(row,col),rich=r.getRichTextValue();
  if(rich&&rich.getLinkUrl())return rich.getLinkUrl();
  const formula=r.getFormula(),m=formula&&formula.match(/HYPERLINK\(\s*"([^"]+)"/i);
  if(m)return m[1];
  const v=String(r.getValue()||'').trim();return /^https?:\/\//i.test(v)?v:'';
}
function makeLinkRichText_(label,url){return SpreadsheetApp.newRichTextValue().setText(label).setLinkUrl(url).build();}
function extractDriveId_(value) {
  const s=String(value||'').trim();if(!s)return '';
  if(/^[a-zA-Z0-9_-]{20,}$/.test(s))return s;
  const patterns=[/\/d\/([a-zA-Z0-9_-]{20,})/,/\/folders\/([a-zA-Z0-9_-]{20,})/,/[?&]id=([a-zA-Z0-9_-]{20,})/];
  for(let i=0;i<patterns.length;i++){const m=s.match(patterns[i]);if(m)return m[1];}
  return '';
}
function isDriveFileUrl_(url){return /^https:\/\/drive\.google\.com\//i.test(String(url||''));}
function toRomanMonth_(m){return ['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][Number(m)]||'';}
function normalizeAuthors_(list) {
  if(typeof list==='string'){try{list=JSON.parse(list);}catch(err){list=[list];}}
  if(!Array.isArray(list))return [];
  const seen={},out=[];
  list.forEach(item=>{
    const obj=(item&&typeof item==='object')?item:{name:item,institution:'',corresponding:false};
    const name=String(obj.name||'').replace(/\s+/g,' ').trim(),institution=String(obj.institution||obj.institusi||'').replace(/\s+/g,' ').trim();
    if(!name)return;const key=name.toLowerCase();if(seen[key])return;seen[key]=true;
    const corr=obj.corresponding===true||String(obj.corresponding||'').toLowerCase()==='ya'||String(obj.corresponding||'').toLowerCase()==='true'||String(obj.corresponding||'')==='1';
    out.push({name:name,institution:institution,corresponding:corr});
  });
  // Jangan memilih atau mengubah corresponding author secara diam-diam di server.
  // Form memakai radio button dan server memvalidasi tepat satu pilihan.
  return out;
}

function ensureDocumentNumber_(sheet,row,type) {
  const col=type==='loa'?COL.LOA_NUMBER:(type==='invoice'?COL.INVOICE_NUMBER:COL.RECEIPT_NUMBER);
  let value=String(sheet.getRange(row,col).getDisplayValue()||'').trim();
  if(!value){
    // Semua jalur penerbitan (trigger, dashboard admin, dan eksekusi ulang) wajib
    // memegang ScriptLock sebelum masuk ke sini. Lock global ini membuat urutan
    // nomor mengikuti urutan tindakan admin dan mencegah dua surat mendapat nomor sama.
    const allocation=nextDocumentNumber_(sheet,row,type);
    value=allocation.fullNumber;
    sheet.getRange(row,col).setNumberFormat('@').setValue(value);
  }
  if(type==='loa'&&!String(sheet.getRange(row,COL.LEGACY_LETTER_NUMBER).getDisplayValue()||'').trim())sheet.getRange(row,COL.LEGACY_LETTER_NUMBER).setNumberFormat('@').setValue(value);
  return value;
}
function nextDocumentNumber_(sheet,currentRow,type) {
  const meta=documentNumberMeta_(type);
  let highest=0;
  // Data Nomor Surat adalah sumber induk nomor. Ambil nomor terbesar tanpa
  // membedakan jenis surat, karena LoA, Invoice, dan Kuitansi memakai satu urutan.
  const numberSheet=getSpreadsheet_().getSheetByName(CFG.NUMBERS_SHEET);
  if(numberSheet&&numberSheet.getLastRow()>=CFG.NUMBER_DATA_START_ROW){
    const rows=numberSheet.getRange(CFG.NUMBER_DATA_START_ROW,1,numberSheet.getLastRow()-CFG.NUMBER_DATA_START_ROW+1,6).getDisplayValues();
    rows.forEach(r=>{
      const seqColumn=extractSequenceNumber_(r[1]);
      const seqFull=extractSequenceNumber_(r[2]);
      if(seqColumn)highest=Math.max(highest,Number(seqColumn));
      if(seqFull)highest=Math.max(highest,Number(seqFull));
    });
  }
  // Nomor yang sudah dialokasikan di Form juga dihitung. Ini penting jika
  // pembuatan PDF sebelumnya gagal: nomor tersebut tetap dicadangkan dan tidak
  // boleh dipakai ulang oleh dokumen lain. Sertakan kolom arsip L serta Q/W/AC.
  const numberColumns=[COL.LEGACY_LETTER_NUMBER,COL.LOA_NUMBER,COL.INVOICE_NUMBER,COL.RECEIPT_NUMBER];
  const last=sheet.getLastRow();
  if(last>=CFG.DATA_START_ROW){
    numberColumns.forEach(col=>{
      sheet.getRange(CFG.DATA_START_ROW,col,last-CFG.DATA_START_ROW+1,1).getDisplayValues().forEach(r=>{
        const seq=extractSequenceNumber_(r[0]);
        if(seq)highest=Math.max(highest,Number(seq));
      });
    });
  }
  const next=highest+1;
  if(next>999)throw new Error('Nomor surat global sudah mencapai 999. Periksa arsip nomor surat dan tentukan kebijakan nomor empat digit sebelum menerbitkan dokumen berikutnya.');
  const sequence=String(next).padStart(3,'0');
  const month=String(sheet.getRange(currentRow,COL.LETTER_MONTH_ROMAN).getDisplayValue()||toRomanMonth_(Number(Utilities.formatDate(new Date(),CFG.TIME_ZONE,'M'))));
  const year=String(sheet.getRange(currentRow,COL.LETTER_YEAR).getDisplayValue()||Utilities.formatDate(new Date(),CFG.TIME_ZONE,'yyyy'));
  return {sequence:sequence,fullNumber:sequence+'/'+meta.prefix+'/'+month+'/'+year};
}
function documentNumberMeta_(type) {
  const key=String(type||'').toLowerCase();
  if(key==='loa')return {typeName:'LoA',prefix:'LoA-Elementar',fileLabel:'LoA'};
  if(key==='invoice'||key==='inv')return {typeName:'Invoice',prefix:'INV-Elementar',fileLabel:'INV'};
  return {typeName:'Kuitansi',prefix:'Kuitansi-Elementar',fileLabel:'Kuitansi'};
}
function normalizeDocumentType_(type) {
  const value=String(type||'').trim().toLowerCase();
  if(value==='loa')return 'LoA';
  if(value==='invoice'||value==='inv')return 'Invoice';
  // Pola ini juga mengenali variasi label arsip lama, lalu menstandarkannya.
  if(/^k.?itansi$/.test(value)||value==='receipt')return 'Kuitansi';
  return String(type||'').trim();
}
function extractSequenceNumber_(value) {
  const match=String(value||'').trim().match(/^(\d+)/);
  if(!match)return '';
  const number=Number(match[1]);
  return number<=999?String(number).padStart(3,'0'):String(number);
}
function normalizeDocumentNumberText_(value) {
  const text=String(value||'').trim();
  const match=text.match(/^(\d+)(\/.*)$/);
  if(!match)return text;
  const number=Number(match[1]);
  return number<=999?String(number).padStart(3,'0')+match[2]:text;
}
function documentFileBase_(number,label,correspondingAuthor) {
  const sequence=extractSequenceNumber_(number)||'000';
  const typeLabel=String(label||'Dokumen').trim().replace(/\s+/g,'');
  const author=String(correspondingAuthor||'Penulis').trim();
  return (sequence+'-'+typeLabel+'-'+author).replace(/[\\/:*?\"<>|#%{}\[\]]/g,'_').replace(/\s+/g,' ').trim().slice(0,180);
}
function appendDocumentNumberRecord_(type,number,file,data) {
  if(!file||!number)return;
  const sheet=getSpreadsheet_().getSheetByName(CFG.NUMBERS_SHEET);
  if(!sheet)throw new Error('Sheet Data Nomor Surat belum tersedia. Jalankan setupLoASystem().');
  const typeName=normalizeDocumentType_(type),fullNumber=normalizeDocumentNumberText_(number),sequence=extractSequenceNumber_(fullNumber);
  if(!/^\d{3}$/.test(sequence))throw new Error('Nomor surat yang akan dicatat harus tepat tiga digit (001-999).');
  const last=sheet.getLastRow(),fileName=file.getName(),url=file.getUrl();
  if(last>=CFG.NUMBER_DATA_START_ROW){
    const rows=sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,last-CFG.NUMBER_DATA_START_ROW+1,6).getDisplayValues();
    for(let i=0;i<rows.length;i++){
      const oldSequenceColumn=extractSequenceNumber_(rows[i][1]);
      const oldSequenceFull=extractSequenceNumber_(rows[i][2]);
      if((oldSequenceColumn===sequence||oldSequenceFull===sequence)&&normalizeDocumentType_(rows[i][3])===typeName){
        const target=CFG.NUMBER_DATA_START_ROW+i;
        sheet.getRange(target,2,1,2).setNumberFormat('@').setValues([[sequence,fullNumber]]);
        sheet.getRange(target,4,1,2).setValues([[typeName,fileName]]);
        sheet.getRange(target,6).setRichTextValue(makeLinkRichText_('Buka PDF',url));
        sortNumberSheetRecords_(sheet);
        return;
      }
    }
  }
  const row=Math.max(CFG.NUMBER_DATA_START_ROW,last+1);
  let serial=1;
  if(last>=CFG.NUMBER_DATA_START_ROW){
    const serials=sheet.getRange(CFG.NUMBER_DATA_START_ROW,1,last-CFG.NUMBER_DATA_START_ROW+1,1).getDisplayValues();
    serials.forEach(r=>{const n=Number(String(r[0]||'').replace(/[^0-9.-]/g,''));if(Number.isFinite(n))serial=Math.max(serial,n+1);});
  }
  sheet.getRange(row,2,1,2).setNumberFormat('@');
  sheet.getRange(row,1,1,6).setValues([[serial,sequence,fullNumber,typeName,fileName,'']]);
  sheet.getRange(row,6).setRichTextValue(makeLinkRichText_('Buka PDF',url));
  sortNumberSheetRecords_(sheet);
}

function syncExistingIssuedDocumentsToNumberSheet_() {
  const ss=getSpreadsheet_(),form=ss.getSheetByName(CFG.FORM_SHEET),numberSheet=ss.getSheetByName(CFG.NUMBERS_SHEET);if(!form||!numberSheet||form.getLastRow()<CFG.DATA_START_ROW)return;
  for(let row=CFG.DATA_START_ROW;row<=form.getLastRow();row++){
    const reg=String(form.getRange(row,COL.REGISTRATION).getDisplayValue()||'').trim();if(!reg)continue;
    const items=[
      {type:'LoA',status:COL.LOA_STATUS,statusText:'LoA Terbit',number:COL.LOA_NUMBER,pdf:COL.LOA_PDF_URL},
      {type:'Invoice',status:COL.INVOICE_STATUS,statusText:'Invoice Terbit',number:COL.INVOICE_NUMBER,pdf:COL.INVOICE_PDF_URL},
      {type:'Kuitansi',status:COL.RECEIPT_STATUS,statusText:'Kuitansi Terbit',number:COL.RECEIPT_NUMBER,pdf:COL.RECEIPT_PDF_URL}
    ];
    items.forEach(item=>{
      const status=String(form.getRange(row,item.status).getDisplayValue()||'').trim(),url=String(form.getRange(row,item.pdf).getDisplayValue()||'').trim();let number=String(form.getRange(row,item.number).getDisplayValue()||'').trim();
      if(status!==item.statusText||!url||!isDriveFileUrl_(url))return;
      if(!number&&item.type==='Invoice'){number=legacyInvoiceNumber_(form.getRange(row,1,1,CFG.FORM_LAST_COL).getValues()[0]);form.getRange(row,item.number).setValue(number);}
      if(!number)return;
      try{const file=DriveApp.getFileById(extractDriveId_(url));if(!file.isTrashed()&&file.getMimeType()==='application/pdf')appendDocumentNumberRecord_(item.type,number,file,getRecordData_(form,row));}catch(err){console.warn('Sinkronisasi nomor surat '+reg+' '+item.type+': '+errorMessage_(err));}
    });
  }
}
function documentReplacementTokens_(d,type) {
  const number=type==='loa'?d.loaNumber:(type==='invoice'?d.invoiceNumber:d.receiptNumber);
  return {
    '{{Nomor Surat}}':number,'{{Nomor Surat Lengkap}}':number,'{{Nomor Surat LoA}}':d.loaNumber,'{{Nomor Surat Invoice}}':d.invoiceNumber,'{{Nomor Surat Kuitansi}}':d.receiptNumber,
    '{{Nomor Invoice}}':d.invoiceNumber,'{{Nomor Kuitansi}}':d.receiptNumber,'{{NomorSurat}}':letterSequenceDigits_(number,d.registration),
    '{{Penulis}}':d.authors.join(', '),'{{Corresponding Author}}':d.correspondingAuthor,'{{Nama Corresponding Author}}':d.correspondingAuthor,
    '{{Asal Institusi}}':d.correspondingInstitution,'{{Institusi}}':d.correspondingInstitution,'{{Instansi}}':d.correspondingInstitution,'{{Asal Institusi Corresponding Author}}':d.correspondingInstitution,'{{Asal Institusi Hanya Corresponding Author}}':d.correspondingInstitution,'{{Asal Institusi Hanya yang Corresponding Author}}':d.correspondingInstitution,
    '{{JUDUL ARTIKEL}}':d.title,'{{Judul Artikel}}':d.title,'{{Volume}}':d.volume,'{{Issue}}':d.issue,'{{Bulan Terbit}}':d.publicationMonth,'{{Tahun Terbit}}':d.publicationYear,
    '{{Nominal Yang Dibayarkan}}':formatRupiah_(d.amount),'{{Nominal yang Dibayarkan}}':formatRupiah_(d.amount),'{{Terbilang}}':terbilangRupiah_(d.amount),'{{Nomor Registrasi}}':d.registration,'{{Email}}':d.email,
    '{{Tanggal Surat}}':d.letterDay,'{{Bulan Surat}}':d.letterMonthRoman,'{{Tahun Surat}}':d.letterYear,'{{Tanggal, Bulan, Tahun Surat}}':invoiceDateText_(d)
  };
}
function replaceLegacyInstitutionTerm_(body) {
  // Samakan istilah pada seluruh template lama: instansi -> institusi.
  body.replaceText('INSTANSI','INSTITUSI');
  body.replaceText('Instansi','Institusi');
  body.replaceText('instansi','institusi');
}

function receiptPdfDescription_(d) {
  const templateId=extractDriveId_(getSettingValue_('B4'));if(!templateId)throw new Error('Template Kuitansi Google Docs belum diisi pada Template dan Simpan Data!B4.');
  const template=DriveApp.getFileById(templateId);return 'ELEMENTAR_DOC|RECEIPT|V2|'+templateId+'|'+template.getLastUpdated().getTime()+'|'+d.receiptNumber;
}
function terbilangRupiah_(value) {
  const amount=Math.floor(Math.abs(parseAmount_(value)));
  if(!Number.isFinite(amount))return 'Nol rupiah';
  if(amount===0)return 'Nol Rupiah';
  if(amount>999999999999999)return 'Nominal terlalu besar untuk dikonversi menjadi terbilang';
  const words=['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'];
  function spell(n){
    n=Math.floor(n);
    if(n<12)return words[n];
    if(n<20)return spell(n-10)+' belas';
    if(n<100)return spell(Math.floor(n/10))+' puluh'+(n%10?' '+spell(n%10):'');
    if(n<200)return 'seratus'+(n-100?' '+spell(n-100):'');
    if(n<1000)return spell(Math.floor(n/100))+' ratus'+(n%100?' '+spell(n%100):'');
    if(n<2000)return 'seribu'+(n-1000?' '+spell(n-1000):'');
    if(n<1000000)return spell(Math.floor(n/1000))+' ribu'+(n%1000?' '+spell(n%1000):'');
    if(n<1000000000)return spell(Math.floor(n/1000000))+' juta'+(n%1000000?' '+spell(n%1000000):'');
    if(n<1000000000000)return spell(Math.floor(n/1000000000))+' miliar'+(n%1000000000?' '+spell(n%1000000000):'');
    return spell(Math.floor(n/1000000000000))+' triliun'+(n%1000000000000?' '+spell(n%1000000000000):'');
  }
  const text=spell(amount);
  // Gunakan format Title Case: huruf awal setiap kata kapital, termasuk Rupiah.
  return (text+' rupiah').split(' ').map(function(word){
    return word ? word.charAt(0).toLocaleUpperCase('id-ID')+word.slice(1) : word;
  }).join(' ');
}

function parseAmount_(v){if(typeof v==='number')return v;const d=String(v||'').replace(/[^\d]/g,'');return d?Number(d):0;}
function formatRupiah_(v){return 'Rp '+Number(v||0).toLocaleString('id-ID');}
function letterSequenceDigits_(letterNumber,registration){
  const text=String(letterNumber||'').trim();
  const matches=[],re=/\d+/g;let m;
  while((m=re.exec(text))!==null)matches.push(m[0]);
  const target=matches.find(x=>!(Number(x)>=1900&&Number(x)<=2100));
  if(target)return String(Number(target)).padStart(3,'0');
  const fallback=String(registration||'').match(/(\d+)$/);
  return String(fallback?Number(fallback[1]):1).padStart(3,'0');
}
function invoiceNumberFromData_(d) { return String(d.invoiceNumber||'').trim(); }

function invoiceNumberFromRecord_(record) { return String(record[COL.INVOICE_NUMBER-1]||'').trim()||legacyInvoiceNumber_(record); }

function loaPdfDescription_(d) {
  const templateId=extractDriveId_(getSettingValue_('B2'));if(!templateId)throw new Error('Template Surat LoA Google Docs belum diisi pada Template dan Simpan Data!B2.');
  const template=DriveApp.getFileById(templateId);return 'ELEMENTAR_DOC|LOA|V2|'+templateId+'|'+template.getLastUpdated().getTime()+'|'+d.loaNumber;
}
function invoicePdfDescription_(d) {
  const templateId=extractDriveId_(getSettingValue_('B3'));if(!templateId)throw new Error('Template Invoice Google Docs belum diisi pada Template dan Simpan Data!B3.');
  const template=DriveApp.getFileById(templateId);return 'ELEMENTAR_DOC|INVOICE|V2|'+templateId+'|'+template.getLastUpdated().getTime()+'|'+invoiceNumberFromData_(d);
}

function invoiceDateText_(d){
  if(String(d.letterDateLong||'').trim())return String(d.letterDateLong).trim();
  const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const roman=String(d.letterMonthRoman||'');
  const romanMonths={'I':1,'II':2,'III':3,'IV':4,'V':5,'VI':6,'VII':7,'VIII':8,'IX':9,'X':10,'XI':11,'XII':12};
  const now=new Date();
  const monthNo=romanMonths[roman]||Number(Utilities.formatDate(now,CFG.TIME_ZONE,'M'));
  const day=String(d.letterDay||Utilities.formatDate(now,CFG.TIME_ZONE,'dd')).padStart(2,'0');
  const year=String(d.letterYear||Utilities.formatDate(now,CFG.TIME_ZONE,'yyyy'));
  return day+' '+months[monthNo-1]+' '+year;
}
function isValidEmail_(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||''));}
function getLetterDateText_(sheet,row) {
  const cell=sheet.getRange(row,COL.LETTER_DATE_LONG);
  const value=cell.getValue();
  if(value instanceof Date&&!isNaN(value.getTime()))return dateLongId_(value);
  return String(cell.getDisplayValue()||'').trim()
    .replace(/[, ]+(?:pukul\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*WIB)?$/i,'').trim();
}
function dateLongId_(d){
  const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const day=Utilities.formatDate(d,CFG.TIME_ZONE,'dd');
  const month=Number(Utilities.formatDate(d,CFG.TIME_ZONE,'M'));
  const year=Utilities.formatDate(d,CFG.TIME_ZONE,'yyyy');
  return day+' '+months[month-1]+' '+year;
}
function dateTimeId_(d){
  const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const dayIndex=Number(Utilities.formatDate(d,CFG.TIME_ZONE,'u'))%7;
  const day=Utilities.formatDate(d,CFG.TIME_ZONE,'dd');
  const month=Number(Utilities.formatDate(d,CFG.TIME_ZONE,'M'));
  const year=Utilities.formatDate(d,CFG.TIME_ZONE,'yyyy');
  const time=Utilities.formatDate(d,CFG.TIME_ZONE,'HH:mm');
  return days[dayIndex]+', '+day+' '+months[month-1]+' '+year+', pukul '+time;
}
function sanitizeFileName_(s){return String(s||'Dokumen').replace(/[\\/:*?"<>|#%{}[\]]/g,'_').replace(/\s+/g,'_').slice(0,150);}
function escapeRegex_(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
function escapeHtml_(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function stripHtml_(v){return String(v||'').replace(/<[^>]*>/g,'');}
function errorMessage_(e){return e&&e.message?e.message:String(e);}
