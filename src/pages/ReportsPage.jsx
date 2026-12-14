import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  PackageMinus,
  TrendingUp,
  Scale,
  Download,
  RefreshCw,
  Loader2,
  Award,
  CheckCircle2,
  AlertTriangle,
  Users,
  PieChart,
} from 'lucide-react';
import { db } from '../services/db';
import { useToast } from '../contexts/ToastContext';
import {
  exportToCsv,
  formatDateTimeWita,
  formatDateWita,
  formatNumber,
  formatRp,
  getWitaDateOffset,
  getWitaDateString,
  witaDateRangeToIso,
} from '../utils/format';

const SPLITS_STORAGE_KEY = 'kasilaku_investor_splits_v1';

function getDefaultSplitForCategory(cat) {
  const lower = String(cat || '').toLowerCase();
  if (lower === 'makanan' || lower === 'kue') return 2;
  return 1;
}

function matchesCategoryFilter(cat, filterVal) {
  if (filterVal === 'ALL') return true;
  if (filterVal === '__FOOD_CAKE__') {
    const lower = String(cat || '').toLowerCase();
    return lower === 'makanan' || lower === 'kue';
  }
  return cat === filterVal;
}

export default function ReportsPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('pnl');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [startDate, setStartDate] = useState(() => getWitaDateOffset(29));
  const [endDate, setEndDate] = useState(() => getWitaDateString());

  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);
  const [orders, setOrders] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [investorSplits, setInvestorSplits] = useState(() => {
    try {
      const saved = localStorage.getItem(SPLITS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const updateCategorySplit = (cat, val) => {
    const num = Math.max(1, parseInt(val, 10) || 1);
    setInvestorSplits((prev) => {
      const next = { ...prev, [cat]: num };
      try {
        localStorage.setItem(SPLITS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const { startIso, endIso } = witaDateRangeToIso(startDate, endDate);
      const [purData, movData, ordData, expData, prodData] = await Promise.all([
        db.getPurchasesInRange({ startDate, endDate }),
        db.getStockMovementsInRange({ startIso, endIso }),
        db.getOrders({ startIso, endIso }),
        db.getOperationalExpenses({ startDate, endDate }),
        db.getProducts(),
      ]);

      setPurchases(purData);
      setMovements(movData);
      setOrders(ordData);
      setExpenses(expData);
      setProducts(prodData);
    } catch (err) {
      showToast(err.message || 'Gagal memuat laporan.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const setPreset = (mode) => {
    const today = getWitaDateString();
    if (mode === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (mode === '7d') {
      setStartDate(getWitaDateOffset(6));
      setEndDate(today);
    } else if (mode === 'month') {
      setStartDate(`${today.slice(0, 8)}01`);
      setEndDate(today);
    }
  };

  const purchaseSummary = useMemo(() => {
    const totalSpend = purchases.reduce((s, p) => s + Number(p.total_amount || 0), 0);
    const byIngredient = new Map();
    for (const p of purchases) {
      for (const it of p.purchase_items || []) {
        const name = it.ingredients?.name || 'Bahan';
        const unit = it.ingredients?.unit || '';
        const curr = byIngredient.get(name) || {
          name,
          unit,
          freq: 0,
          qty: 0,
          totalCost: 0,
        };
        curr.freq += 1;
        curr.qty += Number(it.qty || 0);
        curr.totalCost += Number(it.total_cost || 0);
        byIngredient.set(name, curr);
      }
    }
    return {
      totalSpend,
      byIngredient: Array.from(byIngredient.values()).sort(
        (a, b) => b.totalCost - a.totalCost
      ),
    };
  }, [purchases]);

  const usageSummary = useMemo(() => {
    const usageMovements = movements.filter((m) =>
      ['OUT_PRODUCTION', 'OUT_SALES', 'WASTE'].includes(m.type)
    );
    const byIngredient = new Map();
    let totalProdVal = 0;
    let totalSalesVal = 0;
    let totalWasteVal = 0;

    for (const m of usageMovements) {
      const name = m.ingredients?.name || 'Bahan';
      const unit = m.ingredients?.unit || '';
      const qty = Math.abs(Number(m.qty || 0));
      const val = qty * Number(m.unit_cost || 0);

      const curr = byIngredient.get(name) || {
        name,
        unit,
        qtyProduction: 0,
        qtySales: 0,
        qtyWaste: 0,
        totalQty: 0,
        totalValue: 0,
      };
      if (m.type === 'OUT_PRODUCTION') {
        curr.qtyProduction += qty;
        totalProdVal += val;
      } else if (m.type === 'OUT_SALES') {
        curr.qtySales += qty;
        totalSalesVal += val;
      } else if (m.type === 'WASTE') {
        curr.qtyWaste += qty;
        totalWasteVal += val;
      }
      curr.totalQty += qty;
      curr.totalValue += val;
      byIngredient.set(name, curr);
    }

    return {
      totalProdVal,
      totalSalesVal,
      totalWasteVal,
      totalUsageVal: totalProdVal + totalSalesVal + totalWasteVal,
      rows: Array.from(byIngredient.values()).sort(
        (a, b) => b.totalValue - a.totalValue
      ),
    };
  }, [movements]);

  const productsMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  // Pecah semua order_items dengan kategori & modal per item + hitung rekap per kategori
  const categoryBreakdown = useMemo(() => {
    const catMap = new Map();

    for (const o of orders) {
      const orderSub = Number(o.subtotal || 0);
      const orderDisc = Number(o.discount || 0);
      const netRatio = orderSub > 0 ? Math.max(0, 1 - orderDisc / orderSub) : 1;

      for (const it of o.order_items || []) {
        const cat =
          it.category ||
          productsMap.get(it.product_id)?.category ||
          'Lainnya';
        const qty = Number(it.qty || 0);
        const gross = Number(it.subtotal || 0);
        const net = gross * netRatio;
        const unitCost =
          Number(it.cost_price) > 0
            ? Number(it.cost_price)
            : Number(it.hpp_at_sale || 0);
        const hpp = unitCost * qty;

        const curr = catMap.get(cat) || {
          category: cat,
          qty: 0,
          grossRevenue: 0,
          netRevenue: 0,
          hpp: 0,
          grossProfit: 0,
        };
        curr.qty += qty;
        curr.grossRevenue += gross;
        curr.netRevenue += net;
        curr.hpp += hpp;
        curr.grossProfit = curr.grossRevenue - curr.hpp;
        catMap.set(cat, curr);
      }
    }

    return Array.from(catMap.values()).sort((a, b) => b.grossRevenue - a.grossRevenue);
  }, [orders, productsMap]);

  const categoryFilterOptions = useMemo(() => {
    const cats = categoryBreakdown.map((c) => c.category);
    const hasFoodOrCake = cats.some(
      (c) => c.toLowerCase() === 'makanan' || c.toLowerCase() === 'kue'
    );
    const opts = [{ id: 'ALL', label: 'Semua Kategori' }];
    if (hasFoodOrCake) {
      opts.push({ id: '__FOOD_CAKE__', label: 'Makanan & Kue' });
    }
    for (const c of cats) {
      opts.push({ id: c, label: c });
    }
    return opts;
  }, [categoryBreakdown]);

  const financeSummary = useMemo(() => {
    let omzetKotor = 0;
    let totalDiskon = 0;
    let omzetBersih = 0;
    let totalHpp = 0;
    let matchingOrderCount = 0;

    const byPayment = {
      CASH: { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
      TRANSFER: { count: 0, total: 0 },
    };
    const menuMap = new Map();
    const itemRows = [];

    for (const o of orders) {
      const orderSub = Number(o.subtotal || 0);
      const orderDisc = Number(o.discount || 0);
      const netRatio = orderSub > 0 ? Math.max(0, 1 - orderDisc / orderSub) : 1;

      let orderMatchedGross = 0;
      let orderMatchedNet = 0;
      let orderMatchedHpp = 0;
      let hasMatchingItem = false;

      for (const it of o.order_items || []) {
        const cat =
          it.category ||
          productsMap.get(it.product_id)?.category ||
          'Lainnya';

        if (!matchesCategoryFilter(cat, selectedCategory)) continue;

        hasMatchingItem = true;
        const qty = Number(it.qty || 0);
        const itemGross = Number(it.subtotal || 0);
        const itemNet = itemGross * netRatio;
        const unitCost =
          Number(it.cost_price) > 0
            ? Number(it.cost_price)
            : Number(it.hpp_at_sale || 0);
        const itemHpp = unitCost * qty;

        orderMatchedGross += itemGross;
        orderMatchedNet += itemNet;
        orderMatchedHpp += itemHpp;

        const key = `${it.product_name}__${cat}`;
        const curr = menuMap.get(key) || {
          name: it.product_name,
          category: cat,
          qty: 0,
          revenue: 0,
          hpp: 0,
        };
        curr.qty += qty;
        curr.revenue += itemGross;
        curr.hpp += itemHpp;
        menuMap.set(key, curr);

        itemRows.push({
          id: it.id || `${o.id}-${it.product_name}`,
          invoice_number: o.invoice_number,
          created_at: o.created_at,
          payment_method: o.payment_method,
          product_name: it.product_name,
          category: cat,
          qty,
          revenue: itemGross,
          hpp: itemHpp,
          profit: itemGross - itemHpp,
        });
      }

      if (hasMatchingItem) {
        matchingOrderCount += 1;
        omzetKotor += orderMatchedGross;
        omzetBersih += orderMatchedNet;
        totalDiskon += Math.max(0, orderMatchedGross - orderMatchedNet);
        totalHpp += orderMatchedHpp;

        if (byPayment[o.payment_method]) {
          byPayment[o.payment_method].count += 1;
          byPayment[o.payment_method].total += orderMatchedNet;
        }
      }
    }

    const grossProfit = omzetBersih - totalHpp;
    const grossMarginPct = omzetBersih > 0 ? (grossProfit / omzetBersih) * 100 : 0;

    const expByCategory = new Map();
    let totalOperational = 0;
    for (const ex of expenses) {
      const amt = Number(ex.amount || 0);
      totalOperational += amt;
      expByCategory.set(
        ex.category,
        (expByCategory.get(ex.category) || 0) + amt
      );
    }

    const netProfit =
      selectedCategory === 'ALL' ? grossProfit - totalOperational : grossProfit;
    const netMarginPct = omzetBersih > 0 ? (netProfit / omzetBersih) * 100 : 0;

    return {
      matchingOrderCount,
      omzetKotor,
      totalDiskon,
      omzetBersih,
      totalHpp,
      grossProfit,
      grossMarginPct,
      totalOperational,
      expByCategory: Array.from(expByCategory.entries()).map(([category, total]) => ({
        category,
        total,
      })),
      netProfit,
      netMarginPct,
      byPayment,
      menuRanking: Array.from(menuMap.values()).sort((a, b) => b.qty - a.qty),
      itemRows,
    };
  }, [orders, expenses, productsMap, selectedCategory]);

  const handleExportCurrentTab = () => {
    if (activeTab === 'purchases') {
      if (purchases.length === 0) {
        showToast('Tidak ada data pembelian untuk diekspor.', 'info');
        return;
      }
      exportToCsv(
        `laporan-pembelian-${startDate}_sd_${endDate}.csv`,
        [
          { key: 'purchase_date', label: 'Tanggal' },
          { key: 'supplier_name', label: 'Supplier' },
          { key: 'payment_method', label: 'Metode Bayar' },
          { key: 'total_amount', label: 'Total Belanja (Rp)' },
          { key: 'items_detail', label: 'Rincian Bahan' },
        ],
        purchases.map((p) => ({
          purchase_date: p.purchase_date,
          supplier_name: p.supplier_name || '-',
          payment_method: p.payment_method,
          total_amount: Number(p.total_amount || 0),
          items_detail: (p.purchase_items || [])
            .map(
              (it) =>
                `${it.ingredients?.name || 'Bahan'} (${formatNumber(it.qty)} ${
                  it.ingredients?.unit || ''
                } = ${formatRp(it.total_cost)})`
            )
            .join('; '),
        }))
      );
      showToast('CSV Laporan Pembelian diunduh!');
    } else if (activeTab === 'usage') {
      if (usageSummary.rows.length === 0) {
        showToast('Tidak ada data pemakaian bahan untuk diekspor.', 'info');
        return;
      }
      exportToCsv(
        `laporan-pemakaian-bahan-${startDate}_sd_${endDate}.csv`,
        [
          { key: 'name', label: 'Bahan Baku' },
          { key: 'unit', label: 'Satuan' },
          { key: 'qtyProduction', label: 'Produksi Batch' },
          { key: 'qtySales', label: 'Penjualan Direct' },
          { key: 'qtyWaste', label: 'Waste/Rusak' },
          { key: 'totalQty', label: 'Total Terpakai' },
          { key: 'totalValue', label: 'Nilai Pemakaian (Rp)' },
        ],
        usageSummary.rows
      );
      showToast('CSV Laporan Pemakaian Bahan diunduh!');
    } else if (activeTab === 'sales') {
      if (financeSummary.menuRanking.length === 0) {
        showToast('Tidak ada data penjualan untuk diekspor.', 'info');
        return;
      }
      const catSlug =
        selectedCategory === 'ALL'
          ? 'semua'
          : selectedCategory === '__FOOD_CAKE__'
          ? 'makanan-kue'
          : selectedCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      exportToCsv(
        `laporan-penjualan-${catSlug}-${startDate}_sd_${endDate}.csv`,
        [
          { key: 'name', label: 'Menu / Varian' },
          { key: 'category', label: 'Kategori' },
          { key: 'qty', label: 'Qty Terjual' },
          { key: 'revenue', label: 'Omzet (Rp)' },
          { key: 'hpp', label: 'HPP Terjual (Rp)' },
          { key: 'profit', label: 'Laba Kotor (Rp)' },
        ],
        financeSummary.menuRanking.map((m) => ({
          ...m,
          profit: m.revenue - m.hpp,
        }))
      );
      showToast('CSV Laporan Penjualan diunduh!');
    } else {
      exportToCsv(
        `laporan-laba-rugi-${startDate}_sd_${endDate}.csv`,
        [
          { key: 'pos', label: 'Pos Keuangan' },
          { key: 'nilai', label: 'Nominal (Rp)' },
          { key: 'keterangan', label: 'Keterangan' },
        ],
        [
          ...categoryBreakdown.map((c) => {
            const splitCount =
              investorSplits[c.category] || getDefaultSplitForCategory(c.category);
            const perPerson = c.grossProfit / splitCount;
            return {
              pos: `Kategori ${c.category} (Omzet ${formatRp(c.grossRevenue)} - HPP ${formatRp(c.hpp)})`,
              nilai: c.grossProfit,
              keterangan: `Bagi ${splitCount} pemodal = ${formatRp(perPerson)} / orang`,
            };
          }),
          {
            pos: 'Pendapatan Penjualan (Omzet Bersih)',
            nilai: financeSummary.omzetBersih,
            keterangan: `Omzet kotor ${formatRp(financeSummary.omzetKotor)} - Diskon ${formatRp(financeSummary.totalDiskon)}`,
          },
          {
            pos: '(-) Harga Pokok Penjualan (HPP Aktual)',
            nilai: -financeSummary.totalHpp,
            keterangan: 'Berdasarkan hpp_at_sale tiap item terjual',
          },
          {
            pos: '(=) Laba Kotor (Gross Profit)',
            nilai: financeSummary.grossProfit,
            keterangan: `Margin Kotor ${financeSummary.grossMarginPct.toFixed(1)}%`,
          },
          ...financeSummary.expByCategory.map((e) => ({
            pos: `(-) Biaya Operasional: ${e.category}`,
            nilai: -e.total,
            keterangan: 'Pengeluaran operasional',
          })),
          {
            pos: '(-) Total Biaya Operasional',
            nilai: -financeSummary.totalOperational,
            keterangan: `${expenses.length} transaksi biaya`,
          },
          {
            pos: `(=) ${financeSummary.netProfit >= 0 ? 'LABA BERSIH (UNTUNG)' : 'RUGI BERSIH'}`,
            nilai: financeSummary.netProfit,
            keterangan: `Margin Bersih ${financeSummary.netMarginPct.toFixed(1)}%`,
          },
        ]
      );
      showToast('CSV Laporan Laba Rugi diunduh!');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Laporan Lengkap
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pembelian, Pemakaian Bahan, Penjualan, dan Laba Rugi (WITA)
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={loadReports}
            disabled={loading}
            className="boutique-btn-secondary rounded-full h-10 px-4 text-xs"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            Refresh
          </button>
          <button
            onClick={handleExportCurrentTab}
            className="h-10 inline-flex items-center gap-2 px-4 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-all duration-200"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Shared Date Filter */}
      <div className="boutique-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'today', label: 'Hari Ini' },
            { id: '7d', label: '7 Hari' },
            { id: 'month', label: 'Bulan Ini' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className="px-3.5 py-1.5 rounded-full bg-sky-50 dark:bg-slate-700 hover:bg-sky-100 text-xs font-semibold text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-slate-600 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs font-semibold text-slate-400">Rentang:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="boutique-input h-10 w-auto text-xs sm:text-sm"
          />
          <span className="text-slate-400 text-xs">s/d</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="boutique-input h-10 w-auto text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Segmented Pill Tabs */}
      <div className="segmented-tabs overflow-x-auto max-w-full">
        {[
          { id: 'pnl', label: 'Laba Rugi', icon: Scale },
          { id: 'sales', label: 'Penjualan', icon: TrendingUp },
          { id: 'usage', label: 'Pemakaian Bahan', icon: PackageMinus },
          { id: 'purchases', label: 'Pembelian', icon: ShoppingCart },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
                activeTab === tab.id ? 'segmented-tab-active' : 'segmented-tab-idle'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
        </div>
      ) : activeTab === 'purchases' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="boutique-card p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase">Total Nota Pembelian</p>
              <p className="text-2xl font-extrabold mt-1 tabular-nums">{purchases.length} nota</p>
            </div>
            <div className="boutique-card p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase">
                Total Belanja Bahan
              </p>
              <p className="text-2xl font-extrabold text-blue-600 dark:text-sky-300 mt-1 tabular-nums">
                {formatRp(purchaseSummary.totalSpend)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="boutique-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 font-bold text-sm">
                Frekuensi & Total Belanja Per Bahan
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Bahan</th>
                      <th className="py-2.5 px-4 text-center">Freq</th>
                      <th className="py-2.5 px-4 text-right">Qty</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                    {purchaseSummary.byIngredient.map((r) => (
                      <tr key={r.name}>
                        <td className="py-2.5 px-4 font-bold">{r.name}</td>
                        <td className="py-2.5 px-4 text-center">{r.freq}x</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatNumber(r.qty)} {r.unit}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold">
                          {formatRp(r.totalCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="boutique-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 font-bold text-sm">
                Daftar Pembelian Bahan
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Tanggal</th>
                      <th className="py-2.5 px-4">Supplier</th>
                      <th className="py-2.5 px-4">Daftar Bahan</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                    {purchases.map((p) => {
                      const itemsText = (p.purchase_items || [])
                        .map((it) => `${it.ingredients?.name || 'Bahan'} (${formatNumber(it.qty)})`)
                        .join(', ');
                      return (
                        <tr key={p.id}>
                          <td className="py-2.5 px-4 whitespace-nowrap">{formatDateWita(p.purchase_date)}</td>
                          <td className="py-2.5 px-4">{p.supplier_name || '-'}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-300 max-w-[180px] truncate">
                            {itemsText || '-'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold">
                            {formatRp(p.total_amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'usage' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="boutique-card p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase">Total Pemakaian</p>
              <p className="text-xl font-extrabold text-blue-600 dark:text-sky-300 mt-1">
                {formatRp(usageSummary.totalUsageVal)}
              </p>
            </div>
            <div className="boutique-card p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase">Produksi Batch</p>
              <p className="text-xl font-extrabold mt-1">{formatRp(usageSummary.totalProdVal)}</p>
            </div>
            <div className="boutique-card p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase">Penjualan Direct</p>
              <p className="text-xl font-extrabold mt-1">{formatRp(usageSummary.totalSalesVal)}</p>
            </div>
            <div className="boutique-card p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase">Waste / Rusak</p>
              <p className="text-xl font-extrabold text-rose-500 dark:text-rose-300 mt-1">
                {formatRp(usageSummary.totalWasteVal)}
              </p>
            </div>
          </div>

          <div className="boutique-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4">Bahan Baku</th>
                    <th className="py-3.5 px-4 text-right">Produksi</th>
                    <th className="py-3.5 px-4 text-right">Penjualan Direct</th>
                    <th className="py-3.5 px-4 text-right">Waste / Rusak</th>
                    <th className="py-3.5 px-4 text-right">Total Terpakai</th>
                    <th className="py-3.5 px-4 text-right">Nilai Pemakaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                  {usageSummary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Belum ada pemakaian bahan pada rentang tanggal ini.
                      </td>
                    </tr>
                  ) : (
                    usageSummary.rows.map((r) => (
                      <tr key={r.name}>
                        <td className="py-3 px-4 font-bold">{r.name}</td>
                        <td className="py-3 px-4 text-right">
                          {formatNumber(r.qtyProduction)} {r.unit}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {formatNumber(r.qtySales)} {r.unit}
                        </td>
                        <td className="py-3 px-4 text-right text-rose-500 dark:text-rose-300">
                          {formatNumber(r.qtyWaste)} {r.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-bold">
                          {formatNumber(r.totalQty)} {r.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-blue-600 dark:text-sky-300">
                          {formatRp(r.totalValue)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === 'sales' ? (
        <div className="space-y-5">
          {/* Filter Tab Kategori */}
          <div className="boutique-card p-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
              Filter Kategori:
            </span>
            {categoryFilterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedCategory(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  selectedCategory === opt.id
                    ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 border-transparent shadow-xs'
                    : 'bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-blue-100 dark:border-[#1E3A8A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Kartu Ringkasan Per Kategori & Kalkulator Bagi Hasil */}
          {categoryBreakdown.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <PieChart className="w-4 h-4 text-sky-500" strokeWidth={1.75} />
                Rekap & Bagi Hasil Per Kategori
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 tabular-nums">
                {categoryBreakdown.map((catRow) => {
                  const splitCount =
                    investorSplits[catRow.category] ||
                    getDefaultSplitForCategory(catRow.category);
                  const profitPerPerson = catRow.grossProfit / splitCount;
                  return (
                    <div key={catRow.category} className="boutique-card p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-sky-950/60 border border-blue-100 dark:border-[#1E3A8A] text-xs font-extrabold text-blue-600 dark:text-sky-300">
                          {catRow.category}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {formatNumber(catRow.qty)} terjual
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-[11px] text-slate-400">Omzet</p>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {formatRp(catRow.grossRevenue)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Modal (HPP)</p>
                          <p className="font-bold text-slate-600 dark:text-slate-300">
                            {formatRp(catRow.hpp)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Laba Kotor</p>
                          <p className="font-extrabold text-emerald-600 dark:text-emerald-300">
                            {formatRp(catRow.grossProfit)}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-blue-100/80 dark:border-[#1E3A8A] flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <Users className="w-3.5 h-3.5 text-sky-500" strokeWidth={1.75} />
                          Bagi Rata:
                          <input
                            type="number"
                            min="1"
                            max="99"
                            value={splitCount}
                            onChange={(e) =>
                              updateCategorySplit(catRow.category, e.target.value)
                            }
                            className="w-12 h-7 px-1.5 rounded-lg border border-blue-100 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] text-center font-bold text-xs text-slate-900 dark:text-white"
                          />
                          org
                        </label>
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400">Laba / Orang</p>
                          <p className="text-sm font-extrabold text-blue-600 dark:text-sky-300">
                            {formatRp(profitPerPerson)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
            <div className="boutique-card p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase">Omzet Kotor</p>
              <p className="text-2xl font-extrabold mt-1">{formatRp(financeSummary.omzetKotor)}</p>
            </div>
            <div className="boutique-card p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase">Total Diskon</p>
              <p className="text-2xl font-extrabold text-rose-500 dark:text-rose-300 mt-1">
                -{formatRp(financeSummary.totalDiskon)}
              </p>
            </div>
            <div className="boutique-card p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase">
                Omzet Bersih ({financeSummary.matchingOrderCount} trx)
              </p>
              <p className="text-2xl font-extrabold text-blue-600 dark:text-sky-300 mt-1">
                {formatRp(financeSummary.omzetBersih)}
              </p>
            </div>
          </div>

          <div className="boutique-card p-5">
            <h2 className="text-sm font-bold mb-3">Rekap Metode Pembayaran</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              {[
                { key: 'CASH', label: 'Tunai (CASH)', bar: 'bg-emerald-400' },
                { key: 'QRIS', label: 'QRIS', bar: 'bg-sky-400' },
                { key: 'TRANSFER', label: 'Transfer Bank', bar: 'bg-indigo-400' },
              ].map((m) => {
                const row = financeSummary.byPayment[m.key];
                const pct =
                  financeSummary.omzetBersih > 0
                    ? (row.total / financeSummary.omzetBersih) * 100
                    : 0;
                return (
                  <div
                    key={m.key}
                    className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 bg-[#F7FAFC] dark:bg-slate-900/50 space-y-2"
                  >
                    <div className="flex justify-between text-xs font-semibold">
                      <span>
                        {m.label} ({row.count})
                      </span>
                      <span>{pct.toFixed(1)}%</span>
                    </div>
                    <p className="text-base font-extrabold">{formatRp(row.total)}</p>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${Math.round(pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="boutique-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" strokeWidth={1.75} />
              <h2 className="font-bold">Peringkat Penjualan Menu / Varian</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4">#</th>
                    <th className="py-3.5 px-4">Menu / Varian</th>
                    <th className="py-3.5 px-4 text-right">Qty Terjual</th>
                    <th className="py-3.5 px-4 text-right">Omzet</th>
                    <th className="py-3.5 px-4 text-right">HPP</th>
                    <th className="py-3.5 px-4 text-right">Laba Kotor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                  {financeSummary.menuRanking.map((m, i) => (
                    <tr key={`${m.name}-${m.category}`}>
                      <td className="py-3 px-4 font-bold text-slate-400">{i + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold">{m.name}</p>
                        <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                          {m.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-blue-600 dark:text-sky-300">
                        {formatNumber(m.qty)}
                      </td>
                      <td className="py-3 px-4 text-right">{formatRp(m.revenue)}</td>
                      <td className="py-3 px-4 text-right text-slate-400">{formatRp(m.hpp)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-300">
                        {formatRp(m.revenue - m.hpp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rincian Item Terjual (Tersaring sesuai Kategori) */}
          <div className="boutique-card overflow-hidden">
            <div className="px-5 py-4 border-b border-blue-100/80 dark:border-[#1E3A8A] flex items-center justify-between">
              <h2 className="font-bold text-sm sm:text-base">
                Rincian Item Transaksi ({financeSummary.itemRows.length} baris)
              </h2>
            </div>
            {financeSummary.itemRows.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-10">
                Belum ada transaksi pada kategori & periode ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-[#F8FBFF] dark:bg-[#0B1120]/60 border-b border-blue-100 dark:border-[#1E3A8A] text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Invoice & Waktu</th>
                      <th className="py-3 px-4">Menu</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">Qty</th>
                      <th className="py-3 px-4 text-right">Omzet</th>
                      <th className="py-3 px-4 text-right">HPP</th>
                      <th className="py-3 px-4 text-right">Laba</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                    {financeSummary.itemRows.slice(0, 100).map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 px-4">
                          <p className="font-mono font-bold text-xs">{row.invoice_number}</p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTimeWita(row.created_at)}
                          </p>
                        </td>
                        <td className="py-2.5 px-4 font-semibold">{row.product_name}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-[#0B1120] text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-[#1E3A8A]">
                            {row.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold">
                          {formatNumber(row.qty)}
                        </td>
                        <td className="py-2.5 px-4 text-right">{formatRp(row.revenue)}</td>
                        <td className="py-2.5 px-4 text-right text-slate-400">
                          {formatRp(row.hpp)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-300">
                          {formatRp(row.profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 4: KEUNTUNGAN & KERUGIAN */
        <div className="space-y-5 max-w-5xl">
          {/* Rekap Bagi Hasil Per Kategori di Laba Rugi */}
          {categoryBreakdown.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 tabular-nums">
              {categoryBreakdown.map((catRow) => {
                const splitCount =
                  investorSplits[catRow.category] ||
                  getDefaultSplitForCategory(catRow.category);
                const profitPerPerson = catRow.grossProfit / splitCount;
                return (
                  <div key={catRow.category} className="boutique-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-sky-950/60 border border-blue-100 dark:border-[#1E3A8A] text-xs font-extrabold text-blue-600 dark:text-sky-300">
                        {catRow.category}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatNumber(catRow.qty)} pcs
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Omzet − HPP</span>
                      <span className="font-bold">
                        {formatRp(catRow.grossRevenue)} − {formatRp(catRow.hpp)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-extrabold text-emerald-600 dark:text-emerald-300">
                      <span>Laba Kategori</span>
                      <span>{formatRp(catRow.grossProfit)}</span>
                    </div>
                    <div className="pt-2 border-t border-blue-100/80 dark:border-[#1E3A8A] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Pemodal:
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={splitCount}
                          onChange={(e) =>
                            updateCategorySplit(catRow.category, e.target.value)
                          }
                          className="w-12 h-7 px-1.5 rounded-lg border border-blue-100 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] text-center font-bold text-xs text-slate-900 dark:text-white"
                        />
                        org
                      </label>
                      <span className="text-xs font-extrabold text-blue-600 dark:text-sky-300">
                        {formatRp(profitPerPerson)} / org
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div
            className={`rounded-2xl border p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              financeSummary.netProfit >= 0
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                  financeSummary.netProfit >= 0
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {financeSummary.netProfit >= 0 ? (
                  <CheckCircle2 className="w-6 h-6" strokeWidth={1.75} />
                ) : (
                  <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
                )}
              </div>
              <div>
                <span
                  className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide mb-1 ${
                    financeSummary.netProfit >= 0
                      ? 'bg-emerald-500 text-white'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {financeSummary.netProfit >= 0 ? 'STATUS: UNTUNG (PROFIT)' : 'STATUS: RUGI (LOSS)'}
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Periode {formatDateWita(startDate)} s/d {formatDateWita(endDate)}
                </p>
              </div>
            </div>
            <div className="sm:text-right tabular-nums">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Laba / Rugi Bersih
              </p>
              <p
                className={`text-3xl font-extrabold ${
                  financeSummary.netProfit >= 0
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-rose-600 dark:text-rose-300'
                }`}
              >
                {formatRp(financeSummary.netProfit)}
              </p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Net Margin: {financeSummary.netMarginPct.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="boutique-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 bg-[#F0F7FF]/70 dark:bg-slate-800/70">
              <h2 className="font-extrabold text-base">
                Laporan Laba Rugi (Profit & Loss)
              </h2>
            </div>

            <div className="p-5 space-y-4 text-sm tabular-nums">
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Pendapatan Penjualan (Omzet Bersih)
                  </p>
                  <p className="text-xs text-slate-400">
                    Omzet Kotor {formatRp(financeSummary.omzetKotor)} − Diskon{' '}
                    {formatRp(financeSummary.totalDiskon)}
                  </p>
                </div>
                <span className="font-extrabold text-base text-slate-900 dark:text-white">
                  {formatRp(financeSummary.omzetBersih)}
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700 text-indigo-600 dark:text-indigo-300">
                <div>
                  <p className="font-bold">(-) Harga Pokok Penjualan (HPP Aktual)</p>
                  <p className="text-xs opacity-75">Snapshot HPP saat transaksi</p>
                </div>
                <span className="font-bold">-{formatRp(financeSummary.totalHpp)}</span>
              </div>

              <div className="flex justify-between items-center py-3.5 px-4 rounded-2xl bg-[#F0F7FF] dark:bg-slate-900/60 border border-sky-100 dark:border-slate-700">
                <div>
                  <p className="font-extrabold text-blue-700 dark:text-sky-300">
                    (=) Laba Kotor (Gross Profit)
                  </p>
                  <p className="text-xs text-slate-400">
                    Margin Kotor: {financeSummary.grossMarginPct.toFixed(1)}%
                  </p>
                </div>
                <span className="text-lg font-extrabold text-blue-600 dark:text-sky-300">
                  {formatRp(financeSummary.grossProfit)}
                </span>
              </div>

              <div className="pt-2 space-y-2">
                <div className="flex justify-between items-center font-bold text-rose-500 dark:text-rose-300">
                  <span>(-) Biaya Operasional ({expenses.length} item)</span>
                  <span>-{formatRp(financeSummary.totalOperational)}</span>
                </div>
                {financeSummary.expByCategory.length > 0 && (
                  <div className="pl-4 border-l-2 border-rose-200 dark:border-rose-900 space-y-1.5 text-xs text-slate-500 dark:text-slate-300">
                    {financeSummary.expByCategory.map((e) => (
                      <div key={e.category} className="flex justify-between">
                        <span>{e.category}</span>
                        <span className="font-semibold">-{formatRp(e.total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                className={`flex justify-between items-center py-4 px-4 rounded-2xl border-2 ${
                  financeSummary.netProfit >= 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div>
                  <p className="font-extrabold text-base">
                    (=) {financeSummary.netProfit >= 0 ? 'LABA BERSIH (UNTUNG)' : 'RUGI BERSIH (LOSS)'}
                  </p>
                  <p className="text-xs opacity-75">Laba Kotor − Biaya Operasional</p>
                </div>
                <span className="text-xl font-extrabold">
                  {formatRp(financeSummary.netProfit)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
