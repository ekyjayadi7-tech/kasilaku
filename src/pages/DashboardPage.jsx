import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Coins,
  ReceiptText,
  Wallet,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { db } from '../services/db';
import {
  formatNumber,
  formatRp,
  getWitaDateOffset,
  getWitaDateString,
  witaDateRangeToIso,
} from '../utils/format';
import TransactionHistorySection from '../components/TransactionHistorySection';

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [orders7d, setOrders7d] = useState([]);
  const [todayExpenses, setTodayExpenses] = useState([]);
  const [lowStockIngredients, setLowStockIngredients] = useState([]);
  const [hoveredDay, setHoveredDay] = useState(null);

  const todayWita = getWitaDateString();
  const start7dWita = getWitaDateOffset(6);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const { startIso, endIso } = witaDateRangeToIso(start7dWita, todayWita);
      const [ordersData, expData, ingData] = await Promise.all([
        db.getOrders({ startIso, endIso }),
        db.getOperationalExpenses({ startDate: todayWita, endDate: todayWita }),
        db.getIngredients(),
      ]);

      setOrders7d(ordersData);
      setTodayExpenses(expData);
      setLowStockIngredients(
        ingData.filter((item) => Number(item.current_stock) <= Number(item.min_stock))
      );
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  }, [start7dWita, todayWita]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const todayStats = useMemo(() => {
    const todayOrders = orders7d.filter(
      (o) => getWitaDateString(o.created_at) === todayWita
    );
    const omzet = todayOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
    const hpp = todayOrders.reduce((acc, o) => acc + Number(o.total_hpp || 0), 0);
    const biayaOps = todayExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const labaBersih = omzet - hpp - biayaOps;
    return { omzet, hpp, biayaOps, labaBersih, count: todayOrders.length };
  }, [orders7d, todayExpenses, todayWita]);

  const dailySeries = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = getWitaDateOffset(i);
      const dayOrders = orders7d.filter((o) => getWitaDateString(o.created_at) === dateStr);
      const omzet = dayOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
      const hpp = dayOrders.reduce((acc, o) => acc + Number(o.total_hpp || 0), 0);
      const labelDate = new Date(`${dateStr}T12:00:00+08:00`);
      const shortLabel = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Makassar',
        day: '2-digit',
        month: 'short',
      }).format(labelDate);

      days.push({
        dateStr,
        shortLabel,
        omzet,
        hpp,
        labaKotor: omzet - hpp,
        count: dayOrders.length,
      });
    }
    return days;
  }, [orders7d]);

  const maxOmzet = Math.max(...dailySeries.map((d) => d.omzet), 100000);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dashboard & Riwayat
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ringkasan performa harian cafe & riwayat transaksi (WITA)
          </p>
        </div>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="boutique-btn-secondary self-start rounded-full px-4 h-10 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          Refresh Data
        </button>
      </div>

      {/* 4 Kartu Metrik Boutique (Ikon di lingkaran pastel pojok kanan atas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="boutique-card p-5 relative">
          <div className="flex items-start justify-between gap-2 mb-4">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Omzet Hari Ini ({todayStats.count} order)
            </span>
            <div className="w-10 h-10 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-500 dark:text-sky-300 border border-sky-100 dark:border-sky-800/60 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
            {formatRp(todayStats.omzet)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1.5">Penjualan bersih hari ini</p>
        </div>

        <div className="boutique-card p-5 relative">
          <div className="flex items-start justify-between gap-2 mb-4">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              HPP Terjual
            </span>
            <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800/60 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
            {formatRp(todayStats.hpp)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1.5">Modal bahan produk terjual</p>
        </div>

        <div className="boutique-card p-5 relative">
          <div className="flex items-start justify-between gap-2 mb-4">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Biaya Operasional
            </span>
            <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300 border border-rose-100 dark:border-rose-800/60 flex items-center justify-center shrink-0">
              <ReceiptText className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-300 tabular-nums tracking-tight">
            {formatRp(todayStats.biayaOps)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1.5">Gas, listrik, & biaya harian</p>
        </div>

        <div className="boutique-card p-5 relative">
          <div className="flex items-start justify-between gap-2 mb-4">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Laba Bersih Hari Ini
            </span>
            <div
              className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${
                todayStats.labaBersih >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 border-emerald-100 dark:border-emerald-800/60'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300 border-rose-100 dark:border-rose-800/60'
              }`}
            >
              <Wallet className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <p
            className={`text-2xl font-extrabold tabular-nums tracking-tight ${
              todayStats.labaBersih >= 0
                ? 'text-emerald-600 dark:text-emerald-300'
                : 'text-rose-600 dark:text-rose-300'
            }`}
          >
            {formatRp(todayStats.labaBersih)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1.5">Omzet − HPP − Operasional</p>
        </div>
      </div>

      {/* Grafik 7 Hari + Peringatan Bahan Baku */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 boutique-card p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Grafik Penjualan 7 Hari
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Omzet harian & Laba Kotor (WITA)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-500 inline-block" /> Omzet
              </span>
              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Laba Kotor
              </span>
            </div>
          </div>

          <div className="relative h-56 flex items-end justify-between gap-2 sm:gap-4 pt-8 pb-2 px-1 border-b border-slate-100 dark:border-slate-700/80">
            {dailySeries.map((day) => {
              const omzetPct = Math.max(5, Math.round((day.omzet / maxOmzet) * 100));
              const labaPct = Math.max(
                day.labaKotor > 0 ? 5 : 0,
                Math.round((Math.max(0, day.labaKotor) / maxOmzet) * 100)
              );
              const isHovered = hoveredDay?.dateStr === day.dateStr;

              return (
                <div
                  key={day.dateStr}
                  onMouseEnter={() => setHoveredDay(day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex-1 h-full flex flex-col items-center justify-end group relative cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 bg-slate-900/95 dark:bg-slate-700 text-white rounded-xl px-3 py-2 text-[11px] whitespace-nowrap shadow-xl pointer-events-none tabular-nums">
                      <p className="font-bold mb-0.5 text-sky-300">{day.shortLabel}</p>
                      <p>Omzet: {formatRp(day.omzet)}</p>
                      <p className="text-emerald-300">Laba Kotor: {formatRp(day.labaKotor)}</p>
                      <p className="text-slate-300">{day.count} transaksi</p>
                    </div>
                  )}
                  <div className="w-full max-w-[40px] h-full flex items-end justify-center gap-1">
                    <div
                      style={{ height: `${day.omzet === 0 ? 4 : omzetPct}%` }}
                      className={`w-1/2 rounded-t-full transition-all duration-200 ${
                        day.omzet === 0
                          ? 'bg-slate-100 dark:bg-slate-700/50'
                          : 'bg-gradient-to-t from-blue-600 to-sky-500 group-hover:opacity-90'
                      }`}
                    />
                    <div
                      style={{ height: `${day.labaKotor <= 0 ? 4 : labaPct}%` }}
                      className={`w-1/2 rounded-t-full transition-all duration-200 ${
                        day.labaKotor <= 0
                          ? 'bg-slate-100 dark:bg-slate-700/50'
                          : 'bg-sky-300 dark:bg-sky-400 group-hover:opacity-90'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 sm:gap-4 pt-2.5 px-1">
            {dailySeries.map((day) => (
              <div key={day.dateStr} className="flex-1 text-center">
                <p className="text-[11px] font-medium text-slate-400 dark:text-slate-400">
                  {day.shortLabel}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Peringatan Stok Menipis */}
        <div className="boutique-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300 border border-rose-100 dark:border-rose-900 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Stok Menipis
                </h2>
                <p className="text-[11px] text-slate-400">Batas minimum bahan</p>
              </div>
            </div>
            <Link
              to="/materials"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50 dark:bg-slate-700 text-sky-600 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 transition-colors"
            >
              Belanja
              <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
            </Link>
          </div>

          {lowStockIngredients.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 dark:text-emerald-300 flex items-center justify-center mb-2.5">
                <CheckCircle2 className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Stok Gudang Aman
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Semua bahan di atas batas minimum.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1 overflow-y-auto max-h-56 pr-1">
              {lowStockIngredients.map((ing) => (
                <div
                  key={ing.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-rose-100 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {ing.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Min: {formatNumber(ing.min_stock)} {ing.unit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-rose-600 dark:text-rose-300 tabular-nums">
                      {formatNumber(ing.current_stock)} {ing.unit}
                    </p>
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300">
                      {Number(ing.current_stock) <= 0 ? 'Habis' : 'Restock'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Riwayat Transaksi Penjualan Terintegrasi */}
      <div className="pt-2">
        <TransactionHistorySection compact />
      </div>
    </div>
  );
}
