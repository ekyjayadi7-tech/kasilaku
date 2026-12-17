import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  UtensilsCrossed,
  Loader2,
  X,
  Layers,
  Package,
  Sparkles,
} from 'lucide-react';
import { db } from '../services/db';
import { useToast } from '../contexts/ToastContext';
import { formatNumber, formatRp } from '../utils/format';
import { calcMarginPercent, getEffectiveHpp } from '../utils/stock';
import Modal from '../components/Modal';

const DEFAULT_CATEGORIES = ['Kue', 'Makanan', 'Minuman', 'Snack', 'Kemasan / Paket'];

function wouldCreateCycle(parentId, candidateId, allBundles) {
  if (!parentId) return false;
  if (parentId === candidateId) return true;
  const visited = new Set([candidateId]);
  const queue = [candidateId];
  while (queue.length > 0) {
    const curr = queue.shift();
    for (const b of allBundles) {
      if (b.bundle_product_id === curr) {
        if (b.child_product_id === parentId) return true;
        if (!visited.has(b.child_product_id)) {
          visited.add(b.child_product_id);
          queue.push(b.child_product_id);
        }
      }
    }
  }
  return false;
}

const ITEM_TYPE_META = {
  BASE: {
    label: 'Adonan Utama',
    badge:
      'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  VARIANT: {
    label: 'Menu Varian',
    badge:
      'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/60 dark:text-sky-300 dark:border-blue-800',
  },
  BUNDLE: {
    label: 'Menu Paket',
    badge:
      'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
};

export default function ProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Unified 3-Tier Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);

  // Common fields
  const [itemType, setItemType] = useState('VARIANT');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Kue');
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [sellingPrice, setSellingPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  // BASE fields
  const [batchYield, setBatchYield] = useState('1000');
  const [baseIngRows, setBaseIngRows] = useState([]);

  // VARIANT fields
  const [parentBaseId, setParentBaseId] = useState('');
  const [baseQtyReq, setBaseQtyReq] = useState('30');
  const [fulfillmentType, setFulfillmentType] = useState('BATCH');
  const [initialStock, setInitialStock] = useState('0');
  const [extraIngRows, setExtraIngRows] = useState([]);

  // BUNDLE fields (produk varian/paket + bahan kemasan)
  const [bundleRows, setBundleRows] = useState([]);
  const [bundleExtraIngRows, setBundleExtraIngRows] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodData, recData, bunData, ingData] = await Promise.all([
        db.getProducts(),
        db.getProductRecipes(),
        db.getProductBundles(),
        db.getIngredients(),
      ]);
      setProducts(prodData);
      setRecipes(recData);
      setBundles(bunData);
      setIngredients(ingData);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data menu & resep.', 'error');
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

  const baseProducts = useMemo(
    () => products.filter((p) => p.item_type === 'BASE'),
    [products]
  );

  const variantProducts = useMemo(
    () => products.filter((p) => p.item_type === 'VARIANT'),
    [products]
  );

  const availableBundleChildren = useMemo(
    () =>
      products.filter(
        (p) =>
          p.item_type !== 'BASE' &&
          p.id !== editingProduct?.id &&
          !wouldCreateCycle(editingProduct?.id, p.id, bundles)
      ),
    [products, editingProduct, bundles]
  );

  const availableCategories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    for (const p of products) {
      if (p.item_type !== 'BASE' && p.category && p.category !== 'Bahan Dasar') {
        set.add(p.category);
      }
    }
    return Array.from(set);
  }, [products]);

  // Open Create Modal
  const openCreateModal = (defaultType = 'VARIANT') => {
    setEditingProduct(null);
    setItemType(defaultType);
    setName('');
    setImageUrl('');
    setSellingPrice(defaultType === 'BASE' ? '0' : '');
    setIsActive(defaultType !== 'BASE');
    setCustomCategoryMode(false);
    setCustomCategoryInput('');

    // BASE defaults
    setBatchYield('1000');
    setBaseIngRows(
      ingredients[0]
        ? [{ ingredient_id: ingredients[0].id, qty_required: '100' }]
        : []
    );

    // VARIANT defaults
    setCategory(defaultType === 'BUNDLE' ? 'Kemasan / Paket' : 'Kue');
    setUnit(defaultType === 'BASE' ? 'gram' : defaultType === 'BUNDLE' ? 'paket' : 'pcs');
    setParentBaseId(baseProducts[0]?.id || '');
    setBaseQtyReq('30');
    setFulfillmentType('BATCH');
    setInitialStock('0');
    setExtraIngRows([]); // Opsional, kosong secara default

    // BUNDLE defaults
    setBundleRows(
      variantProducts[0]
        ? [{ child_product_id: variantProducts[0].id, qty: '1' }]
        : []
    );
    setBundleExtraIngRows([]);

    setModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (p) => {
    setEditingProduct(p);
    const type = p.item_type || 'VARIANT';
    setItemType(type);
    setName(p.name);
    setCategory(p.category || 'Makanan');
    setCustomCategoryMode(false);
    setCustomCategoryInput('');
    setUnit(p.unit || 'pcs');
    setSellingPrice(String(p.selling_price || 0));
    setImageUrl(p.image_url || '');
    setIsActive(Boolean(p.is_active));

    const prodRecipes = recipes.filter((r) => r.product_id === p.id);

    if (type === 'BASE') {
      setBatchYield(String(p.batch_yield || 1000));
      setBaseIngRows(
        prodRecipes
          .filter((r) => r.ingredient_id)
          .map((r) => ({
            ingredient_id: r.ingredient_id,
            qty_required: String(r.qty_required),
          }))
      );
    } else if (type === 'VARIANT') {
      const baseRec = prodRecipes.find((r) => r.sub_product_id);
      setParentBaseId(p.parent_base_id || baseRec?.sub_product_id || baseProducts[0]?.id || '');
      setBaseQtyReq(String(baseRec?.qty_required || 30));
      setFulfillmentType(p.fulfillment_type || p.production_type || 'BATCH');
      setInitialStock(String(p.current_stock || 0));
      setExtraIngRows(
        prodRecipes
          .filter((r) => r.ingredient_id)
          .map((r) => ({
            ingredient_id: r.ingredient_id,
            qty_required: String(r.qty_required),
          }))
      );
    } else {
      const childBundles = bundles.filter((b) => b.bundle_product_id === p.id);
      setBundleRows(
        childBundles.map((b) => ({
          child_product_id: b.child_product_id,
          qty: String(b.qty),
        }))
      );
      setBundleExtraIngRows(
        prodRecipes
          .filter((r) => r.ingredient_id)
          .map((r) => ({
            ingredient_id: r.ingredient_id,
            qty_required: String(r.qty_required),
          }))
      );
    }

    setModalOpen(true);
  };

  const handleSwitchType = (nextType) => {
    setItemType(nextType);
    setCustomCategoryMode(false);
    setCustomCategoryInput('');
    if (nextType === 'BASE') {
      setCategory('Bahan Dasar');
      setUnit('gram');
      setSellingPrice('0');
      setIsActive(false);
    } else if (nextType === 'VARIANT') {
      setCategory((prev) => (prev === 'Bahan Dasar' || prev === 'Paket' ? 'Kue' : prev));
      setUnit('pcs');
      setIsActive(true);
      if (!parentBaseId && baseProducts[0]) setParentBaseId(baseProducts[0].id);
    } else {
      setCategory('Kemasan / Paket');
      setUnit('paket');
      setIsActive(true);
    }
  };

  // ---------- LIVE HPP CALCULATIONS IN MODAL ----------
  const baseBatchCost = useMemo(
    () =>
      baseIngRows.reduce((sum, r) => {
        const ing = ingredientsMap.get(r.ingredient_id);
        return sum + (Number(r.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
      }, 0),
    [baseIngRows, ingredientsMap]
  );
  const baseUnitHpp = useMemo(() => {
    const y = Math.max(1, Number(batchYield) || 1);
    return baseBatchCost / y;
  }, [baseBatchCost, batchYield]);

  const variantCalc = useMemo(() => {
    const selectedBase = productsMap.get(parentBaseId);
    const baseUnitCost = getEffectiveHpp(selectedBase);
    const basePortionCost = (Number(baseQtyReq) || 0) * baseUnitCost;
    const extraCost = extraIngRows.reduce((sum, r) => {
      const ing = ingredientsMap.get(r.ingredient_id);
      return sum + (Number(r.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
    }, 0);
    const totalHpp = basePortionCost + extraCost;
    return { basePortionCost, extraCost, totalHpp };
  }, [parentBaseId, baseQtyReq, extraIngRows, productsMap, ingredientsMap]);

  const bundleTotalHpp = useMemo(() => {
    const prodCost = bundleRows.reduce((sum, r) => {
      const ch = productsMap.get(r.child_product_id);
      return sum + (Number(r.qty) || 0) * getEffectiveHpp(ch);
    }, 0);
    const packCost = bundleExtraIngRows.reduce((sum, r) => {
      const ing = ingredientsMap.get(r.ingredient_id);
      return sum + (Number(r.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
    }, 0);
    return prodCost + packCost;
  }, [bundleRows, bundleExtraIngRows, productsMap, ingredientsMap]);

  // ---------- SAVE HANDLER ----------
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const resolvedCategory = customCategoryMode
      ? customCategoryInput.trim()
      : category.trim();

    if (itemType !== 'BASE' && !resolvedCategory) {
      showToast('Pilih atau ketik nama kategori menu.', 'error');
      return;
    }

    // Validasi spesifik per tipe
    if (itemType === 'BASE') {
      const validIng = baseIngRows.filter((r) => r.ingredient_id && Number(r.qty_required) > 0);
      if (validIng.length === 0) {
        showToast('Tambahkan minimal 1 bahan baku mentah untuk Adonan Utama.', 'error');
        return;
      }
      if ((Number(batchYield) || 0) <= 0) {
        showToast('Total hasil jadi adonan harus lebih dari 0.', 'error');
        return;
      }
    } else if (itemType === 'VARIANT') {
      if (!parentBaseId) {
        showToast('Menu Varian wajib memilih 1 Adonan Utama (BASE).', 'error');
        return;
      }
      if ((Number(baseQtyReq) || 0) <= 0) {
        showToast('Takaran adonan utama harus lebih dari 0.', 'error');
        return;
      }
    } else if (itemType === 'BUNDLE') {
      const validChildren = bundleRows.filter(
        (r) => r.child_product_id && Number(r.qty) > 0
      );
      const validPack = bundleExtraIngRows.filter(
        (r) => r.ingredient_id && Number(r.qty_required) > 0
      );
      if (validChildren.length === 0 && validPack.length === 0) {
        showToast('Pilih minimal 1 menu atau bahan kemasan di dalam Paket.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category: itemType === 'BASE' ? 'Bahan Dasar' : resolvedCategory,
        item_type: itemType,
        unit: unit.trim() || (itemType === 'BASE' ? 'gram' : 'pcs'),
        batch_yield: itemType === 'BASE' ? Math.max(1, Number(batchYield) || 1) : 1,
        parent_base_id: itemType === 'VARIANT' ? parentBaseId : null,
        fulfillment_type:
          itemType === 'BASE'
            ? 'BATCH'
            : itemType === 'BUNDLE'
            ? 'DIRECT'
            : fulfillmentType,
        production_type:
          itemType === 'BASE'
            ? 'BATCH'
            : itemType === 'BUNDLE'
            ? 'DIRECT'
            : fulfillmentType,
        selling_price: itemType === 'BASE' ? 0 : Math.max(0, Number(sellingPrice) || 0),
        is_active: itemType === 'BASE' ? false : Boolean(isActive),
        image_url: imageUrl.trim(),
        updated_at: new Date().toISOString(),
      };

      let targetId = editingProduct?.id;
      if (editingProduct) {
        await db.updateProduct(editingProduct.id, payload);
      } else {
        const created = await db.createProduct({
          ...payload,
          current_stock:
            payload.production_type === 'BATCH'
              ? Math.max(0, Number(initialStock) || 0)
              : 0,
        });
        targetId = created.id;
      }

      // Simpan komposisi resep / bundle
      if (itemType === 'BASE') {
        const seen = new Set();
        const cleaned = [];
        for (const r of baseIngRows) {
          const qty = Number(r.qty_required) || 0;
          if (!r.ingredient_id || qty <= 0) continue;
          if (seen.has(r.ingredient_id)) {
            throw new Error('Bahan baku dalam Adonan Utama tidak boleh duplikat.');
          }
          seen.add(r.ingredient_id);
          cleaned.push({
            product_id: targetId,
            ingredient_id: r.ingredient_id,
            sub_product_id: null,
            qty_required: qty,
          });
        }
        await db.saveProductRecipes(targetId, cleaned);
      } else if (itemType === 'VARIANT') {
        const cleaned = [
          {
            product_id: targetId,
            ingredient_id: null,
            sub_product_id: parentBaseId,
            qty_required: Number(baseQtyReq),
          },
        ];
        const seenExtra = new Set();
        for (const r of extraIngRows) {
          const qty = Number(r.qty_required) || 0;
          if (!r.ingredient_id || qty <= 0) continue;
          if (seenExtra.has(r.ingredient_id)) {
            throw new Error('Bahan tambahan opsional tidak boleh duplikat.');
          }
          seenExtra.add(r.ingredient_id);
          cleaned.push({
            product_id: targetId,
            ingredient_id: r.ingredient_id,
            sub_product_id: null,
            qty_required: qty,
          });
        }
        await db.saveProductRecipes(targetId, cleaned);
      } else if (itemType === 'BUNDLE') {
        const seenChild = new Set();
        const cleanedBundles = [];
        for (const r of bundleRows) {
          const qty = Number(r.qty) || 0;
          if (!r.child_product_id || qty <= 0) continue;
          if (r.child_product_id === targetId || wouldCreateCycle(targetId, r.child_product_id, bundles)) {
            throw new Error('Tidak dapat memilih paket itu sendiri atau paket yang saling melingkar.');
          }
          if (seenChild.has(r.child_product_id)) {
            throw new Error('Item di dalam paket tidak boleh duplikat.');
          }
          seenChild.add(r.child_product_id);
          cleanedBundles.push({
            bundle_product_id: targetId,
            child_product_id: r.child_product_id,
            qty,
          });
        }
        await db.saveProductBundles(targetId, cleanedBundles);

        // Simpan juga bahan kemasan (Box, Stiker, dll) di product_recipes
        const seenPack = new Set();
        const cleanedPack = [];
        for (const r of bundleExtraIngRows) {
          const qty = Number(r.qty_required) || 0;
          if (!r.ingredient_id || qty <= 0) continue;
          if (seenPack.has(r.ingredient_id)) {
            throw new Error('Bahan kemasan di dalam paket tidak boleh duplikat.');
          }
          seenPack.add(r.ingredient_id);
          cleanedPack.push({
            product_id: targetId,
            ingredient_id: r.ingredient_id,
            sub_product_id: null,
            qty_required: qty,
          });
        }
        await db.saveProductRecipes(targetId, cleanedPack);
      }

      showToast(
        editingProduct
          ? `"${name.trim()}" berhasil diperbarui.`
          : `"${name.trim()}" berhasil ditambahkan!`
      );
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Hapus "${p.name}"?`)) return;
    try {
      await db.deleteProduct(p.id);
      showToast('Item berhasil dihapus.');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus item.', 'error');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const type = p.item_type || 'VARIANT';
      const matchType = typeFilter === 'ALL' || type === typeFilter;
      const matchCat = categoryFilter === 'ALL' || p.category === categoryFilter;
      const matchSearch = !q || p.name.toLowerCase().includes(q);
      return matchType && matchCat && matchSearch;
    });
  }, [products, typeFilter, categoryFilter, search]);

  const getCompositionText = (p) => {
    if (p.item_type === 'BUNDLE') {
      const ch = bundles.filter((b) => b.bundle_product_id === p.id);
      const packRecs = recipes.filter((r) => r.product_id === p.id && r.ingredient_id);
      const prodText = ch
        .map((b) => `${formatNumber(b.qty)}x ${productsMap.get(b.child_product_id)?.name || 'Item'}`)
        .join(' + ');
      if (packRecs.length === 0) return prodText || 'Paket kosong';
      const packText = `${packRecs.length} kemasan`;
      return prodText ? `${prodText} + ${packText}` : packText;
    }
    if (p.item_type === 'BASE') {
      const recs = recipes.filter((r) => r.product_id === p.id);
      return `${recs.length} bahan mentah (Hasil: ${formatNumber(p.batch_yield || 1)} ${p.unit})`;
    }
    const recs = recipes.filter((r) => r.product_id === p.id);
    const baseRec = recs.find((r) => r.sub_product_id);
    const extras = recs.filter((r) => r.ingredient_id);
    const baseName = productsMap.get(baseRec?.sub_product_id || p.parent_base_id)?.name;
    if (!baseName) return `${recs.length} komponen`;
    return extras.length === 0
      ? `${formatNumber(baseRec?.qty_required || 0)} ${
          productsMap.get(baseRec?.sub_product_id)?.unit || ''
        } ${baseName} (Polos)`
      : `${baseName} + ${extras.length} bahan tambahan`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Menu & Resep 3 Tingkat
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Struktur hierarki bersih: Adonan Utama (BASE) → Menu Varian (VARIANT) → Menu Paket (BUNDLE)
          </p>
        </div>
        <button
          onClick={() => openCreateModal(typeFilter === 'ALL' ? 'VARIANT' : typeFilter)}
          className="boutique-btn-primary self-start rounded-full"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          Tambah Baru
        </button>
      </div>

      {/* Filters */}
      <div className="boutique-card p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari adonan, varian, atau paket..."
              className="boutique-input pl-10"
            />
          </div>
          <div className="segmented-tabs overflow-x-auto">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'BASE', label: 'Adonan Utama' },
              { id: 'VARIANT', label: 'Menu Varian' },
              { id: 'BUNDLE', label: 'Menu Paket' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTypeFilter(t.id)}
                className={`px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                  typeFilter === t.id ? 'segmented-tab-active' : 'segmented-tab-idle'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
            Kategori:
          </span>
          {['ALL', ...availableCategories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                categoryFilter === cat
                  ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 border-transparent'
                  : 'bg-[#F8FBFF] dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-blue-100 dark:border-[#1E3A8A]'
              }`}
            >
              {cat === 'ALL' ? 'Semua Kategori' : cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="boutique-card flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-blue-600 dark:text-sky-400 animate-spin" strokeWidth={1.75} />
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="boutique-card text-center py-14 px-4">
          <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-slate-800 text-blue-500 dark:text-sky-400 flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="w-7 h-7" strokeWidth={1.75} />
          </div>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Belum Ada Item Terdaftar
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Mulai dengan membuat Adonan Utama, lalu Menu Varian dan Paket.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredProducts.map((p) => {
              const typeMeta = ITEM_TYPE_META[p.item_type] || ITEM_TYPE_META.VARIANT;
              const effHpp = getEffectiveHpp(p);
              const marginPct = calcMarginPercent(p.selling_price, effHpp);

              return (
                <div key={p.id} className="boutique-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border mb-1.5 ${typeMeta.badge}`}
                      >
                        {typeMeta.label}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{getCompositionText(p)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-2 rounded-full bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-sky-300"
                      >
                        <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(p)}
                        className="p-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-blue-50 dark:border-blue-900/50 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400">HPP: </span>
                      <strong className="text-slate-800 dark:text-slate-200">
                        {formatRp(effHpp, p.item_type === 'BASE')}
                        {p.item_type === 'BASE' ? `/${p.unit}` : ''}
                      </strong>
                    </div>
                    {p.item_type !== 'BASE' ? (
                      <div className="text-right">
                        <span className="font-extrabold text-blue-600 dark:text-sky-400">
                          {formatRp(p.selling_price)}
                        </span>
                        <span className="ml-2 text-emerald-600 dark:text-emerald-300 font-bold">
                          ({marginPct.toFixed(0)}%)
                        </span>
                      </div>
                    ) : (
                      <span className="text-sky-600 dark:text-sky-300 font-bold">
                        Stok: {formatNumber(p.current_stock)} {p.unit}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Clean White Table (md: ke atas) */}
          <div className="hidden md:block boutique-card overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FBFF] dark:bg-slate-800/80 border-b border-blue-100 dark:border-blue-900 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3.5 px-5">Nama Item</th>
                  <th className="py-3.5 px-4">Tingkatan</th>
                  <th className="py-3.5 px-4">Komposisi Resep / Isi</th>
                  <th className="py-3.5 px-4">Mode / Stok</th>
                  <th className="py-3.5 px-4 text-right">Harga Jual</th>
                  <th className="py-3.5 px-4 text-right">HPP</th>
                  <th className="py-3.5 px-4 text-right">Margin</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 dark:divide-slate-800">
                {filteredProducts.map((p) => {
                  const typeMeta = ITEM_TYPE_META[p.item_type] || ITEM_TYPE_META.VARIANT;
                  const effHpp = getEffectiveHpp(p);
                  const marginPct = calcMarginPercent(p.selling_price, effHpp);
                  const profitRp = Number(p.selling_price) - effHpp;

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-[#F8FBFF] dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {p.category} • {p.unit}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${typeMeta.badge}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                        {getCompositionText(p)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {p.fulfillment_type || p.production_type}
                        </span>
                        {(p.item_type === 'BASE' || p.production_type === 'BATCH') && (
                          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            Stok: {formatNumber(p.current_stock)} {p.unit}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-blue-600 dark:text-sky-400 tabular-nums">
                        {p.item_type === 'BASE' ? '-' : formatRp(p.selling_price)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {formatRp(effHpp, p.item_type === 'BASE')}
                          {p.item_type === 'BASE' ? `/${p.unit}` : ''}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {p.item_type === 'BASE' ? (
                          <span className="text-xs text-slate-400">-</span>
                        ) : (
                          <>
                            <span
                              className={`font-bold ${
                                marginPct >= 40
                                  ? 'text-emerald-600 dark:text-emerald-300'
                                  : marginPct >= 20
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : 'text-rose-500 dark:text-rose-300'
                              }`}
                            >
                              {marginPct.toFixed(1)}%
                            </span>
                            <p className="text-[11px] text-slate-400">{formatRp(profitRp)}</p>
                          </>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditModal(p)}
                            className="p-2 rounded-full text-slate-400 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-sky-300"
                            title="Edit Menu & Resep"
                          >
                            <Edit2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            className="p-2 rounded-full text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-500"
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
        </>
      )}

      {/* Unified 3-Tier Form Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit: ${editingProduct.name}` : 'Buat Item Baru (3 Tingkat)'}
        subtitle="Pilih tingkatan resep: Adonan Utama (BASE), Menu Varian, atau Menu Paket"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Selector Tipe */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Tingkatan Produk
            </label>
            <div className="segmented-tabs w-full grid grid-cols-3">
              {[
                { id: 'BASE', label: '1. Adonan Utama' },
                { id: 'VARIANT', label: '2. Menu Varian' },
                { id: 'BUNDLE', label: '3. Menu Paket' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={Boolean(editingProduct)}
                  onClick={() => handleSwitchType(t.id)}
                  className={`py-2 px-2 text-xs font-bold transition-all ${
                    itemType === t.id ? 'segmented-tab-active' : 'segmented-tab-idle'
                  } ${editingProduct ? 'opacity-80 cursor-not-allowed' : ''}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Nama & Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {itemType === 'BASE'
                  ? 'Nama Adonan Utama'
                  : itemType === 'BUNDLE'
                  ? 'Nama Menu Paket'
                  : 'Nama Menu Varian'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  itemType === 'BASE'
                    ? 'Contoh: Adonan Cookies Dasar'
                    : itemType === 'BUNDLE'
                    ? 'Contoh: Paket Ngopi Santai'
                    : 'Contoh: Choco Chips Cookies'
                }
                className="boutique-input"
              />
            </div>

            {itemType === 'BASE' ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Total Hasil Jadi
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={batchYield}
                    onChange={(e) => setBatchYield(e.target.value)}
                    className="boutique-input font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Satuan
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="boutique-input"
                  >
                    <option value="gram">gram</option>
                    <option value="ml">ml</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Harga Jual (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="15000"
                  className="boutique-input font-bold tabular-nums"
                />
              </div>
            )}
          </div>

          {/* FORM KHUSUS 1: BASE (ADONAN UTAMA) */}
          {itemType === 'BASE' && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Komposisi Bahan Baku Mentah (untuk {formatNumber(batchYield)} {unit}):
                </p>
                <button
                  type="button"
                  onClick={() =>
                    ingredients[0] &&
                    setBaseIngRows((prev) => [
                      ...prev,
                      { ingredient_id: ingredients[0].id, qty_required: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Tambah Bahan
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {baseIngRows.map((row, idx) => {
                  const ing = ingredientsMap.get(row.ingredient_id);
                  const rowCost =
                    (Number(row.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                    >
                      <select
                        value={row.ingredient_id}
                        onChange={(e) =>
                          setBaseIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, ingredient_id: e.target.value } : r
                            )
                          )
                        }
                        className="boutique-input h-10 flex-1 text-xs sm:text-sm"
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            [{i.category || 'Umum'}] {i.name} ({formatRp(i.cost_per_unit, true)}/{i.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        value={row.qty_required}
                        onChange={(e) =>
                          setBaseIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, qty_required: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Takaran"
                        className="boutique-input h-10 w-24 text-xs sm:text-sm tabular-nums"
                      />
                      <span className="text-xs text-slate-400 w-9">{ing?.unit}</span>
                      <span className="text-xs font-bold w-20 text-right tabular-nums">
                        {formatRp(rowCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBaseIngRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-4 grid grid-cols-2 gap-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-400">Total Biaya Adonan</p>
                  <p className="text-base font-extrabold text-sky-400">
                    {formatRp(baseBatchCost)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">HPP per {unit}</p>
                  <p className="text-base font-extrabold text-emerald-400">
                    {formatRp(baseUnitHpp, true)} / {unit}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* FORM KHUSUS 2: VARIANT */}
          {itemType === 'VARIANT' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Kategori Menu
                  </label>
                  <select
                    value={customCategoryMode ? '__NEW__' : category}
                    onChange={(e) => {
                      if (e.target.value === '__NEW__') {
                        setCustomCategoryMode(true);
                        setCustomCategoryInput('');
                      } else {
                        setCustomCategoryMode(false);
                        setCategory(e.target.value);
                      }
                    }}
                    className="boutique-input"
                  >
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__NEW__">+ Kategori Baru...</option>
                  </select>
                  {customCategoryMode && (
                    <input
                      type="text"
                      required
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      placeholder="Ketik nama kategori..."
                      className="boutique-input mt-2 h-10 text-xs"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Satuan Jual
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="pcs / cup"
                    className="boutique-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Mode Saat Terjual
                  </label>
                  <select
                    value={fulfillmentType}
                    onChange={(e) => setFulfillmentType(e.target.value)}
                    className="boutique-input"
                  >
                    <option value="BATCH">BATCH (Stok Produk Jadi)</option>
                    <option value="DIRECT">DIRECT (Potong Adonan Langsung)</option>
                  </select>
                </div>
              </div>

              {/* Wajib Pilih 1 Adonan Utama */}
              <div className="p-3.5 rounded-2xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120] space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-400">
                  <Layers className="w-4 h-4" strokeWidth={1.75} />
                  Adonan Utama (Wajib)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    required
                    value={parentBaseId}
                    onChange={(e) => setParentBaseId(e.target.value)}
                    className="boutique-input sm:col-span-2"
                  >
                    <option value="">-- Pilih Adonan Utama --</option>
                    {baseProducts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({formatRp(getEffectiveHpp(b), true)}/{b.unit})
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={baseQtyReq}
                      onChange={(e) => setBaseQtyReq(e.target.value)}
                      placeholder="Takaran"
                      className="boutique-input tabular-nums"
                    />
                    <span className="text-xs font-semibold text-slate-400 w-10">
                      {productsMap.get(parentBaseId)?.unit || 'gr'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bahan Tambahan / Topping / Kemasan (Opsional) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Tambahan Bahan / Topping / Kemasan (Opsional)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Kosongkan jika varian polos tanpa bahan tambahan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      ingredients[0] &&
                      setExtraIngRows((prev) => [
                        ...prev,
                        { ingredient_id: ingredients[0].id, qty_required: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-blue-800 text-xs font-bold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Tambah Topping
                  </button>
                </div>

                {extraIngRows.map((row, idx) => {
                  const ing = ingredientsMap.get(row.ingredient_id);
                  const rowCost =
                    (Number(row.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                    >
                      <select
                        value={row.ingredient_id}
                        onChange={(e) =>
                          setExtraIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, ingredient_id: e.target.value } : r
                            )
                          )
                        }
                        className="boutique-input h-10 flex-1 text-xs sm:text-sm"
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            [{i.category || 'Umum'}] {i.name} ({formatRp(i.cost_per_unit, true)}/{i.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        value={row.qty_required}
                        onChange={(e) =>
                          setExtraIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, qty_required: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Qty"
                        className="boutique-input h-10 w-24 text-xs sm:text-sm tabular-nums"
                      />
                      <span className="text-xs text-slate-400 w-9">{ing?.unit}</span>
                      <span className="text-xs font-bold w-20 text-right tabular-nums">
                        {formatRp(rowCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExtraIngRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {!editingProduct && fulfillmentType === 'BATCH' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Stok Awal Produk Jadi ({unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={initialStock}
                    onChange={(e) => setInitialStock(e.target.value)}
                    className="boutique-input tabular-nums"
                  />
                </div>
              )}

              <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-4 grid grid-cols-3 gap-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-400">Est. HPP / {unit}</p>
                  <p className="text-base font-extrabold text-sky-400">
                    {formatRp(variantCalc.totalHpp)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Laba Kotor</p>
                  <p className="text-base font-extrabold text-emerald-400">
                    {formatRp((Number(sellingPrice) || 0) - variantCalc.totalHpp)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Margin</p>
                  <p className="text-base font-extrabold">
                    {calcMarginPercent(sellingPrice, variantCalc.totalHpp).toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* FORM KHUSUS 3: BUNDLE (MENU VARIAN, NESTED PAKET & BAHAN KEMASAN) */}
          {itemType === 'BUNDLE' && (
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Kategori Menu
                  </label>
                  <select
                    value={customCategoryMode ? '__NEW__' : category}
                    onChange={(e) => {
                      if (e.target.value === '__NEW__') {
                        setCustomCategoryMode(true);
                        setCustomCategoryInput('');
                      } else {
                        setCustomCategoryMode(false);
                        setCategory(e.target.value);
                      }
                    }}
                    className="boutique-input"
                  >
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__NEW__">+ Kategori Baru...</option>
                  </select>
                  {customCategoryMode && (
                    <input
                      type="text"
                      required
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      placeholder="Ketik nama kategori..."
                      className="boutique-input mt-2 h-10 text-xs"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Satuan Paket
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="paket / box / hampers"
                    className="boutique-input"
                  />
                </div>
              </div>

              {/* Isi Menu Varian / Paket Lainnya */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-sky-400">
                    <Package className="w-4 h-4" strokeWidth={1.75} />
                    Isi Menu (Varian / Paket Lainnya)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const unused = availableBundleChildren.find(
                        (vp) => !bundleRows.some((r) => r.child_product_id === vp.id)
                      );
                      if (!unused) {
                        showToast('Semua menu yang tersedia sudah ada di paket.', 'info');
                        return;
                      }
                      setBundleRows((prev) => [
                        ...prev,
                        { child_product_id: unused.id, qty: '1' },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-sky-300 border border-indigo-100 dark:border-indigo-800 text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Tambah Menu
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {bundleRows.map((row, idx) => {
                    const child = productsMap.get(row.child_product_id);
                    const subCost = (Number(row.qty) || 0) * getEffectiveHpp(child);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                      >
                        <select
                          value={row.child_product_id}
                          onChange={(e) =>
                            setBundleRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, child_product_id: e.target.value } : r
                              )
                            )
                          }
                          className="boutique-input h-10 flex-1 text-xs sm:text-sm"
                        >
                          {availableBundleChildren.map((vp) => (
                            <option key={vp.id} value={vp.id}>
                              [{vp.item_type === 'BUNDLE' ? 'Paket' : 'Varian'}] {vp.name} (HPP: {formatRp(getEffectiveHpp(vp))})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          step="any"
                          required
                          value={row.qty}
                          onChange={(e) =>
                            setBundleRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, qty: e.target.value } : r
                              )
                            )
                          }
                          className="boutique-input h-10 w-20 text-center font-bold tabular-nums"
                        />
                        <span className="text-xs font-bold w-24 text-right tabular-nums">
                          {formatRp(subCost)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBundleRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bahan Kemasan Paket (Box, Stiker, Tas, dll) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Bahan Kemasan Paket (Box, Stiker, dll — Opsional)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Otomatis ikut dipotong dari stok bahan saat paket terjual.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      ingredients[0] &&
                      setBundleExtraIngRows((prev) => [
                        ...prev,
                        { ingredient_id: ingredients[0].id, qty_required: '1' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-sky-300 border border-blue-100 dark:border-blue-800 text-xs font-bold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Tambah Kemasan
                  </button>
                </div>

                {bundleExtraIngRows.map((row, idx) => {
                  const ing = ingredientsMap.get(row.ingredient_id);
                  const rowCost =
                    (Number(row.qty_required) || 0) * (Number(ing?.cost_per_unit) || 0);
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-blue-100 dark:border-blue-900 bg-[#F8FBFF] dark:bg-[#0B1120]"
                    >
                      <select
                        value={row.ingredient_id}
                        onChange={(e) =>
                          setBundleExtraIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, ingredient_id: e.target.value } : r
                            )
                          )
                        }
                        className="boutique-input h-10 flex-1 text-xs sm:text-sm"
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            [{i.category || 'Umum'}] {i.name} ({formatRp(i.cost_per_unit, true)}/{i.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        value={row.qty_required}
                        onChange={(e) =>
                          setBundleExtraIngRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, qty_required: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Qty"
                        className="boutique-input h-10 w-24 text-xs sm:text-sm tabular-nums"
                      />
                      <span className="text-xs text-slate-400 w-9">{ing?.unit}</span>
                      <span className="text-xs font-bold w-20 text-right tabular-nums">
                        {formatRp(rowCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBundleExtraIngRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-900 dark:bg-[#0B1120] border border-blue-900 text-white p-4 grid grid-cols-3 gap-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-400">Total HPP Paket</p>
                  <p className="text-base font-extrabold text-sky-400">
                    {formatRp(bundleTotalHpp)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Laba Kotor</p>
                  <p className="text-base font-extrabold text-emerald-400">
                    {formatRp((Number(sellingPrice) || 0) - bundleTotalHpp)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Margin Paket</p>
                  <p className="text-base font-extrabold">
                    {calcMarginPercent(sellingPrice, bundleTotalHpp).toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {itemType !== 'BASE' && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-blue-200 text-blue-600 focus:ring-sky-400"
              />
              Tampilkan di POS Kasir
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="boutique-btn-secondary rounded-full"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="boutique-btn-primary rounded-full">
              <Sparkles className="w-4 h-4" strokeWidth={1.75} />
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
