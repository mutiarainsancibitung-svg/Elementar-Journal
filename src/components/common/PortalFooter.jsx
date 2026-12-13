import React from 'react';

export default function PortalFooter({ isAdmin = false }) {
  return (
    <footer className="pt-3 text-center text-[11px] leading-relaxed text-slate-500">
      {isAdmin ? (
        <span>ELEMENTAR &middot; Jurnal Pendidikan Dasar &middot; Sistem Administrasi Redaksi</span>
      ) : (
        <>
          <strong className="font-bold text-slate-600">
            ELEMENTAR &middot; Jurnal Pendidikan Dasar
          </strong>
          <br />
          Pendidikan Guru Madrasah Ibtidaiyah - Fakultas Ilmu Tarbiyah dan Keguruan
          <br />
          UIN Syarif Hidayatullah Jakarta &middot; &copy; 2026
        </>
      )}
    </footer>
  );
}
