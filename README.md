# Portal LoA & Invoice | ELEMENTAR

Portal web berbasis **React.js (JSX)**, **Tailwind CSS v3**, **Framer Motion**, dan **Lucide React** yang terintegrasi dengan **Google Apps Script**, **Google Sheet**, dan **Google Drive**, siap di-push ke GitHub dan di-deploy di **Cloudflare**.

## Struktur Folder

- `src/pages/UserSubmissionPage.jsx` — Form pengajuan bukti pembayaran & hak cipta (`/`)
- `src/pages/AdminDashboardPage.jsx` — Dashboard admin redaksi (`/admin` atau `?page=admin`)
- `src/components/common/` — Komponen reusable (`PortalHeader`, `HeroBanner`, `StatusAlert`, `ProgressOverlay`, `PortalFooter`)
- `src/components/user/` — Komponen form user (`StepIndicator`, `AuthorListInput`, `FileUploadCard`, `ReviewCard`, `ReviewPreviewModal`, `SuccessCard`)
- `src/components/admin/` — Komponen dashboard admin (`AdminLoginCard`, `StatCard`, `StatusPill`, `SubmissionsTable`, `AdminEditorModal`, `DrivePreviewModal`)
- `src/config/api.js` — Konfigurasi URL Web App Google Apps Script & helper `callGas`
- `appscript/doPost.gs` — Handler `doPost(e)` untuk project Google Apps Script
- `wrangler.jsonc` — Konfigurasi Cloudflare Workers Static Assets (SPA routing)

## 1. Pastikan Backend Google Apps Script Mendukung `doPost(e)`

Pada project Google Apps Script Anda, tambahkan isi file [`appscript/doPost.gs`](appscript/doPost.gs) sebagai file script baru (atau gabungkan di `Code.gs`), lalu deploy ulang:

1. **Deploy > Manage deployments > ikon Edit > Version: New version > Deploy**
2. Pastikan **Execute as: Me** dan **Who has access: Anyone**

## 2. Jalankan Secara Lokal

```bash
npm install
npm run dev
```

Opsional: salin `.env.example` menjadi `.env` jika ingin mengganti `VITE_GAS_WEB_APP_URL`.

## 3. Deploy ke Cloudflare (via GitHub)

1. Push folder `portal-loa` ke repository GitHub Anda.
2. Di Cloudflare Dashboard (**Workers & Pages > Create > Connect to Git**):
   - **Root directory**: `portal-loa` (jika berada di subfolder repo) atau `/` (jika repo berisi isi folder ini langsung)
   - **Build command**: `npm run build`
   - **Deploy command / Output directory**: `npx wrangler deploy` (menggunakan `wrangler.jsonc` dengan aset `./dist` dan `single-page-application` routing)
3. Setelah deploy, halaman user tersedia di `/` dan dashboard admin tersedia di `/admin`.
