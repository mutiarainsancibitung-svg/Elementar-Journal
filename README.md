# Portal LoA & Invoice | ELEMENTAR

Portal pengajuan artikel dan dashboard admin redaksi berbasis **React.js (JSX)**, **Tailwind CSS v3**, **Framer Motion**, dan **Lucide React**, terintegrasi dengan **Google Apps Script**, **Google Sheet**, dan **Google Drive**, siap di-push ke GitHub dan di-deploy di **Cloudflare**.

## Akses Halaman
- **Form Pengajuan User**: `/` *(header bersih tanpa tombol/link menuju halaman admin)*
- **Dashboard Admin**: `/admin`, `/?page=admin`, atau `/#/admin` *(diakses langsung lewat URL)*

## 1. Perbarui `Code.gs` di Google Apps Script

File [`appscript/Code.gs`](appscript/Code.gs) sudah digabungkan dengan `doPost(e)` + `jsonResponse_`.

1. Buka editor Google Apps Script Anda (`Code.gs`), lalu ganti isinya dengan [`appscript/Code.gs`](appscript/Code.gs) terbaru (jika sebelumnya sempat membuat file `doPost.gs` di editor Apps Script, hapus agar tidak ganda).
2. Klik **Deploy > Manage deployments > ikon Edit > Version: New version > Deploy**.
3. Pastikan:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` *(Siapa saja, tanpa wajib login Google)*

## 2. Jalankan Secara Lokal

```bash
npm install
npm run dev
```

## 3. Deploy ke Cloudflare (via GitHub)

1. Push perubahan ke repository GitHub Anda (`git add . && git commit -m "Add favicon and fix admin route" && git push`).
2. Di Cloudflare Dashboard (**Workers & Pages > Create > Connect to Git**):
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy` *(Workers)* atau **Build output directory**: `dist` *(Pages — sudah dilengkapi `public/_redirects` agar `/admin` tidak 404)*
   - **Environment variables (opsional)**: `VITE_GAS_WEB_APP_URL` = URL `/exec` Anda
