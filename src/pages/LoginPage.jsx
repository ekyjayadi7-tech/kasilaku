import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Coffee,
  Mail,
  Lock,
  User,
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
  const { user, profile, isCloudMode, quickLoginLocal, signIn, signUp } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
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
      if (mode === 'login') {
        await signIn(email.trim(), password);
        showToast('Berhasil masuk ke Kasilaku!');
      } else {
        if (!fullName.trim()) {
          throw new Error('Nama lengkap wajib diisi.');
        }
        const data = await signUp(email.trim(), password, fullName.trim());
        if (data?.session) {
          showToast('Akun berhasil dibuat dan langsung masuk!');
        } else {
          showToast(
            'Pendaftaran berhasil! Silakan cek email verifikasi atau langsung login.',
            'info',
            6000
          );
          setMode('login');
        }
      }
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
        className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 backdrop-blur-md text-xs font-semibold text-slate-600 dark:text-sky-300 shadow-sm"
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
                <p className="text-xs text-sky-100">Boutique POS, Inventory & Keuangan</p>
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
              ? 'Terhubung ke Supabase Cloud. Masuk dengan akun Anda.'
              : 'Mode Lokal aktif — berjalan langsung di browser dengan data contoh lengkap.'}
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
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-sky-100 dark:border-slate-700 bg-sky-50/70 dark:bg-slate-900/60 hover:bg-sky-100/70 text-left transition-all duration-200 active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Admin (Owner)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Akses penuh
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickLogin('kasir')}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-rose-100 dark:border-slate-700 bg-rose-50/70 dark:bg-slate-900/60 hover:bg-rose-100/70 text-left transition-all duration-200 active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Kasir Cafe
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      POS & Riwayat
                    </p>
                  </div>
                </button>
              </div>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-100 dark:border-slate-700" />
                <span className="flex-shrink mx-3 text-[11px] font-medium text-slate-400">
                  atau masuk manual
                </span>
                <div className="flex-grow border-t border-slate-100 dark:border-slate-700" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm text-rose-600 dark:text-rose-300 font-medium">
                {errorMsg}
              </div>
            )}

            {mode === 'register' && isCloudMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="boutique-input pl-10"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isCloudMode ? 'email@anda.com' : 'admin@kasilaku.local'}
                  className="boutique-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {isCloudMode ? 'Password' : 'PIN (Admin: 1234, Kasir: 0000)'}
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
                  placeholder={isCloudMode ? 'Minimal 6 karakter' : 'PIN 4 digit'}
                  className="boutique-input pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="boutique-btn-primary w-full rounded-full">
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </>
              )}
            </button>

            {isCloudMode && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setErrorMsg('');
                  }}
                  className="text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-300 hover:underline"
                >
                  {mode === 'login'
                    ? 'Belum punya akun? Daftar di sini'
                    : 'Sudah punya akun? Masuk di sini'}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
