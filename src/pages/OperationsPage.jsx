import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Factory,
  Calculator,
  ReceiptText,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  History,
  Plus,
  Trash2,
  Save,
  Sparkles,
} from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  formatDateTimeWita,
  formatDateWita,
  formatNumber,
  formatRp,
  getWitaDateString,
} from '../utils/format';
import { getEffectiveHpp } from '../utils/stock';

const EXPENSE_CATEGORIES = [
  'Gas LPG',
  'Token/Tagihan Listrik',
  'Air',
  'Transport/Bensin',
  'Gaji Harian',
  'Lain-lain',
];

export default function OperationsPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [mainTab, setMainTab] = useState('production');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [productions, setProductions] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [expenses, setExpenses] = useState([]);

  // Tab 1: Produksi
  const [prodMode, setProdMode] = useState('VARIANT'); // 'VARIANT' | 'REPACK' | 'BASE'
  const [prodCategoryFilter, setProdCategoryFilter] = useState('Semua');
  const [selectedBaseId, setSelectedBaseId] = useState('');
  const [baseBatchQty, setBaseBatchQty] = useState('1000');
  const [baseNotes, setBaseNotes] = useState('');
  const [variantGroupId, setVariantGroupId] = useState('');
  const [variantQtys, setVariantQtys] = useState({});
  const [multiNotes, setMultiNotes] = useState('');
  const [wasteQty, setWasteQty] = useState('');
  const [wasteNotes, setWasteNotes] = useState('');

  // Tab 2: Simulasi HPP (Adonan Utama + Bahan Tambahan Opsional + Overhead)
  const [simName, setSimName] = useState('');
  const [simBaseId, setSimBaseId] = useState('');
  const [simBaseQty, setSimBaseQty] = useState('30');
  const [simOverhead, setSimOverhead] = useState('1200');
  const [simTargetMargin, setSimTargetMargin] = useState('60');
  const [simTargetPrice, setSimTargetPrice] = useState('');
  const [simRows, setSimRows] = useState([]);

  // Tab 3: Biaya Operasional
  const [expDate, setExpDate] = useState(() => getWitaDateString());
  const [expCategory, setExpCategory] = useState('Gas LPG');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPayment, setExpPayment] = useState('CASH');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodData, recData, ingData, histData, simData, expData] =
        await Promise.all([
          db.getProducts(),
          db.getProductRecipes(),
          db.getIngredients(),
          db.getProductions(100),
          db.getHppSimulations(),
          db.getOperationalExpenses(),
        ]);

      setProducts(prodData);
      setRecipes(recData);
      setIngredients(ingData);
      setProductions(histData);
      setSimulations(simData);
      setExpenses(expData);

      const bases = prodData.filter((p) => p.item_type === 'BASE');
      if (bases.length > 0 && !selectedBaseId) {
        setSelectedBaseId(bases[0].id);
        setBaseBatchQty(String(bases[0].batch_yield || 1000));
      }
      if (bases.length > 0 && !simBaseId) {
        setSimBaseId(bases[0].id);
      }
      if (bases.length > 0 && !variantGroupId) {
        const withBatch = bases.find((b) =>
          prodData.some(
            (p) =>
              p.item_type === 'VARIANT' &&
              p.parent_base_id === b.id &&
              p.production_type === 'BATCH'
          )
        );
        setVariantGroupId((withBatch || bases[0]).id);
      }
    } catch (err) {
      showToast(err.message || 'Gagal memuat data operasional.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedBaseId, simBaseId, variantGroupId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ingredientsMap = useMemo(
    () => new Map(ingredients.map((i) => [i.id, i])),
    [ingredients]
  );
  const productsMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const baseProducts = useMemo(
    () => products.filter((p) => p.item_type === 'BASE'),
    [products]
  );

  // ---------- TAB 1A: PRODUKSI ADONAN UTAMA (BASE) ----------
  const selectedBase = productsMap.get(selectedBaseId) || null;
  const numericBaseQty = Math.max(0, Number(baseBatchQty) || 0);

  const baseRequirements = useMemo(() => {
    if (!selectedBase) return [];
    const yieldVal = Math.max(1, Number(selectedBase.batch_yield) || 1);
    const multiplier = numericBaseQty / yieldVal;

    return recipes
      .filter((r) => r.product_id === selectedBase.id && r.ingredient_id)
      .map((r) => {
        const ing = ingredientsMap.get(r.ingredient_id);
        const needed = Number(r.qty_required) * multiplier;
        const available = Number(ing?.current_stock) || 0;
        return {
          key: `ing:${r.ingredient_id}`,
          name: ing?.name || 'Bahan',
          unit: ing?.unit || '',
          needed,
          available,
          enough: available >= needed,
          cost: needed * (Number(ing?.cost_per_unit) || 0),
        };
      });
  }, [selectedBase, recipes, ingredientsMap, numericBaseQty]);

  const baseTotalCost = baseRequirements.reduce((s, r) => s + r.cost, 0);
  const baseHppPerUnit = numericBaseQty > 0 ? baseTotalCost / numericBaseQty : 0;
  const baseAllEnough =
    baseRequirements.length > 0 &&
    baseRequirements.every((r) => r.enough) &&
    numericBaseQty > 0;

  const handleProduceBase = async (e) => {
    e.preventDefault();
    if (!selectedBaseId || !baseAllEnough) return;
    setBusy(true);
    try {
      const res = await db.processBatchProduction({
        product_id: selectedBaseId,
        batch_qty: numericBaseQty,
        notes: baseNotes.trim(),
        production_type: 'BASE',
        waste_qty: Math.max(0, Number(wasteQty) || 0),
        waste_notes: wasteNotes.trim(),
      });
      showToast(
        `Produksi ${formatNumber(res.batch_qty)} ${selectedBase?.unit || ''} "${
          res.product_name
        }" selesai!`
      );
      setBaseNotes('');
      setWasteQty('');
      setWasteNotes('');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal memproses produksi adonan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // ---------- TAB 1B: PRODUKSI MULTI-VARIAN / REPACK ----------
  const groupBatchVariants = useMemo(
    () =>
      products.filter((p) => {
        if (p.item_type !== 'VARIANT' || p.production_type !== 'BATCH') return false;
        const matchCat =
          prodCategoryFilter === 'Semua' || p.category === prodCategoryFilter;
        if (!matchCat) return false;
        if (prodMode === 'REPACK') return true;
        return !variantGroupId || p.parent_base_id === variantGroupId;
      }),
    [products, variantGroupId, prodCategoryFilter, prodMode]
  );

  const groupDirectVariantsCount = useMemo(
    () =>
      products.filter(
        (p) =>
          p.item_type === 'VARIANT' &&
          p.production_type === 'DIRECT' &&
          p.parent_base_id === variantGroupId
      ).length,
    [products, variantGroupId]
  );

  const multiCalc = useMemo(() => {
    const ingTotals = new Map();
    const subTotals = new Map();
    const variantBreakdown = [];

    for (const v of groupBatchVariants) {
      const qty = Math.max(0, Number(variantQtys[v.id]) || 0);
      if (qty <= 0) continue;

      const recs = recipes.filter((r) => r.product_id === v.id);
      let vCost = 0;
      for (const r of recs) {
        const needed = Number(r.qty_required) * qty;
        if (r.ingredient_id) {
          const ing = ingredientsMap.get(r.ingredient_id);
          ingTotals.set(r.ingredient_id, (ingTotals.get(r.ingredient_id) || 0) + needed);
          vCost += needed * (Number(ing?.cost_per_unit) || 0);
        } else if (r.sub_product_id) {
          const sub = productsMap.get(r.sub_product_id);
          subTotals.set(r.sub_product_id, (subTotals.get(r.sub_product_id) || 0) + needed);
          vCost += needed * getEffectiveHpp(sub);
        }
      }
      variantBreakdown.push({ product: v, qty, totalCost: vCost });
    }

    const needList = [];
    for (const [subId, needed] of subTotals.entries()) {
      const sub = productsMap.get(subId);
      const available = Number(sub?.current_stock) || 0;
      needList.push({
        key: `sub:${subId}`,
        kind: 'Adonan Utama',
        name: sub?.name || 'Base',
        unit: sub?.unit || '',
        needed,
        available,
        enough: available >= needed,
      });
    }
    for (const [ingId, needed] of ingTotals.entries()) {
      const ing = ingredientsMap.get(ingId);
      const available = Number(ing?.current_stock) || 0;
      needList.push({
        key: `ing:${ingId}`,
        kind: 'Bahan Tambahan',
        name: ing?.name || 'Bahan',
        unit: ing?.unit || '',
        needed,
        available,
        enough: available >= needed,
      });
    }

    const totalCost = variantBreakdown.reduce((s, x) => s + x.totalCost, 0);
    const allEnough =
      variantBreakdown.length > 0 &&
      needList.length > 0 &&
      needList.every((n) => n.enough);

    return { variantBreakdown, needList, totalCost, allEnough };
  }, [groupBatchVariants, variantQtys, recipes, ingredientsMap, productsMap]);

  const handleProduceMultiVariant = async (e) => {
    e.preventDefault();
    if (!multiCalc.allEnough) return;
    setBusy(true);
    try {
      const payload = multiCalc.variantBreakdown.map((vb, idx) => ({
        product_id: vb.product.id,
        qty: vb.qty,
        production_type: prodMode === 'REPACK' ? 'REPACK' : 'VARIANT',
        waste_qty: idx === 0 ? Math.max(0, Number(wasteQty) || 0) : 0,
        waste_notes: idx === 0 ? wasteNotes.trim() : '',
      }));
      const results = await db.processMultiVariantProduction({
        variants: payload,
        production_type: prodMode === 'REPACK' ? 'REPACK' : 'VARIANT',
        notes:
          multiNotes.trim() ||
          (prodMode === 'REPACK' ? 'Repack Snack' : 'Produksi Batch Varian'),
      });
      showToast(
        `Berhasil memproduksi ${results.length} varian sekaligus! Stok & Actual HPP diperbarui.`
      );
      setVariantQtys({});
      setMultiNotes('');
      setWasteQty('');
      setWasteNotes('');
      await loadData();
      setVariantQtys({});
      setMultiNotes('');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal memproses produksi varian.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // ---------- TAB 2: SIMULASI HPP (ADONAN UTAMA + BAHAN TAMBAHAN OPSIONAL) ----------
  const simSelectedBase = productsMap.get(simBaseId) || null;
  const simBaseCost = useMemo(() => {
    if (!simSelectedBase) return 0;
    return (Number(simBaseQty) || 0) * getEffectiveHpp(simSelectedBase);
  }, [simSelectedBase, simBaseQty]);

  const simExtraCost = useMemo(
    () =>
      simRows.reduce(
        (sum, r) => sum + (Number(r.qty) || 0) * (Number(r.unit_cost) || 0),
        0
      ),
    [simRows]
  );

  const simNumericOverhead = Math.max(0, Number(simOverhead) || 0);
  const simTotalHpp = simBaseCost + simExtraCost + simNumericOverhead;
  const simMarginNum = Math.min(95, Math.max(0, Number(simTargetMargin) || 0));
  const simRecPrice =
    Math.ceil(
      (simMarginNum >= 100 ? simTotalHpp : simTotalHpp / (1 - simMarginNum / 100)) / 500
    ) * 500;
  const simEffectivePrice =
    Number(simTargetPrice) > 0 ? Number(simTargetPrice) : simRecPrice;
  const simProfit = simEffectivePrice - simTotalHpp;
  const simProfitPct =
    simEffectivePrice > 0 ? (simProfit / simEffectivePrice) * 100 : 0;

  const handleSaveSim = async (e) => {
    e.preventDefault();
    if (!simName.trim()) return;
    setBusy(true);
    try {
      await db.createHppSimulation({
        menu_name: simName.trim(),
        base_id: simBaseId || null,
        base_qty: Number(simBaseQty) || 0,
        target_selling_price: simEffectivePrice,
        overhead_cost: simNumericOverhead,
        ingredients_json: simRows,
        total_hpp: simTotalHpp,
      });
      showToast('Simulasi HPP tersimpan (stok gudang tidak berubah).');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan simulasi.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // ---------- TAB 3: BIAYA OPERASIONAL ----------
  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses]
  );

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    if (!expDesc.trim() || (Number(expAmount) || 0) <= 0) {
      showToast('Isi deskripsi dan nominal biaya > 0.', 'error');
      return;
    }
    setBusy(true);
    try {
      await db.createOperationalExpense({
        expense_date: expDate,
        category: expCategory,
        description: expDesc.trim(),
        amount: Number(expAmount),
        payment_method: expPayment,
        created_by: profile?.id || null,
      });
      showToast('Biaya operasional berhasil dicatat!');
      setExpDesc('');
      setExpAmount('');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal mencatat biaya operasional.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Hapus catatan biaya operasional ini?')) return;
    try {
      await db.deleteOperationalExpense(id);
      showToast('Catatan biaya dihapus.');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus biaya.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Produksi, Simulasi HPP & Biaya
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Produksi Adonan Utama & Varian, simulasi HPP 3 tingkat, serta pencatatan biaya operasional
        </p>
      </div>

      {/* Segmented Pill Tabs */}
      <div className="segmented-tabs">
        {[
          { id: 'production', label: 'Produksi Batch', icon: Factory },
          { id: 'hpp', label: 'Simulasi HPP', icon: Calculator },
          { id: 'expenses', label: 'Biaya Operasional', icon: ReceiptText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setMainTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                mainTab === t.id ? 'segmented-tab-active' : 'segmented-tab-idle'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 text-blue-600 dark:text-sky-400 animate-spin" strokeWidth={1.75} />
        </div>
      ) : mainTab === 'production' ? (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="segmented-tabs">
              <button
                onClick={() => setProdMode('VARIANT')}
                className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition-all ${
                  prodMode === 'VARIANT' ? 'segmented-tab-active' : 'segmented-tab-idle'
                }`}
              >
                <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                Produksi Varian
              </button>
              <button
                onClick={() => {
                  setProdMode('REPACK');
                  setProdCategoryFilter('Snack');
                }}
                className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition-all ${
                  prodMode === 'REPACK' ? 'segmented-tab-active' : 'segmented-tab-idle'
                }`}
              >
                <Factory className="w-3.5 h-3.5" strokeWidth={1.75} />
                Repack Snack
              </button>
              <button
                onClick={() => setProdMode('BASE')}
                className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition-all ${
                  prodMode === 'BASE' ? 'segmented-tab-active' : 'segmented-tab-idle'
                }`}
              >
                <Factory className="w-3.5 h-3.5" strokeWidth={1.75} />
                Adonan Utama
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['Semua', 'Makanan', 'Kue', 'Minuman', 'Snack'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setProdCategoryFilter(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                    prodCategoryFilter === cat
                      ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 border-transparent'
                      : 'bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 border-blue-100 dark:border-[#1E3A8A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 boutique-card p-5 self-start">
              {prodMode === 'VARIANT' || prodMode === 'REPACK' ? (
                <form onSubmit={handleProduceMultiVariant} className="space-y-4">
                  {prodMode === 'VARIANT' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Pilih Adonan Utama (BASE)
                      </label>
                      <select
                        value={variantGroupId}
                        onChange={(e) => {
                          setVariantGroupId(e.target.value);
                          setVariantQtys({});
                        }}
                        className="boutique-input font-semibold"
                      >
                        {baseProducts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} (Stok: {formatNumber(b.current_stock)} {b.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Isi Hasil Jadi Menu Varian ({groupBatchVariants.length} varian BATCH):
                    </p>
                    {groupBatchVariants.length === 0 ? (
                      <div className="rounded-xl bg-sky-50 dark:bg-slate-900/60 border border-blue-100 dark:border-blue-900 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {groupDirectVariantsCount > 0
                          ? `Adonan ini memiliki ${groupDirectVariantsCount} varian bertipe DIRECT (otomatis dipotong langsung saat transaksi di POS Kasir).`
                          : 'Belum ada Menu Varian bertipe BATCH untuk adonan ini.'}
                      </div>
                    ) : (
                      groupBatchVariants.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">{v.name}</p>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              Stok: {formatNumber(v.current_stock)} {v.unit} • HPP:{' '}
                              {formatRp(v.estimated_hpp)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={variantQtys[v.id] || ''}
                              onChange={(e) =>
                                setVariantQtys((prev) => ({
                                  ...prev,
                                  [v.id]: e.target.value,
                                }))
                              }
                              placeholder="0"
                              className="boutique-input h-10 w-20 text-right font-bold tabular-nums"
                            />
                            <span className="text-xs text-slate-400 w-8">{v.unit}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Susut / Waste Qty (Opsional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={wasteQty}
                        onChange={(e) => setWasteQty(e.target.value)}
                        placeholder="0"
                        className="boutique-input h-10 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Catatan Susut / Remahan
                      </label>
                      <input
                        type="text"
                        value={wasteNotes}
                        onChange={(e) => setWasteNotes(e.target.value)}
                        placeholder="Misal: 48 pouch dari 50"
                        className="boutique-input h-10 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Catatan Batch (Opsional)
                    </label>
                    <input
                      type="text"
                      value={multiNotes}
                      onChange={(e) => setMultiNotes(e.target.value)}
                      placeholder={
                        prodMode === 'REPACK'
                          ? 'Misal: Repack 1 bal 5 kg'
                          : 'Misal: Produksi cookies pagi'
                      }
                      className="boutique-input"
                    />
                  </div>

                  {multiCalc.needList.length > 0 && (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {multiCalc.needList.map((req) => (
                        <div
                          key={req.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs tabular-nums ${
                            req.enough
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-200'
                              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {req.enough ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                            ) : (
                              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                            )}
                            <span className="font-semibold truncate">{req.name}</span>
                          </div>
                          <span className="font-bold shrink-0">
                            {formatNumber(req.needed)} / {formatNumber(req.available)}{' '}
                            {req.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-3.5 flex items-center justify-between text-xs tabular-nums">
                    <span>Estimasi Biaya Batch</span>
                    <span className="text-base font-extrabold text-sky-400">
                      {formatRp(multiCalc.totalCost)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={!multiCalc.allEnough || busy}
                    className="boutique-btn-primary w-full rounded-full"
                  >
                    {busy ? 'Memproses...' : 'Proses Produksi Varian'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleProduceBase} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Pilih Adonan Utama (BASE)
                    </label>
                    <select
                      value={selectedBaseId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedBaseId(nextId);
                        const found = productsMap.get(nextId);
                        if (found) setBaseBatchQty(String(found.batch_yield || 1000));
                      }}
                      className="boutique-input font-semibold"
                    >
                      {baseProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Stok: {formatNumber(p.current_stock)} {p.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Jumlah Hasil Adonan ({selectedBase?.unit || 'unit'})
                      </label>
                      {selectedBase && (
                        <div className="flex gap-1">
                          {[0.5, 1, 2].map((mult) => (
                            <button
                              key={mult}
                              type="button"
                              onClick={() =>
                                setBaseBatchQty(
                                  String((Number(selectedBase.batch_yield) || 1) * mult)
                                )
                              }
                              className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-sky-300 text-[10px] font-bold"
                            >
                              {mult}x
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={baseBatchQty}
                      onChange={(e) => setBaseBatchQty(e.target.value)}
                      className="boutique-input font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Catatan Produksi (Opsional)
                    </label>
                    <input
                      type="text"
                      value={baseNotes}
                      onChange={(e) => setBaseNotes(e.target.value)}
                      placeholder="Catatan produksi adonan..."
                      className="boutique-input"
                    />
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {baseRequirements.map((req) => (
                      <div
                        key={req.key}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs tabular-nums ${
                          req.enough
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-200'
                            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-200'
                        }`}
                      >
                        <span className="font-semibold truncate">{req.name}</span>
                        <span className="font-bold">
                          {formatNumber(req.needed)} / {formatNumber(req.available)}{' '}
                          {req.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-3.5 flex items-center justify-between text-xs tabular-nums">
                    <span>Biaya: {formatRp(baseTotalCost)}</span>
                    <span className="font-extrabold text-sky-400">
                      HPP: {formatRp(baseHppPerUnit, true)}/{selectedBase?.unit}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={!baseAllEnough || busy}
                    className="boutique-btn-primary w-full rounded-full"
                  >
                    {busy ? 'Memproses...' : 'Proses Produksi Adonan'}
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-3 boutique-card overflow-hidden">
              <div className="px-5 py-4 border-b border-blue-100 dark:border-blue-900 flex items-center gap-2">
                <History className="w-4 h-4 text-sky-500" strokeWidth={1.75} />
                <h2 className="font-bold text-slate-900 dark:text-white">Riwayat Produksi</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FBFF] dark:bg-slate-800/80 border-b border-blue-100 dark:border-blue-900 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Waktu</th>
                      <th className="py-3 px-4">Item</th>
                      <th className="py-3 px-4 text-right">Qty</th>
                      <th className="py-3 px-4 text-right">Biaya</th>
                      <th className="py-3 px-4 text-right">HPP/Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-50 dark:divide-slate-800 tabular-nums">
                    {productions
                      .filter(
                        (prod) =>
                          prodCategoryFilter === 'Semua' ||
                          (prod.category || productsMap.get(prod.product_id)?.category) ===
                            prodCategoryFilter
                      )
                      .map((prod) => (
                      <tr key={prod.id}>
                        <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">
                          {formatDateTimeWita(prod.created_at)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold">{prod.products?.name || '-'}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {prod.production_type && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300">
                                {prod.production_type}
                              </span>
                            )}
                            {Number(prod.waste_qty) > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300">
                                Susut: {formatNumber(prod.waste_qty)}
                                {prod.waste_notes ? ` (${prod.waste_notes})` : ''}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-blue-600 dark:text-sky-400">
                          +{formatNumber(prod.batch_qty)} {prod.products?.unit || ''}
                        </td>
                        <td className="py-3 px-4 text-right">{formatRp(prod.total_cost)}</td>
                        <td className="py-3 px-4 text-right font-bold">
                          {formatRp(
                            prod.hpp_per_unit,
                            prod.products?.item_type === 'BASE'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : mainTab === 'hpp' ? (
        /* TAB 2: SIMULASI HPP (ADONAN UTAMA + BAHAN TAMBAHAN OPSIONAL) */
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form onSubmit={handleSaveSim} className="xl:col-span-2 boutique-card p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nama Menu Varian Simulasi
                </label>
                <input
                  type="text"
                  required
                  value={simName}
                  onChange={(e) => setSimName(e.target.value)}
                  placeholder="Contoh: Kopi Susu Caramel"
                  className="boutique-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Biaya Kemasan & Overhead (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={simOverhead}
                  onChange={(e) => setSimOverhead(e.target.value)}
                  className="boutique-input tabular-nums"
                />
              </div>
            </div>

            {/* Adonan Utama */}
            <div className="p-4 rounded-2xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-600 dark:text-sky-400">
                  1. Pilih Adonan Utama (BASE) & Takaran
                </span>
                <span className="text-xs font-bold tabular-nums">
                  Biaya Adonan: {formatRp(simBaseCost)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={simBaseId}
                  onChange={(e) => setSimBaseId(e.target.value)}
                  className="boutique-input sm:col-span-2"
                >
                  <option value="">-- Tanpa Adonan Utama --</option>
                  {baseProducts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({formatRp(getEffectiveHpp(b), true)}/{b.unit})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={simBaseQty}
                    onChange={(e) => setSimBaseQty(e.target.value)}
                    className="boutique-input tabular-nums"
                  />
                  <span className="text-xs font-semibold text-slate-400 w-10">
                    {simSelectedBase?.unit || 'gr'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bahan Tambahan Opsional */}
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold">2. Bahan Tambahan / Topping (Opsional)</span>
                <p className="text-[11px] text-slate-400">
                  Kosongkan untuk simulasi varian polos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const first = ingredients[0];
                  setSimRows((prev) => [
                    ...prev,
                    {
                      ingredient_id: first?.id || '',
                      name: first?.name || 'Bahan',
                      unit: first?.unit || 'gram',
                      qty: '10',
                      unit_cost: String(first?.cost_per_unit || 0),
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                Tambah Topping
              </button>
            </div>

            {simRows.length > 0 && (
              <div className="space-y-2">
                {simRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-2xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                  >
                    <select
                      value={row.ingredient_id}
                      onChange={(e) => {
                        const ing = ingredientsMap.get(e.target.value);
                        setSimRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? {
                                  ...r,
                                  ingredient_id: e.target.value,
                                  name: ing?.name || r.name,
                                  unit: ing?.unit || r.unit,
                                  unit_cost: String(ing?.cost_per_unit || 0),
                                }
                              : r
                          )
                        );
                      }}
                      className="boutique-input h-10 sm:col-span-5 text-xs sm:text-sm"
                    >
                      <option value="">-- Bahan Custom --</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      value={row.qty}
                      onChange={(e) =>
                        setSimRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r))
                        )
                      }
                      className="boutique-input h-10 sm:col-span-2 text-xs sm:text-sm tabular-nums"
                    />
                    <input
                      type="number"
                      step="any"
                      value={row.unit_cost}
                      onChange={(e) =>
                        setSimRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, unit_cost: e.target.value } : r
                          )
                        )
                      }
                      className="boutique-input h-10 sm:col-span-3 text-xs sm:text-sm tabular-nums"
                    />
                    <div className="sm:col-span-2 flex items-center justify-end gap-2">
                      <span className="text-xs font-bold tabular-nums">
                        {formatRp((Number(row.qty) || 0) * (Number(row.unit_cost) || 0))}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSimRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-blue-100 dark:border-blue-900">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Target Margin (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="95"
                  value={simTargetMargin}
                  onChange={(e) => setSimTargetMargin(e.target.value)}
                  className="boutique-input tabular-nums"
                />
                <p className="text-[11px] text-blue-600 dark:text-sky-400 mt-1.5 font-semibold tabular-nums">
                  Rekomendasi Harga: {formatRp(simRecPrice)}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Harga Jual Pilihan (Rp, opsional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={simTargetPrice}
                  onChange={(e) => setSimTargetPrice(e.target.value)}
                  placeholder={String(simRecPrice)}
                  className="boutique-input tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={busy} className="boutique-btn-primary rounded-full">
                <Save className="w-4 h-4" strokeWidth={1.75} />
                Simpan Simulasi
              </button>
            </div>
          </form>

          <div className="space-y-5">
            <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-5 shadow-lg space-y-3 tabular-nums">
              <div className="flex items-center gap-2 text-sky-400">
                <Sparkles className="w-5 h-5" strokeWidth={1.75} />
                <h2 className="font-bold">Hasil Simulasi HPP</h2>
              </div>
              <div className="space-y-1.5 text-sm border-b border-slate-700 pb-3">
                <div className="flex justify-between text-slate-300">
                  <span>Adonan Utama</span>
                  <span>{formatRp(simBaseCost)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Bahan Tambahan</span>
                  <span>{formatRp(simExtraCost)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Overhead & Kemasan</span>
                  <span>{formatRp(simNumericOverhead)}</span>
                </div>
                <div className="flex justify-between font-extrabold text-base pt-1">
                  <span>Total HPP</span>
                  <span className="text-sky-400">{formatRp(simTotalHpp)}</span>
                </div>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Harga Jual</span>
                  <span className="font-bold">{formatRp(simEffectivePrice)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Estimasi Laba</span>
                  <span className="font-extrabold text-emerald-400">
                    {formatRp(simProfit)} ({simProfitPct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>

            <div className="boutique-card p-4 space-y-2.5">
              <h3 className="font-bold text-sm">Simulasi Tersimpan</h3>
              {simulations.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Belum ada simulasi.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {simulations.map((sim) => (
                    <div
                      key={sim.id}
                      className="flex items-start justify-between gap-2 p-3 rounded-2xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSimName(sim.menu_name);
                          setSimBaseId(sim.base_id || '');
                          setSimBaseQty(String(sim.base_qty || 0));
                          setSimOverhead(String(sim.overhead_cost || 0));
                          setSimTargetPrice(String(sim.target_selling_price || ''));
                          setSimRows(sim.ingredients_json || []);
                        }}
                        className="text-left flex-1"
                      >
                        <p className="text-sm font-bold">{sim.menu_name}</p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          HPP: {formatRp(sim.total_hpp)} • Jual:{' '}
                          {formatRp(sim.target_selling_price)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await db.deleteHppSimulation(sim.id);
                          await loadData();
                        }}
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* TAB 3: BIAYA OPERASIONAL */
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form onSubmit={handleCreateExpense} className="lg:col-span-2 boutique-card p-5 space-y-4 self-start">
            <div className="flex items-center gap-2.5 pb-3 border-b border-blue-100 dark:border-blue-900">
              <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300 border border-rose-100 dark:border-rose-900 flex items-center justify-center">
                <ReceiptText className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="font-bold">Catat Biaya Operasional</h2>
                <p className="text-xs text-slate-400">Pengeluaran non-bahan baku</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="boutique-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Metode Bayar
                </label>
                <select
                  value={expPayment}
                  onChange={(e) => setExpPayment(e.target.value)}
                  className="boutique-input"
                >
                  <option value="CASH">Tunai (CASH)</option>
                  <option value="QRIS">QRIS</option>
                  <option value="TRANSFER">Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Kategori Biaya
              </label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="boutique-input font-semibold"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Keterangan
              </label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Contoh: Beli Gas LPG 3kg"
                className="boutique-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min="1"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="22000"
                className="boutique-input font-bold tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="boutique-btn-primary w-full rounded-full"
            >
              {busy ? 'Menyimpan...' : 'Simpan Biaya Operasional'}
            </button>
          </form>

          <div className="lg:col-span-3 boutique-card overflow-hidden">
            <div className="px-5 py-4 border-b border-blue-100 dark:border-blue-900 flex items-center justify-between gap-2">
              <h2 className="font-bold">Daftar Biaya Operasional</h2>
              <span className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-300 tabular-nums">
                Total: {formatRp(totalExpenses)}
              </span>
            </div>
            {expenses.length === 0 ? (
              <div className="text-center py-14 px-4">
                <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-slate-700/60 text-rose-400 flex items-center justify-center mx-auto mb-3">
                  <ReceiptText className="w-7 h-7" strokeWidth={1.75} />
                </div>
                <p className="text-sm font-bold">Belum Ada Catatan Biaya</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FBFF] dark:bg-slate-800/80 border-b border-blue-100 dark:border-blue-900 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4">Keterangan</th>
                      <th className="py-3 px-4">Metode</th>
                      <th className="py-3 px-4 text-right">Nominal</th>
                      <th className="py-3 px-4 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-50 dark:divide-slate-800">
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">
                          {formatDateWita(ex.expense_date)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800">
                            {ex.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium">{ex.description}</td>
                        <td className="py-3 px-4 text-xs text-slate-400">{ex.payment_method}</td>
                        <td className="py-3 px-4 text-right font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                          {formatRp(ex.amount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteExpense(ex.id)}
                            className="p-1.5 rounded-full text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
