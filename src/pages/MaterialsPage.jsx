import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Warehouse,
  ShoppingCart,
  Plus,
  SlidersHorizontal,
  Edit2,
  Trash2,
  Search,
  History,
  Eye,
  Receipt,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Package,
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
import { getEffectiveHpp, getProductAvailableQty } from '../utils/stock';
import Modal from '../components/Modal';

const UNITS = ['gram', 'ml', 'pcs', 'potong', 'butir', 'lembar', 'kg', 'liter', 'buah', 'sachet'];
const PURCHASE_UNIT_PRESETS = ['Bungkus', 'Botol', 'Dus', 'Sak', 'Bal', 'Karung', 'Krat', 'Renteng', 'Pack', 'pcs'];
const ING_CATEGORIES = ['Makanan', 'Minuman', 'Snack', 'Kemasan / Umum'];
const PRODUCT_CATEGORIES = ['Kue', 'Makanan', 'Minuman', 'Snack', 'Kemasan / Paket'];

const MOVEMENT_BADGE = {
  IN: {
    label: 'Masuk (Belanja)',
    cls: 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  OUT_PRODUCTION: {
    label: 'Keluar Produksi',
    cls: 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  },
  OUT_SALES: {
    label: 'Keluar Penjualan',
    cls: 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  },
  ADJUSTMENT: {
    label: 'Opname',
    cls: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  WASTE: {
    label: 'Waste / Rusak',
    cls: 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
};

export default function MaterialsPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('stock');
  const [ingredients, setIngredients] = useState([]);
  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [movements, setMovements] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [ingCategoryFilter, setIngCategoryFilter] = useState('Semua');
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategoryFilter, setProdCategoryFilter] = useState('Semua');
  const [showMovementsModal, setShowMovementsModal] = useState(false);

  const [adjustProdTarget, setAdjustProdTarget] = useState(null);
  const [adjustProdQty, setAdjustProdQty] = useState('');
  const [adjustProdNotes, setAdjustProdNotes] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingIng, setEditingIng] = useState(null);
  const [ingForm, setIngForm] = useState({
    name: '',
    category: 'Makanan',
    unit: 'gram',
    purchase_unit: '',
    purchase_conversion: '1',
    current_stock: '0',
    min_stock: '100',
    cost_per_unit: '0',
  });

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustType, setAdjustType] = useState('ADJUSTMENT');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');

  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState(() => getWitaDateString());
  const [supplierName, setSupplierName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [purchaseNotes, setPurchaseNotes] = useState('');
  const [purchaseItems, setPurchaseItems] = useState([]);
  const [detailPurchase, setDetailPurchase] = useState(null);

  // Sub-form cepat "+ Tambah Bahan Baru" di dalam Modal Pembelian
  const [quickIngOpen, setQuickIngOpen] = useState(false);
  const [quickIngRowIdx, setQuickIngRowIdx] = useState(null);
  const [quickIngSaving, setQuickIngSaving] = useState(false);
  const [quickIngForm, setQuickIngForm] = useState({
    name: '',
    category: 'Makanan',
    unit: 'gram',
    min_stock: '0',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ingData, prodData, recData, bunData, movData, purData] = await Promise.all([
        db.getIngredients(),
        db.getProducts(),
        db.getProductRecipes(),
        db.getProductBundles(),
        db.getStockMovements(200),
        db.getPurchases(100),
      ]);
      setIngredients(ingData);
      setProducts(prodData);
      setRecipes(recData);
      setBundles(bunData);
      setMovements(movData);
      setPurchases(purData);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data bahan & pembelian.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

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

  const openCreateIng = () => {
    setEditingIng(null);
    setIngForm({
      name: '',
      category: ingCategoryFilter !== 'Semua' ? ingCategoryFilter : 'Makanan',
      unit: 'gram',
      purchase_unit: '',
      purchase_conversion: '1',
      current_stock: '0',
      min_stock: '100',
      cost_per_unit: '0',
    });
    setFormOpen(true);
  };

  const openEditIng = (ing) => {
    setEditingIng(ing);
    const conv = ing.conversion_factor || ing.purchase_conversion || 1;
    setIngForm({
      name: ing.name,
      category: ing.category || 'Makanan',
      unit: ing.unit,
      purchase_unit: ing.purchase_unit || '',
      purchase_conversion: String(conv),
      current_stock: String(ing.current_stock),
      min_stock: String(ing.min_stock),
      cost_per_unit: String(ing.cost_per_unit),
    });
    setFormOpen(true);
  };

  const handleSaveIngredient = async (e) => {
    e.preventDefault();
    if (!ingForm.name.trim()) return;
    setSaving(true);
    try {
      const cleanPurchaseUnit = ingForm.purchase_unit.trim();
      const convVal = cleanPurchaseUnit
        ? Math.max(0.0001, Number(ingForm.purchase_conversion) || 1)
        : 1;
      const payload = {
        name: ingForm.name.trim(),
        category: ingForm.category || 'Makanan',
        unit: ingForm.unit.trim() || 'gram',
        purchase_unit: cleanPurchaseUnit,
        purchase_conversion: convVal,
        conversion_factor: convVal,
        min_stock: Math.round(Math.max(0, Number(ingForm.min_stock) || 0)),
        cost_per_unit: Math.max(0, Number(ingForm.cost_per_unit) || 0),
        updated_at: new Date().toISOString(),
      };
      if (editingIng) {
        await db.updateIngredient(editingIng.id, payload);
        showToast('Data bahan baku diperbarui.');
      } else {
        await db.createIngredient({
          ...payload,
          current_stock: Math.round(Math.max(0, Number(ingForm.current_stock) || 0)),
        });
        showToast('Bahan baku baru ditambahkan.');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan bahan baku.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIngredient = async (ing) => {
    if (!window.confirm(`Hapus bahan baku "${ing.name}"?`)) return;
    try {
      await db.deleteIngredient(ing.id);
      showToast('Bahan baku dihapus.');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus bahan baku.', 'error');
    }
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      await db.adjustIngredientStock({
        ingredient_id: adjustTarget.id,
        type: adjustType,
        qty: Number(adjustQty),
        notes: adjustNotes.trim(),
      });
      showToast(`Penyesuaian stok "${adjustTarget.name}" tersimpan.`);
      setAdjustTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan opname.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openNewPurchaseModal = () => {
    const today = getWitaDateString();
    setPurchaseDate(today);
    setSupplierName('');
    setPaymentMethod('CASH');
    setPurchaseNotes('');
    setQuickIngOpen(false);
    setQuickIngRowIdx(null);
    setQuickIngForm({ name: '', category: 'Makanan', unit: 'gram', min_stock: '0' });
    const firstIng = ingredients[0];
    const firstConv = Number(firstIng?.conversion_factor || firstIng?.purchase_conversion || 1);
    const hasPack = Boolean(firstIng?.purchase_unit && firstConv > 1);
    setPurchaseItems(
      firstIng
        ? [{ ingredient_id: firstIng.id, buy_unit_mode: hasPack ? 'PACK' : 'SMALL', qty: '', total_cost: '' }]
        : []
    );
    setPurchaseModalOpen(true);
  };

  const openQuickIngredientForm = (rowIdx = null) => {
    setQuickIngRowIdx(rowIdx);
    setQuickIngForm({ name: '', category: 'Makanan', unit: 'gram', min_stock: '0' });
    setQuickIngOpen(true);
  };

  const handleSaveQuickIngredient = async () => {
    if (!quickIngForm.name.trim()) {
      showToast('Nama bahan wajib diisi.', 'error');
      return;
    }
    setQuickIngSaving(true);
    try {
      const saved = await db.saveIngredient({
        name: quickIngForm.name.trim(),
        category: quickIngForm.category || 'Makanan',
        unit: quickIngForm.unit,
        current_stock: 0,
        min_stock: Math.max(0, Number(quickIngForm.min_stock) || 0),
        cost_per_unit: 0,
      });

      const updatedIngs = await db.getIngredients();
      setIngredients(updatedIngs);

      const newId = saved?.id || updatedIngs.find((i) => i.name === quickIngForm.name.trim())?.id;
      if (newId) {
        setPurchaseItems((prev) => {
          if (quickIngRowIdx !== null && prev[quickIngRowIdx]) {
            return prev.map((r, i) => (i === quickIngRowIdx ? { ...r, ingredient_id: newId } : r));
          }
          return [...prev, { ingredient_id: newId, qty: '', total_cost: '' }];
        });
      }

      setQuickIngOpen(false);
      setQuickIngRowIdx(null);
      showToast(`Bahan baru "${quickIngForm.name.trim()}" ditambahkan & dipilih!`);
    } catch (err) {
      showToast(err.message || 'Gagal menambah bahan baru.', 'error');
    } finally {
      setQuickIngSaving(false);
    }
  };

  const addPurchaseRow = () => {
    if (ingredients.length === 0) return;
    const unused = ingredients.find(
      (ing) => !purchaseItems.some((it) => it.ingredient_id === ing.id)
    );
    const chosen = unused || ingredients[0];
    const chosenConv = Number(chosen?.conversion_factor || chosen?.purchase_conversion || 1);
    const hasPack = Boolean(chosen?.purchase_unit && chosenConv > 1);
    setPurchaseItems((prev) => [
      ...prev,
      {
        ingredient_id: chosen.id,
        buy_unit_mode: hasPack ? 'PACK' : 'SMALL',
        qty: '',
        total_cost: '',
      },
    ]);
  };

  const purchaseGrandTotal = useMemo(
    () => purchaseItems.reduce((sum, it) => sum + (Number(it.total_cost) || 0), 0),
    [purchaseItems]
  );

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    const cleaned = purchaseItems
      .filter((it) => it.ingredient_id && Number(it.qty) > 0)
      .map((it) => {
        const ing = ingredientsMap.get(it.ingredient_id);
        const inputQty = Number(it.qty);
        const convFactor = Number(ing?.conversion_factor || ing?.purchase_conversion || 1);
        const hasPack = Boolean(ing?.purchase_unit && convFactor > 1);
        const usePack = hasPack && it.buy_unit_mode === 'PACK';
        const factor = usePack ? convFactor : 1;
        const convertedQty = Math.round(inputQty * factor);
        const conversionNote = usePack
          ? `${formatNumber(inputQty)} ${ing.purchase_unit} (${formatNumber(convertedQty)} ${ing.unit})`
          : '';
        return {
          ingredient_id: it.ingredient_id,
          qty: convertedQty,
          total_cost: Math.max(0, Number(it.total_cost) || 0),
          conversion_note: conversionNote,
        };
      });

    if (cleaned.length === 0) {
      showToast('Masukkan minimal 1 bahan baku dengan jumlah > 0.', 'error');
      return;
    }

    setSaving(true);
    try {
      await db.createPurchase({
        purchase_number: '',
        purchase_date: purchaseDate,
        supplier_name: supplierName.trim(),
        payment_method: paymentMethod,
        notes: purchaseNotes.trim(),
        items: cleaned,
        user_id: profile?.id || null,
      });
      showToast(
        'Pembelian bahan tersimpan! Stok & Moving Average Cost diperbarui.'
      );
      setPurchaseModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan pembelian.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((i) => {
      const cat = i.category || 'Makanan';
      const matchCat = ingCategoryFilter === 'Semua' || cat === ingCategoryFilter;
      const matchQ = !q || i.name.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [ingredients, ingCategoryFilter, search]);

  const assetByCategory = useMemo(() => {
    const map = new Map(ING_CATEGORIES.map((c) => [c, 0]));
    for (const i of ingredients) {
      const cat = i.category || 'Makanan';
      const val = Number(i.current_stock || 0) * Number(i.cost_per_unit || 0);
      map.set(cat, (map.get(cat) || 0) + val);
    }
    return map;
  }, [ingredients]);

  const handleAdjustProductSubmit = async (e) => {
    e.preventDefault();
    if (!adjustProdTarget) return;
    setSaving(true);
    try {
      await db.adjustProductStock({
        product_id: adjustProdTarget.id,
        qty: Math.round(Number(adjustProdQty) || 0),
        notes: adjustProdNotes.trim(),
      });
      showToast(`Stok produk "${adjustProdTarget.name}" diperbarui.`);
      setAdjustProdTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan opname produk.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active !== false),
    [products]
  );

  const productCategoryOptions = useMemo(() => {
    const set = new Set(PRODUCT_CATEGORIES);
    for (const p of activeProducts) {
      if (p.category && p.category !== 'Bahan Dasar') set.add(p.category);
    }
    return ['Semua', ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat = prodCategoryFilter === 'Semua' || p.category === prodCategoryFilter;
      const matchQ = !q || p.name.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [activeProducts, prodCategoryFilter, prodSearch]);

  const productAssetValue = useMemo(
    () =>
      filteredProducts.reduce((sum, p) => {
        const isTracked =
          p.track_stock !== false &&
          (p.item_type === 'BASE' || p.production_type === 'BATCH');
        if (!isTracked) return sum;
        return sum + Math.round(Number(p.current_stock || 0)) * getEffectiveHpp(p);
      }, 0),
    [filteredProducts]
  );

  const totalAssetValue = useMemo(
    () =>
      filteredIngredients.reduce(
        (sum, i) => sum + Number(i.current_stock || 0) * Number(i.cost_per_unit || 0),
        0
      ),
    [filteredIngredients]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Bahan & Pembelian
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola stok bahan baku, Stock Opname, dan pencatatan nota belanja multi-item
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            onClick={() => setShowMovementsModal(true)}
            className="boutique-btn-secondary rounded-full h-10 px-4 text-xs"
          >
            <History className="w-3.5 h-3.5 text-sky-500" strokeWidth={1.75} />
            Log Mutasi
          </button>
          {activeTab === 'stock' ? (
            <button onClick={openCreateIng} className="boutique-btn-primary rounded-full h-10 px-4 text-xs">
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Tambah Bahan
            </button>
          ) : (
            <button onClick={openNewPurchaseModal} className="boutique-btn-primary rounded-full h-10 px-4 text-xs">
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Catat Belanja
            </button>
          )}
        </div>
      </div>

      {/* Segmented Pill Tabs + Asset Value */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="segmented-tabs self-start overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('stock')}
            className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
              activeTab === 'stock' ? 'segmented-tab-active' : 'segmented-tab-idle'
            }`}
          >
            <Warehouse className="w-4 h-4" strokeWidth={1.75} />
            Stok Bahan ({ingredients.length})
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
              activeTab === 'products' ? 'segmented-tab-active' : 'segmented-tab-idle'
            }`}
          >
            <Package className="w-4 h-4" strokeWidth={1.75} />
            Stok Produk Jadi ({activeProducts.length})
          </button>
          <button
            onClick={() => setActiveTab('purchases')}
            className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
              activeTab === 'purchases' ? 'segmented-tab-active' : 'segmented-tab-idle'
            }`}
          >
            <ShoppingCart className="w-4 h-4" strokeWidth={1.75} />
            Pembelian Bahan ({purchases.length})
          </button>
        </div>

        <div className="boutique-card px-4 py-2.5 rounded-full text-xs sm:text-sm tabular-nums self-start lg:self-auto">
          <span className="text-slate-500 dark:text-slate-400">
            {activeTab === 'products'
              ? `Nilai Aset Produk (${prodCategoryFilter}): `
              : `Nilai Aset ${ingCategoryFilter === 'Semua' ? 'Gudang' : ingCategoryFilter}: `}
          </span>
          <strong className="text-blue-600 dark:text-sky-300">
            {formatRp(activeTab === 'products' ? productAssetValue : totalAssetValue)}
          </strong>
        </div>
      </div>

      {activeTab === 'stock' ? (
        <>
          <div className="boutique-card p-3.5 space-y-3">
            <div className="flex gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama bahan baku..."
                  className="boutique-input pl-10"
                />
              </div>
              <button
                onClick={loadData}
                className="boutique-btn-secondary px-3.5"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['Semua', ...ING_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setIngCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all tabular-nums ${
                    ingCategoryFilter === cat
                      ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 border-transparent'
                      : 'bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-blue-100 dark:border-[#1E3A8A]'
                  }`}
                >
                  {cat}
                  {cat !== 'Semua' && ` (${formatRp(assetByCategory.get(cat) || 0)})`}
                </button>
              ))}
            </div>
          </div>

          <div className="boutique-card overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
              </div>
            ) : filteredIngredients.length === 0 ? (
              <div className="text-center py-14 px-4">
                <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mx-auto mb-3">
                  <Warehouse className="w-7 h-7" strokeWidth={1.75} />
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Belum Ada Bahan Baku
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Tambahkan bahan baku pertama Anda dengan tombol di kanan atas.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3.5 px-5">Nama Bahan</th>
                      <th className="py-3.5 px-4 text-right">Stok Terkini</th>
                      <th className="py-3.5 px-4 text-right">Min. Stok</th>
                      <th className="py-3.5 px-4 text-right">Harga Rata-Rata</th>
                      <th className="py-3.5 px-4 text-right">Nilai Stok</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {filteredIngredients.map((ing) => {
                      const isLow = Number(ing.current_stock) <= Number(ing.min_stock);
                      const value =
                        Number(ing.current_stock || 0) * Number(ing.cost_per_unit || 0);
                      return (
                        <tr
                          key={ing.id}
                          className="hover:bg-[#F0F7FF]/40 dark:hover:bg-slate-700/30 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {ing.name}
                              </span>
                              {isLow && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                                  <AlertTriangle className="w-3 h-3" strokeWidth={1.75} /> Low
                                </span>
                              )}
                            </div>
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right font-extrabold tabular-nums ${
                              isLow
                                ? 'text-rose-600 dark:text-rose-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {formatNumber(ing.current_stock)} {ing.unit}
                          </td>
                          <td className="py-3.5 px-4 text-right text-slate-400 tabular-nums">
                            {formatNumber(ing.min_stock)} {ing.unit}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-blue-600 dark:text-sky-300 tabular-nums">
                            {formatRp(ing.cost_per_unit, true)} / {ing.unit}
                          </td>
                          <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                            {formatRp(value)}
                          </td>
                          <td className="py-3.5 px-5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setAdjustTarget(ing);
                                  setAdjustType('ADJUSTMENT');
                                  setAdjustQty(String(ing.current_stock));
                                  setAdjustNotes('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-800 text-xs font-semibold transition-colors"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                                Opname
                              </button>
                              <button
                                onClick={() => openEditIng(ing)}
                                className="p-2 rounded-full text-slate-400 hover:bg-sky-50 dark:hover:bg-slate-700 hover:text-blue-600 dark:hover:text-sky-300 transition-colors"
                                title="Edit"
                              >
                                <Edit2 className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                              <button
                                onClick={() => handleDeleteIngredient(ing)}
                                className="p-2 rounded-full text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-500 transition-colors"
                                title="Hapus"
                              >
                                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : activeTab === 'products' ? (
        /* TAB 2: STOK PRODUK JADI */
        <div className="space-y-4">
          <div className="boutique-card p-3.5 space-y-3">
            <div className="flex gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Cari nama produk jadi..."
                  className="boutique-input pl-10"
                />
              </div>
              <button
                onClick={loadData}
                className="boutique-btn-secondary px-3.5"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {productCategoryOptions.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setProdCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    prodCategoryFilter === cat
                      ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 border-transparent'
                      : 'bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-blue-100 dark:border-[#1E3A8A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="boutique-card overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-14 px-4">
                <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-[#0B1120] text-sky-400 flex items-center justify-center mx-auto mb-3">
                  <Package className="w-7 h-7" strokeWidth={1.75} />
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Belum Ada Produk Aktif
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards */}
                <div className="md:hidden divide-y divide-blue-100/70 dark:divide-[#1E3A8A]">
                  {filteredProducts.map((p) => {
                    const isTracked =
                      p.track_stock !== false &&
                      (p.item_type === 'BASE' || p.production_type === 'BATCH');
                    const stockInt = Math.round(Number(p.current_stock || 0));
                    const estAvail = getProductAvailableQty(
                      p,
                      recipes,
                      ingredientsMap,
                      productsMap,
                      bundles
                    );
                    const hpp = getEffectiveHpp(p);
                    const statusBadge = !isTracked
                      ? 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                      : stockInt <= 0
                      ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                      : stockInt <= 5
                      ? 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                      : 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';

                    return (
                      <div key={p.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {p.item_type} • {p.category || '-'}
                            </p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border tabular-nums ${statusBadge}`}>
                            {!isTracked
                              ? `Sesuai Bahan (Est. ${formatNumber(estAvail)} ${p.unit})`
                              : `${formatNumber(stockInt)} ${p.unit}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            HPP: <strong className="text-slate-700 dark:text-slate-200">{formatRp(hpp, true)}</strong> • Jual:{' '}
                            <strong className="text-blue-600 dark:text-sky-300">{formatRp(p.selling_price)}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustProdTarget(p);
                              setAdjustProdQty(String(stockInt));
                              setAdjustProdNotes('');
                            }}
                            className="px-3 py-1 rounded-full bg-blue-50 dark:bg-[#0B1120] text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-[#1E3A8A] text-[11px] font-semibold"
                          >
                            Opname
                          </button>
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
                        <th className="py-3.5 px-5">Nama Produk</th>
                        <th className="py-3.5 px-4">Kategori</th>
                        <th className="py-3.5 px-4 text-right">Stok Terkini</th>
                        <th className="py-3.5 px-4 text-right">HPP / Modal</th>
                        <th className="py-3.5 px-4 text-right">Harga Jual</th>
                        <th className="py-3.5 px-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70 tabular-nums">
                      {filteredProducts.map((p) => {
                        const isTracked =
                          p.track_stock !== false &&
                          (p.item_type === 'BASE' || p.production_type === 'BATCH');
                        const stockInt = Math.round(Number(p.current_stock || 0));
                        const estAvail = getProductAvailableQty(
                          p,
                          recipes,
                          ingredientsMap,
                          productsMap,
                          bundles
                        );
                        const hpp = getEffectiveHpp(p);
                        const statusBadge = !isTracked
                          ? 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                          : stockInt <= 0
                          ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                          : stockInt <= 5
                          ? 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';

                        return (
                          <tr
                            key={p.id}
                            className="hover:bg-[#F8FBFF] dark:hover:bg-[#0B1120]/40 transition-colors"
                          >
                            <td className="py-3.5 px-5">
                              <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                              <span className="text-[11px] font-semibold text-slate-400">
                                {p.item_type} ({p.production_type})
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-[#0B1120] text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-[#1E3A8A]">
                                {p.category || '-'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${statusBadge}`}
                              >
                                {!isTracked
                                  ? `Sesuai Bahan / Paket (Est. ${formatNumber(estAvail)} ${p.unit})`
                                  : `${formatNumber(stockInt)} ${p.unit}`}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold text-slate-600 dark:text-slate-300">
                              {formatRp(hpp, true)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-extrabold text-blue-600 dark:text-sky-300">
                              {formatRp(p.selling_price)}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustProdTarget(p);
                                  setAdjustProdQty(String(stockInt));
                                  setAdjustProdNotes('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-semibold"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                                Opname
                              </button>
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
      ) : (
        /* TAB 3: PEMBELIAN BAHAN */
        <div className="boutique-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
            </div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-14 px-4">
              <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mx-auto mb-3">
                <ShoppingCart className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Belum Ada Riwayat Pembelian
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Catat belanja bahan baku multi-item untuk memperbarui stok & harga rata-rata.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FBFF] dark:bg-[#0B1120]/60 border-b border-blue-100 dark:border-[#1E3A8A] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3.5 px-5">Tanggal</th>
                    <th className="py-3.5 px-4">Supplier</th>
                    <th className="py-3.5 px-4">Daftar Bahan</th>
                    <th className="py-3.5 px-4">Metode</th>
                    <th className="py-3.5 px-4 text-right">Total Belanja</th>
                    <th className="py-3.5 px-5 text-right">Rincian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                  {purchases.map((p) => {
                    const itemsList = p.purchase_items || [];
                    const summaryText = itemsList
                      .map((it) => `${it.ingredients?.name || 'Bahan'} (${formatNumber(it.qty)} ${it.ingredients?.unit || ''})`)
                      .join(', ');
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#F8FBFF] dark:hover:bg-[#0B1120]/40 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatDateWita(p.purchase_date)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">
                          {p.supplier_name || '-'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                          {summaryText || `${itemsList.length} bahan`}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-600 border border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800">
                            {p.payment_method}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatRp(p.total_amount)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => setDetailPurchase(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-semibold"
                          >
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Bahan */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingIng ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
      >
        <form onSubmit={handleSaveIngredient} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Nama Bahan Baku
              </label>
              <input
                type="text"
                required
                value={ingForm.name}
                onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                placeholder="Contoh: Biji Kopi, Susu UHT"
                className="boutique-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Kategori Bahan
              </label>
              <select
                value={ingForm.category}
                onChange={(e) => setIngForm({ ...ingForm, category: e.target.value })}
                className="boutique-input"
              >
                {ING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Satuan
              </label>
              <select
                value={ingForm.unit}
                onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
                className="boutique-input"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Batas Min. Stok
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={ingForm.min_stock}
                onChange={(e) => setIngForm({ ...ingForm, min_stock: e.target.value })}
                className="boutique-input tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editingIng && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Stok Awal ({ingForm.unit})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={ingForm.current_stock}
                  onChange={(e) =>
                    setIngForm({ ...ingForm, current_stock: e.target.value })
                  }
                  className="boutique-input tabular-nums"
                />
              </div>
            )}
            <div className={editingIng ? 'col-span-2' : ''}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Harga Modal per {ingForm.unit} (Rp)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={ingForm.cost_per_unit}
                onChange={(e) =>
                  setIngForm({ ...ingForm, cost_per_unit: e.target.value })
                }
                className="boutique-input tabular-nums"
              />
            </div>
          </div>

          {/* Pengaturan Satuan Beli / Kemasan (Konversi Otomatis) */}
          <div className="p-3.5 rounded-2xl border border-blue-100 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] space-y-2.5">
            <div>
              <p className="text-xs font-bold text-blue-700 dark:text-sky-300">
                Pengaturan Satuan Beli / Kemasan (Opsional)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Konversi otomatis saat belanja ke satuan kecil ({ingForm.unit}).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Satuan Beli
                </label>
                <input
                  type="text"
                  list="purchase-unit-presets"
                  value={ingForm.purchase_unit}
                  onChange={(e) =>
                    setIngForm({ ...ingForm, purchase_unit: e.target.value })
                  }
                  placeholder="Contoh: Bungkus, Botol, Dus, Sak"
                  className="boutique-input h-10 text-xs sm:text-sm"
                />
                <datalist id="purchase-unit-presets">
                  {PURCHASE_UNIT_PRESETS.map((pu) => (
                    <option key={pu} value={pu} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Isi per 1 Satuan Beli ({ingForm.unit})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  disabled={!ingForm.purchase_unit.trim()}
                  value={ingForm.purchase_conversion}
                  onChange={(e) =>
                    setIngForm({ ...ingForm, purchase_conversion: e.target.value })
                  }
                  placeholder="Contoh: 1000"
                  className="boutique-input h-10 text-xs sm:text-sm tabular-nums disabled:opacity-50"
                />
              </div>
            </div>
            {ingForm.purchase_unit.trim() && Number(ingForm.purchase_conversion) > 0 && (
              <p className="text-xs font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                Preview: 1 {ingForm.purchase_unit.trim()} ={' '}
                {formatNumber(ingForm.purchase_conversion)} {ingForm.unit}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="boutique-btn-secondary rounded-full"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="boutique-btn-primary rounded-full">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Stock Opname / Waste */}
      <Modal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Stock Opname / Waste: ${adjustTarget?.name || ''}`}
        subtitle={`Stok sistem: ${formatNumber(adjustTarget?.current_stock)} ${
          adjustTarget?.unit || ''
        }`}
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div className="segmented-tabs w-full grid grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setAdjustType('ADJUSTMENT');
                setAdjustQty(String(adjustTarget?.current_stock || 0));
              }}
              className={`py-2 px-3 text-xs font-bold transition-all ${
                adjustType === 'ADJUSTMENT' ? 'segmented-tab-active' : 'segmented-tab-idle'
              }`}
            >
              Stock Opname (Aktual)
            </button>
            <button
              type="button"
              onClick={() => {
                setAdjustType('WASTE');
                setAdjustQty('');
              }}
              className={`py-2 px-3 text-xs font-bold transition-all ${
                adjustType === 'WASTE' ? 'segmented-tab-active' : 'segmented-tab-idle'
              }`}
            >
              Catat Waste / Rusak
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {adjustType === 'ADJUSTMENT'
                ? `Stok Fisik Aktual (${adjustTarget?.unit})`
                : `Jumlah Bahan Rusak (${adjustTarget?.unit})`}
            </label>
            <input
              type="number"
              step="any"
              min={adjustType === 'WASTE' ? '0.01' : '0'}
              required
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="boutique-input tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan
            </label>
            <input
              type="text"
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
              placeholder="Alasan penyesuaian..."
              className="boutique-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="boutique-btn-secondary rounded-full"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="boutique-btn-primary rounded-full">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Nota Pembelian Multi-Item */}
      <Modal
        isOpen={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        title="Catat Nota Pembelian Bahan"
        subtitle="Input banyak bahan sekaligus dalam 1 nota (Moving Average Cost)"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="boutique-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Supplier / Toko (Opsional)
              </label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Nama toko/supplier"
                className="boutique-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Metode Bayar
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="boutique-input"
              >
                <option value="CASH">Tunai (CASH)</option>
                <option value="TRANSFER">Transfer</option>
                <option value="QRIS">QRIS</option>
                <option value="TEMPO">Tempo</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Daftar Bahan Dibeli
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQuickIngredientForm(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-[#0B1120] text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-[#1E3A8A] text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Bahan Baru
                </button>
                <button
                  type="button"
                  onClick={addPurchaseRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Tambah Baris
                </button>
              </div>
            </div>

            {quickIngOpen && (
              <div className="p-4 rounded-2xl border border-blue-200 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-blue-700 dark:text-sky-300">
                    + Tambah Bahan Baku Baru (Stok Awal 0)
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuickIngOpen(false)}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    Tutup
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nama Bahan
                    </label>
                    <input
                      type="text"
                      value={quickIngForm.name}
                      onChange={(e) =>
                        setQuickIngForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="Contoh: Susu Oat"
                      className="boutique-input h-10 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Kategori
                    </label>
                    <select
                      value={quickIngForm.category}
                      onChange={(e) =>
                        setQuickIngForm((f) => ({ ...f, category: e.target.value }))
                      }
                      className="boutique-input h-10 text-xs sm:text-sm"
                    >
                      {ING_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Satuan
                    </label>
                    <select
                      value={quickIngForm.unit}
                      onChange={(e) =>
                        setQuickIngForm((f) => ({ ...f, unit: e.target.value }))
                      }
                      className="boutique-input h-10 text-xs sm:text-sm"
                    >
                      <option value="gram">gram</option>
                      <option value="ml">ml</option>
                      <option value="pcs">pcs</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Batas Min. Stok
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={quickIngForm.min_stock}
                      onChange={(e) =>
                        setQuickIngForm((f) => ({ ...f, min_stock: e.target.value }))
                      }
                      className="boutique-input h-10 text-xs sm:text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickIngOpen(false)}
                    className="boutique-btn-secondary h-9 px-3.5 text-xs rounded-full"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={quickIngSaving}
                    onClick={handleSaveQuickIngredient}
                    className="boutique-btn-primary h-9 px-4 text-xs rounded-full"
                  >
                    {quickIngSaving ? 'Menyimpan...' : 'Simpan Bahan'}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {purchaseItems.map((row, idx) => {
                const ing = ingredientsMap.get(row.ingredient_id);
                const convFactor = Number(ing?.conversion_factor || ing?.purchase_conversion || 1);
                const hasPack = Boolean(ing?.purchase_unit && convFactor > 1);
                const usePack = hasPack && row.buy_unit_mode === 'PACK';
                const factor = usePack ? convFactor : 1;
                const inputQty = Number(row.qty) || 0;
                const convertedQty = Math.round(inputQty * factor);
                const costNum = Number(row.total_cost) || 0;
                const oldStock = Number(ing?.current_stock) || 0;
                const oldCost = Number(ing?.cost_per_unit) || 0;
                const unitCostNew = convertedQty > 0 ? costNum / convertedQty : 0;
                const newAvg =
                  convertedQty > 0
                    ? oldStock > 0
                      ? (oldStock * oldCost + costNum) / (oldStock + convertedQty)
                      : costNum / convertedQty
                    : oldCost;

                return (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl border border-blue-100 dark:border-[#1E3A8A] bg-[#F8FBFF] dark:bg-[#0B1120] space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-4">
                        <select
                          value={row.ingredient_id}
                          onChange={(e) => {
                            if (e.target.value === '__NEW__') {
                              openQuickIngredientForm(idx);
                              return;
                            }
                            const nextIng = ingredientsMap.get(e.target.value);
                            const nextConv = Number(nextIng?.conversion_factor || nextIng?.purchase_conversion || 1);
                            const nextHasPack = Boolean(
                              nextIng?.purchase_unit && nextConv > 1
                            );
                            setPurchaseItems((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      ingredient_id: e.target.value,
                                      buy_unit_mode: nextHasPack ? 'PACK' : 'SMALL',
                                    }
                                  : r
                              )
                            );
                          }}
                          className="boutique-input h-10 text-xs sm:text-sm"
                        >
                          {ingredients.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({formatNumber(i.current_stock)} {i.unit})
                            </option>
                          ))}
                          <option value="__NEW__">+ Tambah Bahan Baru...</option>
                        </select>
                      </div>
                      <div className="sm:col-span-4 flex items-center gap-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0.01"
                          required
                          value={row.qty}
                          onChange={(e) =>
                            setPurchaseItems((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, qty: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Qty beli"
                          className="boutique-input h-10 text-xs sm:text-sm tabular-nums min-w-[72px]"
                        />
                        {hasPack ? (
                          <select
                            value={row.buy_unit_mode || 'PACK'}
                            onChange={(e) =>
                              setPurchaseItems((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, buy_unit_mode: e.target.value } : r
                                )
                              )
                            }
                            className="boutique-input h-10 text-xs font-semibold w-auto max-w-[115px] px-2"
                          >
                            <option value="PACK">{ing.purchase_unit}</option>
                            <option value="SMALL">{ing.unit}</option>
                          </select>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400 w-12 shrink-0">
                            {ing?.unit}
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          required
                          value={row.total_cost}
                          onChange={(e) =>
                            setPurchaseItems((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, total_cost: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Total harga (Rp)"
                          className="boutique-input h-10 text-xs sm:text-sm font-semibold tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setPurchaseItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 rounded-full text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                    {convertedQty > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-600 dark:text-sky-300 font-medium tabular-nums">
                        <span>
                          {usePack ? (
                            <>
                              Konversi: {formatNumber(inputQty)} {ing.purchase_unit} ={' '}
                              <strong>
                                +{formatNumber(convertedQty)} {ing.unit}
                              </strong>{' '}
                              ({formatRp(unitCostNew, true)}/{ing.unit})
                            </>
                          ) : (
                            <>
                              Masuk stok: +{formatNumber(convertedQty)} {ing?.unit} (
                              {formatRp(unitCostNew, true)}/{ing?.unit})
                            </>
                          )}
                        </span>
                        <span>
                          Avg: {formatRp(oldCost, true)} →{' '}
                          <strong>
                            {formatRp(newAvg, true)}/{ing?.unit}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan Belanja (Opsional)
            </label>
            <input
              type="text"
              value={purchaseNotes}
              onChange={(e) => setPurchaseNotes(e.target.value)}
              placeholder="Catatan tambahan..."
              className="boutique-input"
            />
          </div>

          <div className="rounded-2xl bg-[#F0F7FF] dark:bg-slate-900 border border-sky-200/80 dark:border-slate-700 px-4 py-3 flex items-center justify-between tabular-nums">
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Total Belanja
            </span>
            <span className="text-lg font-extrabold text-blue-600 dark:text-sky-300">
              {formatRp(purchaseGrandTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPurchaseModalOpen(false)}
              className="boutique-btn-secondary rounded-full"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || ingredients.length === 0}
              className="boutique-btn-primary rounded-full"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pembelian'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Pembelian */}
      <Modal
        isOpen={Boolean(detailPurchase)}
        onClose={() => setDetailPurchase(null)}
        title="Detail Pembelian Bahan"
        subtitle={`${formatDateWita(detailPurchase?.purchase_date)} • ${
          detailPurchase?.supplier_name || 'Tanpa supplier'
        }`}
      >
        {detailPurchase && (
          <div className="space-y-4">
            <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F0F7FF] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Bahan</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Harga/Satuan</th>
                    <th className="py-2.5 px-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700 tabular-nums">
                  {(detailPurchase.purchase_items || []).map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 px-3 font-semibold">
                        <p>{it.ingredients?.name || '-'}</p>
                        {it.conversion_note && (
                          <p className="text-[10px] font-medium text-sky-600 dark:text-sky-400">
                            Konversi: {it.conversion_note}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatNumber(it.qty)} {it.ingredients?.unit || ''}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatRp(it.unit_cost, true)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold">
                        {formatRp(it.total_cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between items-center px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-sm tabular-nums">
              <span className="flex items-center gap-1.5 font-semibold">
                <Receipt className="w-4 h-4" strokeWidth={1.75} />
                Total Belanja
              </span>
              <span className="font-extrabold">
                {formatRp(detailPurchase.total_amount)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Log Mutasi Stok */}
      <Modal
        isOpen={showMovementsModal}
        onClose={() => setShowMovementsModal(false)}
        title="Riwayat Mutasi Stok Bahan"
        subtitle="Log masuk (IN), produksi, penjualan, opname & waste"
        maxWidth="max-w-3xl"
      >
        <div className="overflow-x-auto max-h-[60vh]">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F0F7FF] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Waktu (WITA)</th>
                <th className="py-2.5 px-3">Bahan</th>
                <th className="py-2.5 px-3">Tipe</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {movements.map((m) => {
                const badge = MOVEMENT_BADGE[m.type] || {
                  label: m.type,
                  cls: 'bg-slate-100 text-slate-700 border-slate-200',
                };
                return (
                  <tr key={m.id}>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                      {formatDateTimeWita(m.created_at)}
                    </td>
                    <td className="py-2.5 px-3 font-bold">
                      {m.ingredients?.name || m.products?.name || '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                      {m.type === 'IN'
                        ? '+'
                        : m.type === 'ADJUSTMENT'
                        ? Number(m.qty) >= 0
                          ? '+'
                          : ''
                        : '-'}
                      {formatNumber(m.qty)} {m.ingredients?.unit || m.products?.unit || ''}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                      {m.notes || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>

      {/* Modal Opname Stok Produk Jadi */}
      <Modal
        isOpen={Boolean(adjustProdTarget)}
        onClose={() => setAdjustProdTarget(null)}
        title={`Opname Stok Produk: ${adjustProdTarget?.name || ''}`}
        subtitle={`Stok saat ini: ${formatNumber(adjustProdTarget?.current_stock)} ${
          adjustProdTarget?.unit || ''
        }`}
      >
        <form onSubmit={handleAdjustProductSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Stok Fisik Aktual ({adjustProdTarget?.unit || 'pcs'})
            </label>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={adjustProdQty}
              onChange={(e) => setAdjustProdQty(e.target.value)}
              className="boutique-input text-base font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan Opname (Opsional)
            </label>
            <input
              type="text"
              value={adjustProdNotes}
              onChange={(e) => setAdjustProdNotes(e.target.value)}
              placeholder="Misal: Hitung ulang etalase sore"
              className="boutique-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustProdTarget(null)}
              className="boutique-btn-secondary rounded-full"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="boutique-btn-primary rounded-full">
              {saving ? 'Menyimpan...' : 'Simpan Opname'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
