import { useCallback, useEffect, useState } from 'react';
import { Users, ShieldCheck, Loader2, RefreshCw } from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatDateTimeWita } from '../utils/format';

export default function UsersPage() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    try {
      const data = await db.getProfiles();
      setProfiles(data);
    } catch (err) {
      showToast(err.message || 'Gagal memuat daftar pengguna.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleRoleChange = async (targetProfile, newRole) => {
    if (targetProfile.id === user?.id && newRole !== 'admin') {
      if (
        !window.confirm(
          'Anda akan mengubah role akun Anda sendiri menjadi Kasir. Anda tidak akan bisa mengakses halaman Admin lagi. Lanjutkan?'
        )
      ) {
        return;
      }
    }

    setUpdatingId(targetProfile.id);
    try {
      await db.updateProfileRole(targetProfile.id, newRole);
      showToast(`Role "${targetProfile.full_name}" diubah menjadi ${newRole}.`);
      await loadProfiles();
      if (targetProfile.id === user?.id) {
        await refreshProfile();
      }
    } catch (err) {
      showToast(err.message || 'Gagal mengubah role pengguna.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Atur hak akses Admin (akses penuh) atau Kasir (POS & Riwayat Transaksi)
          </p>
        </div>
        <button
          onClick={loadProfiles}
          disabled={loading}
          className="boutique-btn-secondary self-start rounded-full h-10 px-4 text-xs"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          Refresh
        </button>
      </div>

      <div className="boutique-card p-4 bg-[#F8FBFF] dark:bg-[#131C31] text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
        </div>
        <div>
          <p className="font-bold">Cara menambah Kasir baru:</p>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Karyawan/kasir dapat mendaftar melalui halaman Login (&quot;Daftar di sini&quot;) pada Mode Cloud Supabase. Akun baru selain akun pertama otomatis berstatus <strong>kasir</strong>.
          </p>
        </div>
      </div>

      <div className="boutique-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
          </div>
        ) : profiles.length === 0 ? (
          <div className="text-center py-14 px-4">
            <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mx-auto mb-3">
              <Users className="w-7 h-7" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-bold">Belum Ada Pengguna</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FBFF] dark:bg-[#0B1120]/60 border-b border-blue-100 dark:border-[#1E3A8A] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3.5 px-5">Nama Lengkap</th>
                  <th className="py-3.5 px-4">Role Saat Ini</th>
                  <th className="py-3.5 px-4">Terdaftar (WITA)</th>
                  <th className="py-3.5 px-5 text-right">Ubah Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {profiles.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FBFF] dark:hover:bg-[#0B1120]/40">
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {p.full_name}
                      </span>
                      {p.id === user?.id && (
                        <span className="ml-2 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-800 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                          Anda
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                          p.role === 'admin'
                            ? 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                            : 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                        }`}
                      >
                        {p.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTimeWita(p.created_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <select
                        disabled={updatingId === p.id}
                        value={p.role}
                        onChange={(e) => handleRoleChange(p, e.target.value)}
                        className="boutique-input h-9 w-auto text-xs font-semibold inline-block"
                      >
                        <option value="admin">Admin (Akses Penuh)</option>
                        <option value="kasir">Kasir (POS & Riwayat)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
