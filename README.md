# Portal LoA & Invoice | ELEMENTAR

Portal pengajuan artikel dan dashboard redaksi berbasis **React.js (JSX)**, **Tailwind CSS v3**, **Framer Motion**, dan **Lucide React**, terintegrasi dengan **Google Apps Script**, **Google Sheet**, dan **Google Drive**, siap di-push ke GitHub dan di-deploy di **Cloudflare**.

## Akses Halaman
- **Form Pengajuan User**: `/` *(header bersih tanpa tombol/link menuju halaman admin)*
- **Dashboard Admin / Verifikator**: `/admin`, `/?page=admin`, atau `/#/admin` *(diakses langsung lewat URL)*

## Fitur Utama Versi Terbaru
1. **Multi-Role (`Superadmin` & `Verifikator`)**:
   - **Superadmin Utama** dapat login tanpa username (atau dengan username `superadmin`) memakai master password yang diatur via menu Spreadsheet **Sistem ELEMENTAR > Atur / Ganti Password Superadmin**.
   - **Superadmin** dapat membuat, mengaktifkan/menonaktifkan, mengubah role, mereset password, dan menghapus akun pada tab **Kelola Pengguna** (tersimpan aman ter-hash di sheet `Akun Pengguna`).
   - **Verifikator** hanya dapat mengakses tab **Verifikasi & Pengajuan** untuk memverifikasi pembayaran dan mengantrikan penerbitan dokumen.
2. **Verifikasi Cepat & Proses Otomatis di Latar Belakang**:
   - Verifikator/Admin cukup memilih dokumen (`Invoice`, `Kuitansi`, `LoA`), mengisi data publikasi (jika menerbitkan LoA), lalu menekan **Verifikasi & Simpan (Proses Otomatis)**.
   - Status langsung tersimpan (`Menunggu Proses`) dalam ~1–2 detik, sementara pembuatan PDF & pengiriman email dijalankan otomatis melalui **time-based trigger** Google Apps Script. Tabel dashboard melakukan *auto-refresh* setiap 5 detik sampai status berubah menjadi terbit & terkirim.
3. **Konfigurasi Dinamis (`Template dan Simpan Data`) & Scanner Mail Merge**:
   - Struktur sheet dimigrasi aman menjadi 8 kolom berbasis `Kode Key` (`TEMPLATE_LOA`, `FOLDER_LOA`, dst.) tanpa menghapus URL/link yang sudah berjalan.
   - Superadmin dapat memperbarui template via **link Google Docs** maupun **upload file Word (`.docx`/`.doc`)** (otomatis dikonversi ke Google Docs via Drive API v3), membuat folder Google Drive baru, menambah parameter kustom, serta memindai placeholder `{{...}}` yang terbaca di header, body, dan footer dokumen.
   - Pembacaan kolom di seluruh sheet (`Form LoA dan Invoice`, `Data Nomor Surat`, `Nama Penulis`, `Template Email`, `Akun Pengguna`) bersifat dinamis mengikuti nama header; kolom tambahan pada `Form LoA dan Invoice` otomatis tersedia sebagai placeholder `{{Nama Kolom}}`.

## 1. Perbarui `Code.gs` & Jalankan Setup di Google Apps Script

1. Buka editor Google Apps Script (`Code.gs`), lalu ganti seluruh isinya dengan [`appscript/Code.gs`](appscript/Code.gs) terbaru.
2. Pastikan pada panel kiri **Services** di Apps Script, **Drive API (v3)** sudah ditambahkan/aktif (diperlukan untuk konversi upload `.docx` menjadi Google Docs).
3. Jalankan fungsi `setupLoASystem()` satu kali dari editor Apps Script (atau dari Spreadsheet melalui menu **Sistem ELEMENTAR > 3. Setup / Perbarui Sistem (Mode Dinamis)**) agar sheet `Template dan Simpan Data` bermigrasi aman dan sheet `Akun Pengguna` terbentuk.
4. Klik **Deploy > Manage deployments > ikon Edit > Version: New version > Deploy**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` *(Siapa saja, tanpa wajib login Google)*

## 2. Jalankan Secara Lokal

```bash
npm install
npm run dev
```

## 3. Push ke GitHub & Deploy ke Cloudflare

```bash
git add .
git commit -m "Upgrade RBAC Superadmin/Verifikator, verifikasi otomatis & template dinamis"
git push -u origin main
```

Di Cloudflare Dashboard (**Workers & Pages > Create > Connect to Git**):
- **Build command**: `npm run build`
- **Deploy command**: `npx wrangler deploy` *(Workers)* atau **Build output directory**: `dist` *(Pages — sudah dilengkapi `public/_redirects` agar `/admin` tidak 404)*
- **Environment variables (opsional)**: `VITE_GAS_WEB_APP_URL` = URL `/exec` Anda
