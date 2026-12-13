import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Receipt
} from 'lucide-react';
import { ADMIN_TOKEN_KEY, callGas, makeProgressId } from '../config/api';
import HeroBanner from '../components/common/HeroBanner';
import ProgressOverlay from '../components/common/ProgressOverlay';
import AdminEditorModal from '../components/admin/AdminEditorModal';
import AdminLoginCard from '../components/admin/AdminLoginCard';
import DrivePreviewModal from '../components/admin/DrivePreviewModal';
import StatCard from '../components/admin/StatCard';
import SubmissionsTable from '../components/admin/SubmissionsTable';

const BULK_STEPS = [
  '01 · Menerbitkan dan mengirim Invoice',
  '02 · Menerbitkan dan mengirim Kuitansi',
  '03 · Verifikasi dan menerbitkan LoA'
];

export default function AdminDashboardPage({ token, onTokenChange }) {
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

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

  function stopPolling() {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollBusyRef.current = false;
  }

  useEffect(() => () => stopPolling(), []);

  const handleLogout = useCallback(() => {
    const oldToken = token;
    stopPolling();
    setSelected(null);
    setDocPreview(null);
    setEditorFeedback(null);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    onTokenChange('');
    if (oldToken) {
      callGas('adminLogout', { token: oldToken }).catch(() => {});
    }
  }, [token, onTokenChange]);

  const loadDashboard = useCallback(
    async (query = searchText) => {
      if (!token) return;
      setLoadingTable(true);
      setTableError('');
      try {
        const res = await callGas('adminGetDashboard', {
          token,
          searchText: query
        });
        setStats(res.stats || {});
        const nextRecords = res.records || [];
        setRecords(nextRecords);
        setTotalFiltered(res.totalFiltered || 0);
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
        } else {
          setTableError(msg);
        }
      } finally {
        setLoadingTable(false);
      }
    },
    [token, searchText, handleLogout]
  );

  useEffect(() => {
    if (token) {
      loadDashboard('');
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSearchChange(val) {
    setSearchText(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      loadDashboard(val);
    }, 280);
  }

  async function handleLogin(password) {
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await callGas('adminLogin', { password });
      sessionStorage.setItem(ADMIN_TOKEN_KEY, res.token);
      onTokenChange(res.token);
      return true;
    } catch (err) {
      setLoginError(err && err.message ? err.message : String(err));
      return false;
    } finally {
      setLoginLoading(false);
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
      await loadDashboard();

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
      await loadDashboard();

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
        title="Dashboard Admin Redaksi"
        description="Kelola pengajuan artikel, verifikasi dokumen, data publikasi, penerbitan LoA, Invoice, dan Kuitansi."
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
            onRefresh={() => loadDashboard()}
            onManage={(record) => {
              setEditorFeedback(null);
              setSelected(record);
            }}
          />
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
        onIssueLoA={(updates) =>
          executeAdminAction({
            title: 'Verifikasi dan Penerbitan LoA',
            description:
              'Memvalidasi data publikasi, membuat PDF LoA, dan mengirim email.',
            action: 'adminIssueLoA',
            params: { updates }
          })
        }
        onSendInvoice={() =>
          executeAdminAction({
            title: 'Penerbitan dan Pengiriman Invoice',
            description:
              'Membuat PDF Invoice, memperbarui database, dan mengirim email.',
            action: 'adminSendInvoice',
            params: {}
          })
        }
        onSendReceipt={() =>
          executeAdminAction({
            title: 'Penerbitan dan Pengiriman Kuitansi',
            description:
              'Membuat PDF Kuitansi, memperbarui database, dan mengirim email.',
            action: 'adminSendReceipt',
            params: {}
          })
        }
        onExecuteAll={(updates) =>
          executeAdminAction({
            title: 'Eksekusi Semua Proses',
            description:
              'Sistem akan menjalankan Invoice, kemudian Kuitansi, lalu LoA.',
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
