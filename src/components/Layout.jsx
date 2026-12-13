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
  Menu,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { formatDateTimeWita } from '../utils/format';

export default function Layout() {
  const { profile, isAdmin, isOwnerIkka, isCloudMode, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const adminNav = [
    {
      group: 'Menu Utama',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/pos', label: 'Kasir (POS)', icon: ShoppingBag },
        { to: '/materials', label: 'Bahan & Pembelian', icon: Warehouse },
        { to: '/products', label: 'Produk & Resep', icon: UtensilsCrossed },
        { to: '/operations', label: 'Produksi & HPP', icon: Factory },
        { to: '/reports', label: 'Laporan', icon: BarChart3 },
        ...(isOwnerIkka
          ? [{ to: '/users', label: 'Kelola Pengguna', icon: Users }]
          : []),
      ],
    },
    {
      group: 'Sistem',
      items: [{ to: '/settings', label: 'Pengaturan', icon: Settings }],
    },
  ];

  const kasirNav = [
    {
      group: 'Kasir',
      items: [
        { to: '/pos', label: 'Kasir (POS)', icon: ShoppingBag },
        { to: '/transactions', label: 'Riwayat Transaksi', icon: History },
      ],
    },
  ];

  const navGroups = isAdmin ? adminNav : kasirNav;

  const handleLogout = async () => {
    setSidebarOpen(false);
    await signOut();
    navigate('/login');
  };

  const renderSidebarContent = ({ showCloseButton = false } = {}) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#131C31]">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-blue-100/80 dark:border-[#1E3A8A]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/20">
            <Coffee className="w-5 h-5 text-white" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              Kasilaku
            </h1>
            <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium truncate">
              POS & Inventory
            </p>
          </div>
        </div>
        {showCloseButton && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-blue-50 dark:hover:bg-[#0B1120] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Navigation Links */}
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
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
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

      {/* Bottom Profile + Theme Toggle + Logout */}
      <div
        style={{ paddingBottom: 'calc(0.875rem + env(safe-area-inset-bottom, 0px))' }}
        className="p-3.5 border-t border-blue-100/80 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120]/60 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-[#131C31] border border-blue-100 dark:border-[#1E3A8A]">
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

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
            className="p-2 rounded-xl border border-blue-100 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-600 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-[#1E3A8A]/40 transition-colors shrink-0"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-300" strokeWidth={1.75} />
            ) : (
              <Moon className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full h-10 flex items-center justify-center gap-2 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 bg-white dark:bg-[#131C31] transition-all duration-200"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:block fixed inset-y-0 left-0 z-30 w-64 border-r border-blue-100 dark:border-[#1E3A8A] shadow-[4px_0_24px_-8px_rgba(37,99,235,0.05)]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer Sidebar */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full border-r border-blue-100 dark:border-[#1E3A8A] shadow-2xl">
            {renderSidebarContent({ showCloseButton: true })}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64 min-h-screen">
        {/* Top Header */}
        <header
          style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
          className="sticky top-0 z-20 backdrop-blur-md bg-white/85 dark:bg-[#0B1120]/85 border-b border-blue-100/80 dark:border-[#1E3A8A] px-4 sm:px-6 pb-3 flex items-center justify-between gap-3"
        >
          {/* Mobile Hamburger + Kasilaku Title vs Desktop Clock */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="md:hidden p-2 -ml-1 rounded-xl border border-blue-100 dark:border-[#1E3A8A] bg-white dark:bg-[#131C31] text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-[#1E3A8A]/40 transition-colors"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>

            <div className="md:hidden flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shrink-0 shadow-xs">
                <Coffee className="w-4 h-4 text-white" strokeWidth={1.75} />
              </div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                Kasilaku
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <Clock className="w-4 h-4 text-sky-500 dark:text-sky-300 shrink-0" strokeWidth={1.75} />
              <span>{nowWita}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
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

            {/* Light / Dark Mode Toggle */}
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
        <main className="flex-1 p-4 sm:p-6 pb-24 max-w-[1500px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
