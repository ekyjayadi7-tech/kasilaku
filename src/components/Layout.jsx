import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  History,
  Warehouse,
  UtensilsCrossed,
  Factory,
  BarChart3,
  Users,
  Settings,
  LogOut,
  X,
  Clock,
  Coffee,
  HardDrive,
  Cloud,
  LayoutGrid,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { formatDateTimeWita } from '../utils/format';

export default function Layout() {
  const { profile, isAdmin, isOwnerIkka, isCloudMode, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [nowWita, setNowWita] = useState(() => formatDateTimeWita(new Date()));
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => {
      setNowWita(formatDateTimeWita(new Date()));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMoreSheetOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreSheetOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMoreSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreSheetOpen]);

  const adminNav = [
    {
      group: 'Utama',
      items: [
        { to: '/dashboard', label: 'Dashboard & Riwayat', icon: LayoutDashboard },
        { to: '/pos', label: 'POS Kasir', icon: ShoppingBag },
      ],
    },
    {
      group: 'Dapur & Katalog',
      items: [
        { to: '/materials', label: 'Bahan & Pembelian', icon: Warehouse },
        { to: '/products', label: 'Menu & Resep', icon: UtensilsCrossed },
        { to: '/operations', label: 'Produksi & Biaya', icon: Factory },
      ],
    },
    {
      group: 'Laporan & Toko',
      items: [
        { to: '/reports', label: 'Laporan Lengkap', icon: BarChart3 },
        ...(isOwnerIkka
          ? [{ to: '/users', label: 'Kelola Pengguna', icon: Users }]
          : []),
        { to: '/settings', label: 'Pengaturan', icon: Settings },
      ],
    },
  ];

  const kasirNav = [
    {
      group: 'Kasir Cafe',
      items: [
        { to: '/pos', label: 'POS Kasir', icon: ShoppingBag },
        { to: '/transactions', label: 'Riwayat Transaksi', icon: History },
      ],
    },
  ];

  const navGroups = isAdmin ? adminNav : kasirNav;

  const mobileAdminTabs = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/pos', label: 'Kasir', icon: ShoppingBag },
    { to: '/materials', label: 'Bahan', icon: Warehouse },
    { to: '/operations', label: 'Produksi', icon: Factory },
  ];

  const mobileMoreItems = [
    { to: '/products', label: 'Menu & Resep', icon: UtensilsCrossed },
    { to: '/reports', label: 'Laporan Lengkap', icon: BarChart3 },
    ...(isOwnerIkka
      ? [{ to: '/users', label: 'Kelola Pengguna', icon: Users }]
      : []),
    { to: '/settings', label: 'Pengaturan Data', icon: Settings },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar (240px ramping) */}
      <aside className="hidden md:flex md:flex-col w-[240px] shrink-0 sticky top-0 h-screen bg-white dark:bg-[#131C31] border-r border-blue-100 dark:border-[#1E3A8A] shadow-[4px_0_24px_-8px_rgba(37,99,235,0.05)]">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-blue-100/80 dark:border-[#1E3A8A]">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-sm shadow-blue-600/20">
            <Coffee className="w-5 h-5 text-white" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Kasilaku
            </h1>
            <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">
              Clean F&B POS
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.group}>
              <p className="px-3.5 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                {group.group}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                          isActive
                            ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 shadow-sm shadow-blue-600/20 font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-sky-50/80 dark:hover:bg-[#0B1120]/60 hover:text-blue-600 dark:hover:text-sky-400'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-blue-100/80 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120]/60">
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 mb-2.5 rounded-2xl bg-white dark:bg-[#131C31] border border-blue-100 dark:border-[#1E3A8A]">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {profile?.full_name || 'Pengguna'}
              </p>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize mt-0.5 ${
                  isAdmin
                    ? 'bg-sky-50 text-sky-600 border border-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
                    : 'bg-rose-50 text-rose-600 border border-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                }`}
              >
                {profile?.role || 'kasir'}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full h-10 flex items-center justify-center gap-2 px-3 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 bg-white dark:bg-slate-800 transition-all duration-200"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Minimalist Glass Header */}
        <header
          style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
          className="sticky top-0 z-30 backdrop-blur-md bg-white/85 dark:bg-[#0B1120]/85 border-b border-blue-100/80 dark:border-[#1E3A8A] px-4 sm:px-6 pb-3 flex items-center justify-between gap-3"
        >
          {/* Mobile Store Name vs Desktop Clock */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shrink-0 shadow-xs">
              <Coffee className="w-4 h-4 text-white" strokeWidth={1.75} />
            </div>
            <span className="md:hidden text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              Kasilaku Cafe
            </span>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <Clock className="w-4 h-4 text-sky-500 dark:text-sky-300 shrink-0" strokeWidth={1.75} />
              <span>{nowWita}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Pill Mode Badge (Desktop) */}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                isCloudMode
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
              }`}
            >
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

            {/* Light / Dark Mode Pill Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-100 dark:border-[#1E3A8A] bg-white dark:bg-[#131C31] text-slate-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-[#1E3A8A]/50 text-xs font-semibold shadow-2xs transition-all duration-200"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.75} />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.75} />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 pb-28 md:pb-8 max-w-[1500px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Floating Pill Bottom Navigation (< md) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none safe-area-bottom">
        <nav className="pointer-events-auto mx-3 mb-3 rounded-2xl shadow-lg shadow-blue-900/10 dark:shadow-black/50 backdrop-blur-md bg-white/90 dark:bg-[#131C31]/90 border border-blue-100 dark:border-[#1E3A8A] px-1.5 py-1.5">
          {isAdmin ? (
            <div className="grid grid-cols-5 items-center">
              {mobileAdminTabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    className={({ isActive }) =>
                      `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-all duration-200 ${
                        isActive
                          ? 'text-blue-600 dark:text-sky-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div
                          className={`px-3 py-1 rounded-full mb-0.5 transition-all duration-200 ${
                            isActive
                              ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs'
                              : ''
                          }`}
                        >
                          <Icon className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <span className="truncate max-w-full">{tab.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={() => setMoreSheetOpen(true)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-all duration-200 ${
                  moreSheetOpen
                    ? 'text-blue-600 dark:text-sky-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full mb-0.5 ${
                    moreSheetOpen
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs'
                      : ''
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <span>Lainnya</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 items-center">
              {kasirNav[0].items.map((tab) => {
                const Icon = tab.icon;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    className={({ isActive }) =>
                      `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold ${
                        isActive
                          ? 'text-blue-600 dark:text-sky-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div
                          className={`px-3 py-1 rounded-full mb-0.5 ${
                            isActive
                              ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs'
                              : ''
                          }`}
                        >
                          <Icon className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <span className="truncate">{tab.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold text-rose-500 dark:text-rose-300"
              >
                <div className="px-3 py-1 rounded-full mb-0.5">
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <span>Keluar</span>
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Mobile "Menu Lainnya" Bottom Sheet Drawer */}
      {moreSheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setMoreSheetOpen(false)} />
          <div
            style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}
            className="relative z-10 w-full bg-white dark:bg-[#131C31] rounded-t-3xl border-t border-blue-100 dark:border-[#1E3A8A] shadow-2xl p-5 max-h-[82vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-600 mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Menu Lainnya
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {profile?.full_name} • {profile?.role}
                </p>
              </div>
              <button
                onClick={() => setMoreSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-5">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 p-3.5 rounded-2xl border text-xs font-semibold transition-all duration-200 ${
                        isActive
                          ? 'bg-blue-600 dark:bg-sky-500 border-transparent text-white dark:text-slate-950 shadow-sm'
                          : 'bg-[#F8FBFF] dark:bg-[#0B1120]/70 border-blue-100 dark:border-[#1E3A8A] text-slate-700 dark:text-slate-200'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span className="leading-tight">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            <button
              onClick={handleLogout}
              className="w-full h-11 flex items-center justify-center gap-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-sm font-semibold"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              Keluar Akun
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
