import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  HardDrive,
  Cloud,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getWitaDateString } from '../utils/format';

export default function SettingsPage() {
  const { isCloudMode, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const handleExportBackup = () => {
    if (isCloudMode) {
      showToast('Backup JSON lokal hanya berlaku pada Mode Lokal.', 'info');
      return;
    }
    const backup = db.exportBackupJson();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `kasilaku-backup-${getWitaDateString()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh!');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      db.importBackupJson(parsed);
      await refreshProfile();
      showToast('Backup JSON berhasil diimpor! Semua data lokal diperbarui.');
    } catch (err) {
      showToast(err.message || 'Gagal mengimpor file backup JSON.', 'error');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset Data Demo akan mengembalikan seluruh bahan baku, pembelian, resep bertingkat, produksi, biaya operasional, dan transaksi lokal ke data contoh awal. Lanjutkan?'
      )
    ) {
      return;
    }
    db.resetLocalDemoData();
    await refreshProfile();
    showToast('Data demo lokal berhasil di-reset ke kondisi awal!');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Pengaturan & Data Lokal
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Kelola status koneksi database, backup/restore JSON lokal, dan reset data demo
        </p>
      </div>

      {/* Mode Status Card */}
      <div className="boutique-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
              isCloudMode
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300'
            }`}
          >
            {isCloudMode ? (
              <Cloud className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <HardDrive className="w-5 h-5" strokeWidth={1.75} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isCloudMode
                  ? 'Mode Cloud (Supabase Aktif)'
                  : 'Mode Lokal (LocalStorage Browser)'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  isCloudMode
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300'
                }`}
              >
                {isCloudMode ? 'Cloud' : 'Local-First'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isCloudMode
                ? 'Seluruh transaksi, stok, pembelian, dan akun tersimpan sinkron di PostgreSQL Supabase.'
                : 'Aplikasi berjalan 100% lokal di browser tanpa koneksi Supabase. Cocok untuk uji coba cepat di localhost.'}
            </p>
          </div>
        </div>
      </div>

      {!isCloudMode ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="boutique-card p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Export & Import Backup JSON
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Simpan cadangan seluruh data lokal (bahan baku, nota pembelian, adonan dasar, varian, paket, biaya operasional, dan transaksi) ke file <code>.json</code>.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="boutique-btn-primary rounded-full px-4 h-10 text-xs"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} />
                Export JSON
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="boutique-btn-secondary rounded-full px-4 h-10 text-xs"
              >
                <Upload className="w-4 h-4" strokeWidth={1.75} />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
          </div>

          <div className="boutique-card p-5 space-y-4 border-rose-200/80 dark:border-rose-900/60">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-300">
              <AlertTriangle className="w-5 h-5" strokeWidth={1.75} />
              <h3 className="text-base font-bold">Reset Data Demo Lokal</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Kembalikan seluruh data lokal ke contoh awal (Adonan Cookies Dasar, Kopi Susu Base, 4 Varian, Paket Ngopi Santai, Pembelian, & Biaya Operasional).
            </p>
            <button
              type="button"
              onClick={handleResetDemo}
              className="h-10 inline-flex items-center gap-2 px-4 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              Reset Data Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-5 flex items-start gap-3 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div>
            <p className="font-bold">Database Cloud Terhubung</p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
              Data dikelola langsung di Supabase. Untuk mengekspor laporan, gunakan fitur Export CSV di halaman Laporan Lengkap.
            </p>
          </div>
        </div>
      )}

      <div className="boutique-card p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Cara Beralih ke Mode Cloud (Supabase & Netlify)
        </h3>
        <ol className="list-decimal list-inside text-xs sm:text-sm text-slate-500 dark:text-slate-400 space-y-1.5">
          <li>
            Jalankan file SQL{' '}
            <code className="px-1.5 py-0.5 bg-sky-50 dark:bg-slate-700 text-sky-700 dark:text-sky-300 rounded font-mono text-xs">
              supabase/schema.sql
            </code>{' '}
            pada SQL Editor proyek Supabase Anda.
          </li>
          <li>
            Isi{' '}
            <code className="px-1.5 py-0.5 bg-sky-50 dark:bg-slate-700 text-sky-700 dark:text-sky-300 rounded font-mono text-xs">
              VITE_SUPABASE_URL
            </code>{' '}
            dan{' '}
            <code className="px-1.5 py-0.5 bg-sky-50 dark:bg-slate-700 text-sky-700 dark:text-sky-300 rounded font-mono text-xs">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            di file <code className="font-mono text-xs">.env</code> (atau Environment Variables Netlify).
          </li>
          <li>
            Restart server / redeploy — adapter{' '}
            <code className="font-mono text-xs">src/services/db.js</code> akan otomatis beralih dari Mode Lokal ke Supabase Cloud.
          </li>
        </ol>
      </div>
    </div>
  );
}
