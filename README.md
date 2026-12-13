# Portal LoA & Invoice | ELEMENTAR

Portal pengajuan artikel dan dashboard redaksi berbasis **React.js (JSX)**, **Tailwind CSS v3**, **Framer Motion**, dan **Lucide React**, terintegrasi dengan **Google Apps Script**, **Google Sheet**, dan **Google Drive**, siap di-push ke GitHub dan di-deploy di **Cloudflare**.

## Akses Halaman
- **Form Pengajuan User**: `/` *(header bersih tanpa tombol/link menuju halaman admin)*
- **Dashboard Admin / Verifikator**: `/admin`, `/?page=admin`, atau `/#/admin` *(diakses langsung lewat URL)*

## Fitur Utama
1. **Multi-Role (`Superadmin` & `Verifikator`) + Sidebar Dashboard**:
   - **Superadmin** mengelola seluruh sistem melalui navigasi sidebar: `Verifikasi & Pengajuan`, `Kelola Pengguna`, `Template & Folder`, `Branding & Tema`, dan `Backup & Restore`.
   - **Verifikator** hanya melihat menu `Verifikasi & Pengajuan`.
2. **Verifikasi Cepat & Proses Otomatis di Latar Belakang**:
   - Verifikator cukup mencentang dokumen (`Invoice`, `Kuitansi`, `LoA`), mengisi data publikasi jika menerbitkan LoA, lalu menekan **Verifikasi & Simpan (Proses Otomatis)**.
   - Pembuatan PDF dan pengiriman email berjalan otomatis melalui trigger Google Apps Script; status pada dashboard diperbarui otomatis setiap 5 detik.
3. **Konfigurasi Dinamis, Branding & Tema Global**:
   - Struktur sheet `Template dan Simpan Data` berbasis `Kode Key` dinamis, mendukung edit link, upload file Word (`.docx`/`.doc` -> Google Docs), buat folder Drive, dan pemindaian placeholder Mail Merge `{{...}}`.
   - Tab **Branding & Tema** memungkinkan Superadmin mengubah **Nama Jurnal**, **Subjudul**, **Logo** (upload gambar atau URL/ID Drive), dan **Warna Tema**, yang otomatis berlaku ke seluruh portal React, favicon, email notifikasi, dan halaman verifikasi QR.
4. **Verifikasi QR Stateless (HMAC-SHA256)** & **Backup/Restore**:
   - Tautan QR menggunakan tanda tangan HMAC-SHA256 (`?v=loa.Elementar-001.<signature>`) sehingga tidak memenuhi kuota `ScriptProperties`, tetap kompatibel dengan QR lama.
   - Tab **Backup & Restore** memungkinkan ekspor/unduh JSON lengkap, duplikat Google Spreadsheet utuh di Drive, dan pemulihan sheet dengan snapshot pengaman otomatis sebelum restore.

## 1. Perbarui `Code.gs` & Jalankan Setup di Google Apps Script

1. Buka editor Google Apps Script (`Code.gs`), lalu ganti seluruh isinya dengan [`appscript/Code.gs`](appscript/Code.gs) terbaru.
2. Pastikan **Drive API (v3)** aktif di menu **Services** Apps Script.
3. Jalankan `setupLoASystem()` satu kali dari editor Apps Script (atau menu **Sistem ELEMENTAR > 3. Setup / Perbarui Sistem (Mode Dinamis)** di Spreadsheet).
4. Klik **Deploy > Manage deployments > ikon Edit > Version: New version > Deploy**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`

## 2. Jalankan & Push ke GitHub

```powershell
cd "D:\UIN JAKARTA\PGMI UIN JAKARTA\JURNAL ELEMENTAR\Contoh LoA\APLIKASI LoA\portal-loa"
npm install
npm run build
git add .
git commit -m "Update sidebar, show/hide password, branding tema, QR HMAC & backup restore"
git push -u origin main
```

Di Cloudflare Dashboard (**Workers & Pages > Create > Connect to Git**):
- **Build command**: `npm run build`
- **Deploy command**: `npx wrangler deploy` *(Workers)* atau **Build output directory**: `dist` *(Pages — dilengkapi `public/_redirects`)*
- **Environment variables (opsional)**: `VITE_GAS_WEB_APP_URL` = URL `/exec` Anda
