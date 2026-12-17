import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  StickyNote,
  CreditCard,
  Banknote,
  QrCode,
  Loader2,
  Coffee,
  Cookie,
  Package,
  Utensils,
  X,
  ChevronUp,
} from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatNumber, formatRp } from '../utils/format';
import { getProductAvailableQty } from '../utils/stock';
import ReceiptModal from '../components/ReceiptModal';

function getCategoryStyle(category) {
  if (category === 'Makanan' || category === 'Kue') {
    return {
      pill: 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50',
      thumb: 'from-rose-50 to-orange-50/60 dark:from-rose-950/30 dark:to-slate-800',
      iconColor: 'text-rose-300 dark:text-rose-400/70',
      Icon: Cookie,
    };
  }
  if (category === 'Minuman') {
    return {
      pill: 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/50',
      thumb: 'from-sky-50 to-blue-50/70 dark:from-sky-950/30 dark:to-slate-800',
      iconColor: 'text-sky-300 dark:text-sky-400/70',
      Icon: Coffee,
    };
  }
  if (category === 'Snack') {
    return {
      pill: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
      thumb: 'from-amber-50 to-orange-50/60 dark:from-amber-950/30 dark:to-slate-800',
      iconColor: 'text-amber-300 dark:text-amber-400/70',
      Icon: Cookie,
    };
  }
  if (category === 'Paket' || category === 'Kemasan / Paket') {
    return {
      pill: 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50',
      thumb: 'from-indigo-50 to-sky-50/70 dark:from-indigo-950/30 dark:to-slate-800',
      iconColor: 'text-indigo-300 dark:text-indigo-400/70',
      Icon: Package,
    };
  }
  return {
    pill: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    thumb: 'from-slate-50 to-sky-50/50 dark:from-slate-800 dark:to-slate-800',
    iconColor: 'text-slate-300',
    Icon: Utensils,
  };
}

export default function PosPage() {
  const { showToast } = useToast();
  const { profile } = useAuth();
  const [allProducts, setAllProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');

  // Keranjang & Checkout
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('DINE_IN');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [customerName, setCustomerName] = useState('');
  const [discount, setDiscount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  // Mobile slide-up cart drawer & subtle pulse on add
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [cartBounce, setCartBounce] = useState(false);

  useEffect(() => {
    if (!mobileCartOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMobileCartOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mobileCartOpen]);

  // Modal struk
  const [receiptOrder, setReceiptOrder] = useState(null);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodData, recData, bunData, ingData] = await Promise.all([
        db.getProducts(),
        db.getProductRecipes(),
        db.getProductBundles(),
        db.getIngredients(),
      ]);

      setAllProducts(prodData);
      setRecipes(recData);
      setBundles(bunData);
      setIngredients(ingData);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data menu POS', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const ingredientsMap = useMemo(
    () => new Map(ingredients.map((i) => [i.id, i])),
    [ingredients]
  );

  const productsMap = useMemo(
    () => new Map(allProducts.map((p) => [p.id, p])),
    [allProducts]
  );

  const activeProducts = useMemo(
    () => allProducts.filter((p) => p.is_active && p.item_type !== 'BASE'),
    [allProducts]
  );

  const posCategories = useMemo(() => {
    const set = new Set(['Semua']);
    for (const p of activeProducts) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat = category === 'Semua' || p.category === category;
      const matchSearch = !q || p.name.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeProducts, category, search]);

  const getAvail = useCallback(
    (product) =>
      getProductAvailableQty(
        product,
        recipes,
        ingredientsMap,
        productsMap,
        bundles
      ),
    [recipes, ingredientsMap, productsMap, bundles]
  );

  const addToCart = (product) => {
    const avail = getAvail(product);
    if (avail <= 0) {
      showToast(`Stok "${product.name}" sedang habis.`, 'error');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > avail) {
          showToast(
            `Maksimal stok tersedia untuk "${product.name}" adalah ${avail}.`,
            'error'
          );
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { product, qty: 1, notes: '' }];
    });

    setCartBounce(true);
    setTimeout(() => setCartBounce(false), 260);
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          const avail = getAvail(item.product);
          if (nextQty > avail) {
            showToast(`Stok "${item.product.name}" hanya tersedia ${avail}.`, 'error');
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter(Boolean)
    );
  };

  const updateCartNotes = (productId, notes) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, notes } : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.product.selling_price) * item.qty,
        0
      ),
    [cart]
  );

  const numericDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = Math.max(0, subtotal - numericDiscount);
  const numericCash = Math.max(0, Number(cashReceived) || 0);
  const changeAmount =
    paymentMethod === 'CASH' ? Math.max(0, numericCash - totalAmount) : 0;

  const totalItemsCount = cart.reduce((acc, c) => acc + c.qty, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      showToast('Keranjang masih kosong.', 'error');
      return;
    }

    if (paymentMethod === 'CASH' && numericCash < totalAmount) {
      showToast('Uang tunai yang diterima kurang dari total pembayaran.', 'error');
      return;
    }

    setProcessing(true);
    try {
      const payloadItems = cart.map((c) => ({
        product_id: c.product.id,
        qty: c.qty,
        notes: c.notes || '',
      }));

      const data = await db.processPosOrder({
        payment_method: paymentMethod,
        order_type: orderType,
        discount: numericDiscount,
        cash_received: paymentMethod === 'CASH' ? numericCash : totalAmount,
        customer_name: customerName.trim(),
        notes: orderNotes.trim(),
        items: payloadItems,
        cashier_id: profile?.id || null,
      });

      showToast(`Transaksi ${data.invoice_number} berhasil disimpan!`);
      setReceiptOrder(data);
      setCart([]);
      setDiscount('');
      setCashReceived('');
      setCustomerName('');
      setOrderNotes('');
      setMobileCartOpen(false);
      await loadPosData();
    } catch (err) {
      showToast(err.message || 'Gagal memproses transaksi.', 'error', 5000);
    } finally {
      setProcessing(false);
    }
  };

  const CartPanel = () => (
    <div className="boutique-card flex flex-col h-full overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-700/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center">
            <ShoppingCart className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Keranjang Pesanan
            </h2>
            <p className="text-[11px] text-slate-400">{totalItemsCount} item dipilih</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              onClick={() => setCart([])}
              className="text-xs font-semibold text-rose-500 hover:text-rose-600 px-2.5 py-1 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              Kosongkan
            </button>
          )}
          <button
            onClick={() => setMobileCartOpen(false)}
            className="lg:hidden p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Order Type & Customer */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/80 space-y-2.5 bg-[#F7FAFC]/70 dark:bg-slate-900/40">
        <div className="segmented-tabs w-full grid grid-cols-3">
          {[
            { id: 'DINE_IN', label: 'Dine In' },
            { id: 'TAKEAWAY', label: 'Takeaway' },
            { id: 'PRE_ORDER', label: 'Pre-Order' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOrderType(t.id)}
              className={`py-1.5 px-2 text-xs font-semibold transition-all duration-200 ${
                orderType === t.id ? 'segmented-tab-active' : 'segmented-tab-idle'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Nama pelanggan / No. Meja (opsional)"
          className="boutique-input h-10 text-xs"
        />
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[160px]">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8">
            <div className="w-14 h-14 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mb-3">
              <ShoppingCart className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Keranjang Masih Kosong
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
              Ketuk katalog menu di sebelah kiri untuk mulai pesanan.
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.product.id}
              className="rounded-2xl border border-slate-200/70 dark:border-slate-700 p-3 space-y-2.5 bg-white dark:bg-slate-900/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {item.product.name}
                  </p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {formatRp(item.product.selling_price)} × {item.qty} ={' '}
                    <span className="font-bold text-blue-600 dark:text-sky-300">
                      {formatRp(Number(item.product.selling_price) * item.qty)}
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => removeFromCart(item.product.id)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1">
                  <StickyNote
                    className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) => updateCartNotes(item.product.id, e.target.value)}
                    placeholder="Catatan (less sugar, pedas)"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
                <div className="flex items-center gap-1 bg-sky-50/80 dark:bg-slate-800 rounded-full p-1">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.product.id, -1)}
                    className="w-7 h-7 rounded-full bg-white dark:bg-slate-700 shadow-2xs flex items-center justify-center text-slate-600 dark:text-slate-200 active:scale-95 transition-transform"
                  >
                    <Minus className="w-3 h-3" strokeWidth={2} />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.product.id, 1)}
                    className="w-7 h-7 rounded-full bg-white dark:bg-slate-700 shadow-2xs flex items-center justify-center text-slate-600 dark:text-slate-200 active:scale-95 transition-transform"
                  >
                    <Plus className="w-3 h-3" strokeWidth={2} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Payment & Summary */}
      <div className="p-4 pb-24 lg:pb-4 border-t border-slate-100 dark:border-slate-700/80 bg-[#F7FAFC]/80 dark:bg-slate-900/50 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Diskon (Rp)
            </label>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="0"
              className="boutique-input h-10 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Catatan Order
            </label>
            <input
              type="text"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Opsional..."
              className="boutique-input h-10 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Metode Pembayaran
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'CASH', label: 'Tunai', icon: Banknote },
              { id: 'QRIS', label: 'QRIS', icon: QrCode },
              { id: 'TRANSFER', label: 'Transfer', icon: CreditCard },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`flex items-center justify-center gap-1.5 h-10 px-2 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                    paymentMethod === m.id
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-transparent shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-sky-50/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {paymentMethod === 'CASH' && (
          <div className="space-y-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Uang Tunai
              </label>
              <input
                type="number"
                min="0"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(totalAmount)}
                className="w-36 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-right font-bold text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-400/50"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCashReceived(String(totalAmount))}
                className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 text-[11px] font-semibold text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800"
              >
                Uang Pas
              </button>
              {[20000, 50000, 100000].map((nominal) => (
                <button
                  key={nominal}
                  type="button"
                  onClick={() => setCashReceived(String(nominal))}
                  className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-200 tabular-nums"
                >
                  {formatRp(nominal)}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-100 dark:border-slate-700">
              <span className="text-slate-400">Kembalian</span>
              <span
                className={`font-extrabold tabular-nums ${
                  numericCash >= totalAmount
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-rose-500 dark:text-rose-300'
                }`}
              >
                {numericCash >= totalAmount
                  ? formatRp(changeAmount)
                  : `Kurang ${formatRp(totalAmount - numericCash)}`}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-1 text-xs pt-1 tabular-nums">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal</span>
            <span>{formatRp(subtotal)}</span>
          </div>
          {numericDiscount > 0 && (
            <div className="flex justify-between text-rose-500 dark:text-rose-300">
              <span>Diskon</span>
              <span>-{formatRp(numericDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold pt-1 text-slate-900 dark:text-white">
            <span>Total Bayar</span>
            <span className="text-blue-600 dark:text-sky-300">
              {formatRp(totalAmount)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={processing || cart.length === 0}
          className="boutique-btn-primary w-full rounded-full"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              Memproses...
            </>
          ) : (
            <span>Bayar & Cetak Struk</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-5 lg:h-[calc(100vh-110px)]">
      {/* Left: Katalog Cafe */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu favorit..."
              className="boutique-input pl-10 rounded-full bg-white dark:bg-slate-800"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {posCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                  category === cat
                    ? 'bg-blue-600 dark:bg-sky-500 text-white dark:text-slate-950 shadow-sm'
                    : 'bg-white dark:bg-[#131C31] border border-blue-100 dark:border-blue-900 text-slate-600 dark:text-slate-300 hover:bg-blue-50/70'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Cafe Catalog Cards Grid */}
        <div className="flex-1 overflow-y-auto pr-1 pb-28 lg:pb-2">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="boutique-card p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mx-auto mb-3">
                <Coffee className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Menu Tidak Ditemukan
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Ubah kata kunci pencarian atau aktifkan menu di halaman Menu & Resep.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredProducts.map((product) => {
                const avail = getAvail(product);
                const outOfStock = avail <= 0;
                const inCart = cart.find((c) => c.product.id === product.id);
                const isBatch = product.production_type === 'BATCH';
                const catStyle = getCategoryStyle(product.category);
                const CatIcon = catStyle.Icon;

                return (
                  <div
                    key={product.id}
                    onClick={() => !outOfStock && addToCart(product)}
                    className={`boutique-card p-3 flex flex-col justify-between relative group select-none ${
                      outOfStock
                        ? 'opacity-55 cursor-not-allowed'
                        : inCart
                        ? 'cursor-pointer ring-2 ring-sky-400 border-sky-300 dark:border-sky-500 active:scale-[0.98]'
                        : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]'
                    }`}
                  >
                    {/* Thumbnail Area + Pill Stock Badge in top-right corner */}
                    <div>
                      <div
                        className={`relative aspect-[4/3] rounded-xl bg-gradient-to-br ${catStyle.thumb} mb-3 overflow-hidden flex items-center justify-center`}
                      >
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <CatIcon
                            className={`w-9 h-9 ${catStyle.iconColor}`}
                            strokeWidth={1.5}
                          />
                        )}

                        {/* Stock Pill Badge (top-right corner) */}
                        <span
                          className={`absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs backdrop-blur-xs tabular-nums ${
                            outOfStock
                              ? 'bg-rose-50/95 text-rose-600 dark:bg-rose-950/80 dark:text-rose-300'
                              : isBatch && avail <= 5
                              ? 'bg-amber-50/95 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                              : 'bg-white/90 text-emerald-600 dark:bg-slate-900/80 dark:text-emerald-300'
                          }`}
                        >
                          {outOfStock
                            ? 'Habis'
                            : isBatch
                            ? `Stok ${formatNumber(avail)}`
                            : 'Ready'}
                        </span>

                        {inCart && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold shadow tabular-nums">
                            {inCart.qty}x
                          </span>
                        )}
                      </div>

                      {/* Category Pill */}
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border mb-1.5 ${catStyle.pill}`}
                      >
                        {product.category}
                      </span>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {product.name}
                      </h3>
                    </div>

                    {/* Price + Circular + Button in bottom-right */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-blue-600 dark:text-sky-300 tabular-nums">
                        {formatRp(product.selling_price)}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(product);
                        }}
                        aria-label={`Tambah ${product.name}`}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
                          outOfStock
                            ? 'bg-slate-100 text-slate-300 dark:bg-slate-700 dark:text-slate-500'
                            : 'bg-sky-50 dark:bg-sky-950/60 text-blue-600 dark:text-sky-300 hover:bg-gradient-to-r hover:from-sky-500 hover:to-blue-600 hover:text-white shadow-2xs active:scale-90'
                        }`}
                      >
                        <Plus className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Right Cart */}
      <div className="hidden lg:block w-[390px] xl:w-[410px] shrink-0 h-full">
        <CartPanel />
      </div>

      {/* Mobile Floating Pill Cart Bar */}
      <div
        style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
        className="lg:hidden fixed left-0 right-0 z-30 px-3 pointer-events-none"
      >
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className={`pointer-events-auto w-full rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950 text-white px-4 py-3 shadow-lg shadow-blue-600/30 flex items-center justify-between transition-transform duration-200 ${
            cartBounce ? 'scale-[1.03]' : 'scale-100'
          } active:scale-[0.98]`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center font-extrabold text-xs tabular-nums">
              {totalItemsCount}
            </div>
            <div className="text-left">
              <p className="text-xs font-bold leading-tight">Keranjang Cafe</p>
              <p className="text-[10px] text-sky-100">Ketuk untuk bayar & cetak struk</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold tabular-nums">
              {formatRp(totalAmount)}
            </span>
            <ChevronUp className="w-4 h-4" strokeWidth={2} />
          </div>
        </button>
      </div>

      {/* Mobile Slide-Up Cart Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setMobileCartOpen(false)} />
          <div className="relative z-10 w-full max-w-lg h-[82vh] sm:h-[88vh] bg-white dark:bg-[#131C31] border-t border-blue-100 dark:border-[#1E3A8A] rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl">
            <CartPanel />
          </div>
        </div>
      )}

      {receiptOrder && (
        <ReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
      )}
    </div>
  );
}
