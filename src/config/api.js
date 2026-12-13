export const DEFAULT_GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbxTJYAePCKtix-T0G2h1vggUe-ymxm4qgHzqk9Z3hIIcg9dNcwTtKFIgZabEGUNYYvNTg/exec';

export const FALLBACK_LOGO_URL =
  'https://drive.google.com/thumbnail?id=1kolbVPanwZqs1vAMhFGR0fxwu1YsbFjb&sz=w320';

export const MAX_UPLOAD_BYTES = 1024 * 1024;
export const MAX_TEMPLATE_BYTES = 5 * 1024 * 1024;
export const ADMIN_TOKEN_KEY = 'elementar_admin_token';
export const ADMIN_USER_KEY = 'elementar_admin_user';

export const PUBLICATION_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export function getWebAppUrl() {
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_GAS_WEB_APP_URL || '').trim()
      : '';
  return fromEnv || DEFAULT_GAS_WEB_APP_URL;
}

/**
 * Memanggil endpoint Google Apps Script Web App menggunakan POST text/plain
 * agar kompatibel dengan CORS tanpa preflight OPTIONS.
 */
export async function callGas(action, params = {}) {
  const url = getWebAppUrl();
  if (!url) {
    throw new Error('URL Web App Google Apps Script belum dikonfigurasi.');
  }

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...params }),
      redirect: 'follow'
    });
  } catch {
    throw new Error(
      'Gagal terhubung ke server Google Apps Script (Failed to fetch). Pastikan Code.gs terbaru (yang sudah berisi doPost) telah di-deploy sebagai New version dengan akses "Anyone".'
    );
  }

  if (!res.ok) {
    throw new Error(`Permintaan ke server gagal (HTTP ${res.status}).`);
  }

  const rawText = await res.text();
  let json;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Respons server Apps Script bukan JSON valid. Pastikan backend Code.gs sudah memiliki fungsi doPost(e) dan di-deploy ulang.'
    );
  }

  if (!json || !json.ok) {
    throw new Error((json && json.error) || 'Terjadi kesalahan pada server.');
  }

  return json.data;
}

export function formatRupiahInput(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits ? `Rp ${Number(digits).toLocaleString('id-ID')}` : '';
}

export function makeProgressId(prefix = 'req') {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function fileToPayload(file, maxBytes = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('File wajib dipilih.'));
    if (file.size > maxBytes) {
      const limitLabel = maxBytes >= 1024 * 1024 ? `${Math.round(maxBytes / (1024 * 1024))} MB` : `${Math.round(maxBytes / 1024)} KB`;
      return reject(new Error(`${file.name} melebihi batas ${limitLabel}.`));
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64: result.split(',')[1] || ''
      });
    };
    reader.onerror = () => reject(new Error(`File ${file.name} gagal dibaca.`));
    reader.readAsDataURL(file);
  });
}

export function safeDriveUrl(value) {
  const s = String(value || '').trim();
  return /^https:\/\/drive\.google\.com\//i.test(s) ? s : '';
}

export function drivePreviewUrl(url) {
  const s = String(url || '');
  const match =
    s.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  return match ? `https://drive.google.com/file/d/${match[1]}/preview` : s;
}
