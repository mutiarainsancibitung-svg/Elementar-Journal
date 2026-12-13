import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  HardDriveDownload,
  Menu,
  Palette,
  Receipt,
  Settings2,
  ShieldCheck,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  callGas,
  DEFAULT_BRANDING,
  makeProgressId
} from '../config/api';
import HeroBanner from '../components/common/HeroBanner';
import ProgressOverlay from '../components/common/ProgressOverlay';
import AdminEditorModal from '../components/admin/AdminEditorModal';
import AdminLoginCard from '../components/admin/AdminLoginCard';
import BackupRestorePanel from '../components/admin/BackupRestorePanel';
import BrandingSettingsPanel from '../components/admin/BrandingSettingsPanel';
import DrivePreviewModal from '../components/admin/DrivePreviewModal';
import StatCard from '../components/admin/StatCard';
import SubmissionsTable from '../components/admin/SubmissionsTable';
import SystemSettingsPanel from '../components/admin/SystemSettingsPanel';
import UsersManagementPanel from '../components/admin/UsersManagementPanel';

const BULK_STEPS = [
  '01 · Menerbitkan dan mengirim Invoice',
  '02 · Menerbitkan dan mengirim Kuitansi',
  '03 · Verifikasi dan menerbitkan LoA'
];

export default function AdminDashboardPage({
  token,
  currentUser,
  branding = DEFAULT_BRANDING,
  onAuthChange,
  onBrandingUpdated
}) {
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('submissions');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState({
    total: 0,
    waiting: 0,
    accepted: 0,
    loaIssued: 0,
    invoiceIssued: 0,
    receiptIssued: 0
  });
  const [records, setRecords] = useState([]);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [hasQueued, setHasQueued] = useState(false);
  const [loadingTable, setLoadingTable] = useState(false);
  const [tableError, setTableError] = useState('');
  const [searchText, setSearchText] = useState('');

  const [selected, setSelected] = useState(null);
  const [editorBusy, setEditorBusy] = useState(false);
  const [editorFeedback, setEditorFeedback] = useState(null);
  const [docPreview, setDocPreview] = useState(null);

  const [processOverlay, setProcessOverlay] = useState({
    open: false,
    title: '',
    message: '',
    percent: 4,
    statusLabel: 'Sedang diproses',
    done: false,
    success: true,
    steps: [],
    activeStage: 0
  });

  const pollTimerRef = useRef(null);
  const pollBusyRef = useRef(false);
  const searchDebounceRef = useRef(null);
  const queueRefreshTimerRef = useRef(null);

  const isSuperadmin = currentUser?.role === 'Superadmin';

  function stopPolling() {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollBusyRef.current = false;
  }

  useEffect(() => {
    return () => {
      stopPolling();
      if (queueRefreshTimerRef.current) clearTimeout(queueRefreshTimerRef.current);
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const handleLogout = useCallback(() => {
    const oldToken = token;
    stopPolling();
    if (queueRefreshTimerRef.current) clearTimeout(queueRefreshTimerRef.current);
    setSelected(null);
    setDocPreview(null);
    setEditorFeedback(null);
    setActiveTab('submissions');
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
    onAuthChange('', null);
    if (oldToken) {
      callGas('adminLogout', { token: oldToken }).catch(() => {});
    }
  }, [token, onAuthChange]);

  const loadDashboard = useCallback(
    async (query = searchText, silent = false) => {
      if (!token) return;
      if (!silent) setLoadingTable(true);
      setTableError('');
      try {
        const res = await callGas('adminGetDashboard', {
          token,
          searchText: query
        });
        if (res.currentUser) {
          sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(res.currentUser));
          onAuthChange(token, res.currentUser);
        }
        if (res.branding && onBrandingUpdated) {
          onBrandingUpdated(res.branding);
        }
        setStats(res.stats || {});
        const nextRecords = res.records || [];
        setRecords(nextRecords);
        setTotalFiltered(res.totalFiltered || 0);
        setHasQueued(Boolean(res.hasQueued));
        setSelected((prev) => {
          if (!prev) return null;
          return (
            nextRecords.find((item) => item.registration === prev.registration) ||
            prev
          );
        });
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        if (msg.toLowerCase().includes('sesi admin')) {
          handleLogout();
        } else if (!silent) {
          setTableError(msg);
        }
      } finally {
        if (!silent) setLoadingTable(false);
      }
    },
    [token, searchText, handleLogout, onAuthChange, onBrandingUpdated]
  );

  useEffect(() => {
    if (token) {
      loadDashboard('', false);
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (queueRefreshTimerRef.current) {
      clearTimeout(queueRefreshTimerRef.current);
      queueRefreshTimerRef.current = null;
    }
    if (!token || !hasQueued || activeTab !== 'submissions') return undefined;
    queueRefreshTimerRef.current = setTimeout(() => {
      loadDashboard(searchText, true);
    }, 5000);
    return () => {
      if (queueRefreshTimerRef.current) clearTimeout(queueRefreshTimerRef.current);
    };
  }, [token, hasQueued, activeTab, searchText, loadDashboard]);

  function handleSearchChange(val) {
    setSearchText(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      loadDashboard(val, false);
    }, 280);
  }

  async function handleLogin({ username, password }) {
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await callGas('adminLogin', { username, password });
      const userObj = res.user || null;
      sessionStorage.setItem(ADMIN_TOKEN_KEY, res.token);
      if (userObj) {
        sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(userObj));
      } else {
        sessionStorage.removeItem(ADMIN_USER_KEY);
      }
      setActiveTab('submissions');
      onAuthChange(res.token, userObj);
      return true;
    } catch (err) {
      setLoginError(err && err.message ? err.message : String(err));
      return false;
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleQueueVerification(actions, updates) {
    if (!selected) return;
    const targetReg = selected.registration;
    setEditorBusy(true);
    setEditorFeedback(null);
    try {
      const res = await callGas('adminQueueVerification', {
        token,
        registration: targetReg,
        actions,
        updates
      });
      setEditorFeedback({
        type: 'ok',
        text:
          res?.message ||
          'Verifikasi tersimpan. Pembuatan PDF dan email sedang diproses di latar belakang.'
      });
      await loadDashboard(searchText, true);

      if (res?.queued) {
        // Jalankan langsung secara senyap di latar belakang agar secepat mode sinkron tanpa overlay proses
        callGas('adminProcessQueueRow', {
          token,
          registration: targetReg
        })
          .then((bgRes) => {
            loadDashboard(searchText, true);
            if (bgRes && Array.isArray(bgRes.errors) && bgRes.errors.length > 0) {
              setEditorFeedback({ type: 'error', text: bgRes.errors.join(' | ') });
            }
          })
          .catch((bgErr) => {
            loadDashboard(searchText, true);
            const errMsg = bgErr && bgErr.message ? bgErr.message : String(bgErr || '');
            if (errMsg) setEditorFeedback({ type: 'error', text: errMsg });
          });
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setEditorFeedback({ type: 'error', text: msg });
    } finally {
      setEditorBusy(false);
    }
  }

  function pollAdminProgress(progressId) {
    if (!progressId || pollBusyRef.current) return;
    pollBusyRef.current = true;
    callGas('adminGetProcessProgress', { token, progressId })
      .then((data) => {
        pollBusyRef.current = false;
        if (data) {
          setProcessOverlay((prev) => ({
            ...prev,
            message: data.message || prev.message,
            percent: Math.max(3, Math.min(100, Number(data.percent) || prev.percent)),
            statusLabel: data.done
              ? data.success
                ? 'Selesai'
                : 'Ada kendala'
              : 'Sedang diproses',
            activeStage: Number(data.stage) || prev.activeStage
          }));
        }
        if (data && data.done) {
          stopPolling();
          return;
        }
        pollTimerRef.current = setTimeout(() => pollAdminProgress(progressId), 900);
      })
      .catch(() => {
        pollBusyRef.current = false;
        pollTimerRef.current = setTimeout(() => pollAdminProgress(progressId), 1000);
      });
  }

  async function executeAdminAction({ title, description, steps = [], action, params }) {
    if (!selected) return;
    const progressId = makeProgressId('adm');
    setEditorBusy(true);
    setEditorFeedback(null);
    setProcessOverlay({
      open: true,
      title,
      message: description,
      percent: 4,
      statusLabel: 'Sedang diproses',
      done: false,
      success: true,
      steps,
      activeStage: 0
    });

    pollAdminProgress(progressId);

    try {
      const res = await callGas(action, {
        token,
        registration: selected.registration,
        ...params,
        progressId
      });
      stopPolling();

      const ok = action === 'adminExecuteAll' ? Boolean(res && res.success) : true;
      const msg = (res && res.message) || 'Proses berhasil diselesaikan.';

      setProcessOverlay((prev) => ({
        ...prev,
        message: msg,
        percent: 100,
        statusLabel: ok ? 'Selesai' : 'Gagal',
        done: true,
        success: ok
      }));

      setEditorFeedback({ type: ok ? 'ok' : 'error', text: msg });
      await loadDashboard(searchText, false);

      setTimeout(() => {
        setProcessOverlay((prev) => ({ ...prev, open: false }));
      }, 950);
    } catch (err) {
      stopPolling();
      const msg = err && err.message ? err.message : String(err);
      setProcessOverlay((prev) => ({
        ...prev,
        message: msg,
        percent: 100,
        statusLabel: 'Gagal',
        done: true,
        success: false
      }));
      setEditorFeedback({ type: 'error', text: msg });
      await loadDashboard(searchText, false);

      setTimeout(() => {
        setProcessOverlay((prev) => ({ ...prev, open: false }));
      }, 950);
    } finally {
      setEditorBusy(false);
    }
  }

  const sidebarItems = [
    {
      id: 'submissions',
      label: 'Verifikasi & Pengajuan',
      Icon: FileText,
      badge: stats.waiting > 0 ? stats.waiting : null,
      superadminOnly: false
    },
    {
      id: 'users',
      label: 'Kelola Pengguna',
      Icon: Users,
      superadminOnly: true
    },
    {
      id: 'settings',
      label: 'Template & Folder',
      Icon: Settings2,
      superadminOnly: true
    },
    {
      id: 'branding',
      label: 'Branding & Tema',
      Icon: Palette,
      superadminOnly: true
    },
    {
      id: 'backup',
      label: 'Backup & Restore',
      Icon: HardDriveDownload,
      superadminOnly: true
    }
  ].filter((item) => !item.superadminOnly || isSuperadmin);

  const activeMenuItem = sidebarItems.find((i) => i.id === activeTab) || sidebarItems[0];

  const handleSelectMenu = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="space-y-5">
      <HeroBanner
        eyebrow={`${branding?.journalName || 'ELEMENTAR'} · ${branding?.journalSubtitle || 'Jurnal Pendidikan Dasar'}`}
        title={isSuperadmin ? 'Dashboard Superadmin Redaksi' : 'Dashboard Verifikator & Redaksi'}
        description="Kelola verifikasi pembayaran, penerbitan otomatis LoA, Invoice, Kuitansi, akun verifikator, identitas tema, template surat, dan backup database."
      />

      {!token ? (
        <AdminLoginCard
          onLogin={handleLogin}
          loading={loginLoading}
          errorMessage={loginError}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr] lg:items-start"
        >
          {/* Mobile Menu Toggle */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-soft lg:hidden">
            <div className="flex items-center gap-2 text-xs font-extrabold text-elementar-navy">
              {activeMenuItem && <activeMenuItem.Icon className="h-4 w-4 text-elementar-blue" />}
              <span>{activeMenuItem?.label || 'Menu Dashboard'}</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-elementar-navy"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>{mobileMenuOpen ? 'Tutup' : 'Menu'}</span>
            </button>
          </div>

          {/* Sidebar Navigasi */}
          <aside
            className={`${
              mobileMenuOpen ? 'block' : 'hidden'
            } space-y-4 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-soft lg:sticky lg:top-6 lg:block`}
          >
            {currentUser && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elementar-navy text-white">
                    {isSuperadmin ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <UserCheck className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-elementar-navy">
                      {currentUser.name || currentUser.username}
                    </div>
                    <div className="truncate text-[10px] font-bold text-elementar-teal">
                      {currentUser.role}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <nav aria-label="Menu Sidebar Dashboard" className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Navigasi Portal
              </div>
              {sidebarItems.map((item) => {
                const isActive = activeTab === item.id;
                const IconComp = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMenu(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition ${
                      isActive
                        ? 'bg-gradient-to-r from-elementar-navy to-elementar-blue text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-elementar-navy'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <IconComp className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== null && (
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-black ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Konten Utama */}
          <div className="min-w-0 space-y-5">
            {activeTab === 'submissions' && (
              <>
                {hasQueued && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-semibold text-amber-900 shadow-sm">
                    <Clock className="h-4 w-4 shrink-0 animate-spin text-amber-700" />
                    <span>
                      Ada dokumen berstatus <strong>Menunggu Proses</strong>. PDF dan pengiriman email sedang diproses otomatis; tabel diperbarui setiap 5 detik.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                  <StatCard
                    label="Total Pengajuan"
                    value={stats.total}
                    Icon={FileText}
                    tintClass="bg-blue-50 text-elementar-blue"
                  />
                  <StatCard
                    label="Menunggu Verifikasi"
                    value={stats.waiting}
                    Icon={Clock}
                    tintClass="bg-amber-50 text-amber-700"
                  />
                  <StatCard
                    label="Diterima"
                    value={stats.accepted}
                    Icon={CheckCircle2}
                    tintClass="bg-emerald-50 text-emerald-700"
                  />
                  <StatCard
                    label="LoA Terbit"
                    value={stats.loaIssued}
                    Icon={Award}
                    tintClass="bg-cyan-50 text-elementar-teal"
                  />
                  <StatCard
                    label="Invoice Terbit"
                    value={stats.invoiceIssued}
                    Icon={FileCheck}
                    tintClass="bg-violet-50 text-violet-700"
                  />
                  <StatCard
                    label="Kuitansi Terbit"
                    value={stats.receiptIssued}
                    Icon={Receipt}
                    tintClass="bg-cyan-50 text-elementar-teal"
                  />
                </div>

                <SubmissionsTable
                  records={records}
                  totalFiltered={totalFiltered}
                  loading={loadingTable}
                  errorMessage={tableError}
                  searchText={searchText}
                  onSearchChange={handleSearchChange}
                  onRefresh={() => loadDashboard(searchText, false)}
                  onManage={(record) => {
                    setEditorFeedback(null);
                    setSelected(record);
                  }}
                />
              </>
            )}

            {isSuperadmin && activeTab === 'users' && (
              <UsersManagementPanel token={token} journalName={branding?.journalName} />
            )}
            {isSuperadmin && activeTab === 'settings' && <SystemSettingsPanel token={token} />}
            {isSuperadmin && activeTab === 'branding' && (
              <BrandingSettingsPanel
                token={token}
                branding={branding}
                onBrandingUpdated={onBrandingUpdated}
              />
            )}
            {isSuperadmin && activeTab === 'backup' && (
              <BackupRestorePanel
                token={token}
                onRestored={(restoredBranding) => {
                  if (restoredBranding && onBrandingUpdated) {
                    onBrandingUpdated(restoredBranding);
                  }
                  loadDashboard('', false);
                }}
              />
            )}
          </div>
        </motion.div>
      )}

      <AdminEditorModal
        record={selected}
        busy={editorBusy}
        feedback={editorFeedback}
        onClose={() => {
          setSelected(null);
          setEditorFeedback(null);
        }}
        onPreviewDoc={(doc) => setDocPreview(doc)}
        onQueueVerification={handleQueueVerification}
        onExecuteAll={(updates) =>
          executeAdminAction({
            title: 'Eksekusi Semua Proses',
            description:
              'Sistem akan menjalankan Invoice, kemudian Kuitansi, lalu LoA secara langsung.',
            steps: BULK_STEPS,
            action: 'adminExecuteAll',
            params: { updates }
          })
        }
      />

      <DrivePreviewModal
        docPreview={docPreview}
        onClose={() => setDocPreview(null)}
      />

      <ProgressOverlay
        open={processOverlay.open}
        title={processOverlay.title}
        message={processOverlay.message}
        percent={processOverlay.percent}
        statusLabel={processOverlay.statusLabel}
        done={processOverlay.done}
        success={processOverlay.success}
        steps={processOverlay.steps}
        activeStage={processOverlay.activeStage}
      />
    </div>
  );
}
