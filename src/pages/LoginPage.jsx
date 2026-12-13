import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Coffee,
  AtSign,
  Lock,
  Loader2,
  ArrowRight,
  ShieldCheck,
  ShoppingBag,
  HardDrive,
  Cloud,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';

export default function LoginPage() {
  const { user, profile, isCloudMode, quickLoginLocal, signIn } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/dashboard' : '/pos'} replace />;
  }

  const handleQuickLogin = async (role) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const acc = await quickLoginLocal(role);
      showToast(`Masuk sebagai ${acc.full_name} (${acc.role.toUpperCase()})`);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal login cepat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      await signIn(identifier.trim(), password);
      showToast('Berhasil masuk ke Kasilaku!');
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFFFF] via-[#F8FBFF] to-sky-50/70 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#131C31] flex items-center justify-center p-4 relative">
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-blue-100 dark:border-[#1E3A8A] bg-white/85 dark:bg-[#131C31]/85 backdrop-blur-md text-xs font-semibold text-slate-600 dark:text-sky-300 shadow-sm"
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.75} /> Light
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.75} /> Dark
          </>
        )}
      </button>

      <div className="w-full max-w-md boutique-card overflow-hidden">
        <div className="px-6 sm:px-8 pt-7 pb-6 bg-gradient-to-r from-sky-500 to-blue-600 text-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Coffee className="w-6 h-6 text-white" strokeWidth={1.75} />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">Kasilaku Cafe</h1>
                <p className="text-xs text-sky-100">POS, Inventory, Produksi & HPP</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold">
              {isCloudMode ? (
                <>
                  <Cloud className="w-3.5 h-3.5" strokeWidth={1.75} /> Cloud
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" strokeWidth={1.75} /> Lokal
                </>
              )}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-sky-50 leading-relaxed">
            {isCloudMode
              ? 'Terhubung ke Supabase Cloud. Masuk menggunakan username (contoh: ikka) atau email.'
              : 'Mode Lokal aktif — berjalan langsung di browser dengan akun demo & data lengkap.'}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {!isCloudMode && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Login Cepat 1-Klik (Demo Lokal)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickLogin('admin')}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-sky-100 dark:border-[#1E3A8A] bg-sky-50/70 dark:bg-[#0B1120]/60 hover:bg-sky-100/70 text-left transition-all duration-200 active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Ikka (Admin)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      ikka • admin123
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickLogin('kasir')}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-rose-100 dark:border-[#1E3A8A] bg-rose-50/70 dark:bg-[#0B1120]/60 hover:bg-rose-100/70 text-left transition-all duration-200 active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Kasir Cafe
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      kasir • 0000
                    </p>
                  </div>
                </button>
              </div>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-blue-100 dark:border-[#1E3A8A]" />
                <span className="flex-shrink mx-3 text-[11px] font-medium text-slate-400">
                  atau masuk manual
                </span>
                <div className="flex-grow border-t border-blue-100 dark:border-[#1E3A8A]" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm text-rose-600 dark:text-rose-300 font-medium">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Username atau Email
              </label>
              <div className="relative">
                <AtSign
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="ikka atau email@anda.com"
                  className="boutique-input pl-10"
                />
              </div>
              {identifier.trim() && !identifier.includes('@') && (
                <p className="text-[11px] text-sky-600 dark:text-sky-400 mt-1">
                  Masuk sebagai:{' '}
                  <span className="font-semibold">
                    {identifier.trim().toLowerCase()}@kasilaku.local
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password Anda"
                  className="boutique-input pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="boutique-btn-primary w-full rounded-full"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <>
                  <span>Masuk Sekarang</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400 dark:text-slate-500 pt-1">
            Akses terbatas. Hubungi Owner (Ikka) untuk pembuatan akun baru.
          </p>
        </div>
      </div>
    </div>
  );
}
