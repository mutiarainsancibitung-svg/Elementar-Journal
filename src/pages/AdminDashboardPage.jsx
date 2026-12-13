import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Receipt,
  Settings2,
  ShieldCheck,
  Users
} from 'lucide-react';
import { ADMIN_TOKEN_KEY, ADMIN_USER_KEY, callGas, makeProgressId } from '../config/api';
import HeroBanner from '../components/common/HeroBanner';
import ProgressOverlay from '../components/common/ProgressOverlay';
import AdminEditorModal from '../components/admin/AdminEditorModal';
import AdminLoginCard from '../components/admin/AdminLoginCard';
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

export default function AdminDashboardPage({ token, currentUser, onAuthChange }) {
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('submissions');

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
    [token, searchText, handleLogout, onAuthChange]
  );

  useEffect(() => {
    if (token) {
      loadDashboard('', false);
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh status saat ada antrian background PDF & Email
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
    setEditorBusy(true);
    setEditorFeedback(null);
    try {
      const res = await callGas('adminQueueVerification', {
        token,
        registration: selected.registration,
        actions,
        updates
      });
      setEditorFeedback({
        type: 'ok',
        text:
          res?.message ||
          'Verifikasi tersimpan. Pembuatan PDF dan email berjalan otomatis di latar belakang.'
      });
      await loadDashboard(searchText, true);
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

  return (
    <div className="space-y-5">
      <HeroBanner
        eyebrow="EDITORIAL & PUBLICATION MANAGEMENT"
        title={isSuperadmin ? 'Dashboard Superadmin Redaksi' : 'Dashboard Verifikator & Redaksi'}
        description="Kelola verifikasi pembayaran, penerbitan otomatis LoA, Invoice, Kuitansi, akun verifikator, serta konfigurasi dinamis template dan folder Drive."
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
          className="space-y-5"
        >
          {/* Navigasi Tab Role-Based */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-soft">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('submissions')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  activeTab === 'submissions'
                    ? 'bg-elementar-navy text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Verifikasi &amp; Pengajuan</span>
              </button>

              {isSuperadmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      activeTab === 'users'
                        ? 'bg-elementar-navy text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    <span>Kelola Pengguna</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      activeTab === 'settings'
                        ? 'bg-elementar-navy text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Settings2 className="h-4 w-4" />
                    <span>Template &amp; Folder</span>
                  </button>
                </>
              )}
            </div>

            {currentUser && (
              <div className="hidden items-center gap-1.5 px-3 text-[11px] font-bold text-slate-500 sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5 text-elementar-teal" />
                <span>
                  Masuk sebagai <b className="text-elementar-navy">{currentUser.name}</b> ({currentUser.role})
                </span>
              </div>
            )}
          </div>

          {activeTab === 'submissions' && (
            <>
              {hasQueued && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-semibold text-amber-900 shadow-sm">
                  <Clock className="h-4 w-4 shrink-0 animate-spin text-amber-700" />
                  <span>
                    Ada dokumen berstatus <strong>Menunggu Proses</strong>. PDF dan pengiriman email sedang diproses otomatis oleh Google Apps Script; tabel akan diperbarui otomatis setiap 5 detik.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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

          {isSuperadmin && activeTab === 'users' && <UsersManagementPanel token={token} />}
          {isSuperadmin && activeTab === 'settings' && <SystemSettingsPanel token={token} />}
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
