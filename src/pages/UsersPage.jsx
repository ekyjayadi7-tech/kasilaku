import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  ShieldCheck,
  Loader2,
  RefreshCw,
  UserPlus,
  Eye,
  EyeOff,
  AtSign,
} from 'lucide-react';
import { db } from '../services/db';
import { extractUsername } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatDateTimeWita } from '../utils/format';

export default function UsersPage() {
  const { user, createUserByAdmin, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Form Tambah Akun Baru
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('kasir');
  const [showPass, setShowPass] = useState(false);
  const [creating, setCreating] = useState(false);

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

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await createUserByAdmin({
        username,
        fullName,
        password,
        role,
      });
      showToast(
        `Akun "${created.full_name}" (@${created.username || extractUsername(created.email)}) berhasil dibuat! Sesi Anda tetap aktif.`
      );
      setFullName('');
      setUsername('');
      setPassword('');
      setRole('kasir');
      await loadProfiles();
    } catch (err) {
      showToast(err.message || 'Gagal membuat akun baru.', 'error');
    } finally {
      setCreating(false);
    }
  };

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

  const cleanUsernamePreview = username.trim().toLowerCase().replace(/^@+/, '');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Kelola Pengguna
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Buat akun Admin atau Kasir baru tanpa keluar dari sesi Anda, serta atur hak akses pengguna.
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

      {/* Form Tambah Akun Baru */}
      <form onSubmit={handleCreateUser} className="boutique-card p-5 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-blue-100/80 dark:border-[#1E3A8A]">
          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-sky-950/60 text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-[#1E3A8A] flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Buat Akun Baru
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Username otomatis dikonversi ke format <span className="font-semibold">@kasilaku.local</span> dan sesi Admin Anda tetap aktif.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Sinta Kasir"
              className="boutique-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <AtSign
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                placeholder="contoh: sinta"
                className="boutique-input pl-9"
              />
            </div>
            {cleanUsernamePreview && (
              <p className="text-[11px] text-sky-600 dark:text-sky-400 mt-1 truncate">
                {cleanUsernamePreview}@kasilaku.local
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Password (min. 6 karakter)
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="boutique-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Lihat password"
              >
                {showPass ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Role Akses
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="boutique-input font-semibold"
            >
              <option value="kasir">Kasir (POS & Riwayat)</option>
              <option value="admin">Admin (Akses Penuh)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" strokeWidth={1.75} />
            <span>Akun baru langsung disinkronkan ke tabel profil pengguna.</span>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="boutique-btn-primary rounded-full"
          >
            {creating ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <UserPlus className="w-4 h-4" strokeWidth={1.75} />
            )}
            Simpan Akun Baru
          </button>
        </div>
      </form>

      {/* Daftar Pengguna Aktif */}
      <div className="boutique-card overflow-hidden">
        <div className="px-5 py-4 border-b border-blue-100/80 dark:border-[#1E3A8A] flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Daftar Pengguna Aktif ({profiles.length})
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
          </div>
        ) : profiles.length === 0 ? (
          <div className="text-center py-14 px-4">
            <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-[#0B1120] text-sky-400 flex items-center justify-center mx-auto mb-3">
              <Users className="w-7 h-7" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-bold">Belum Ada Pengguna</p>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-blue-100/70 dark:divide-[#1E3A8A]">
              {profiles.map((p) => {
                const uname = p.username || extractUsername(p.email);
                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{p.full_name}</span>
                          {p.id === user?.id && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-800 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                              Anda
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {uname ? `@${uname}` : p.email || '-'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                          p.role === 'admin'
                            ? 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                            : 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                        }`}
                      >
                        {p.role}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeWita(p.created_at)}
                      </span>
                      <select
                        disabled={updatingId === p.id}
                        value={p.role}
                        onChange={(e) => handleRoleChange(p, e.target.value)}
                        className="boutique-input h-9 w-auto text-xs font-semibold"
                      >
                        <option value="admin">Admin</option>
                        <option value="kasir">Kasir</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FBFF] dark:bg-[#0B1120]/60 border-b border-blue-100 dark:border-[#1E3A8A] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3.5 px-5">Nama Lengkap</th>
                    <th className="py-3.5 px-4">Username</th>
                    <th className="py-3.5 px-4">Role Saat Ini</th>
                    <th className="py-3.5 px-4">Terdaftar (WITA)</th>
                    <th className="py-3.5 px-5 text-right">Ubah Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                  {profiles.map((p) => {
                    const uname = p.username || extractUsername(p.email);
                    return (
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
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {uname ? `@${uname}` : '-'}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
