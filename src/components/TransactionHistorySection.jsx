import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Receipt,
  RefreshCw,
  Eye,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { db } from '../services/db';
import { useToast } from '../contexts/ToastContext';
import {
  formatDateTimeWita,
  formatNumber,
  formatRp,
  getWitaDateOffset,
  getWitaDateString,
  witaDateRangeToIso,
} from '../utils/format';
import ReceiptModal from './ReceiptModal';

export default function TransactionHistorySection({
  title = 'Riwayat Transaksi Penjualan',
  compact = false,
}) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(() => getWitaDateOffset(6));
  const [endDate, setEndDate] = useState(() => getWitaDateString());
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const { startIso, endIso } = witaDateRangeToIso(startDate, endDate);
      const data = await db.getOrders({ startIso, endIso });
      setOrders(data);
    } catch (err) {
      showToast(err.message || 'Gagal memuat riwayat transaksi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchPay = paymentFilter === 'ALL' || o.payment_method === paymentFilter;
      const matchQuery =
        !q ||
        o.invoice_number.toLowerCase().includes(q) ||
        (o.customer_name || '').toLowerCase().includes(q);
      return matchPay && matchQuery;
    });
  }, [orders, paymentFilter, search]);

  const totalFilteredRevenue = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
    [filteredOrders]
  );

  const getPaymentBadge = (method) => {
    if (method === 'CASH') {
      return 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (method === 'QRIS') {
      return 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';
    }
    return 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            className={
              compact
                ? 'text-lg font-extrabold tracking-tight text-slate-900 dark:text-white'
                : 'text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white'
            }
          >
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Cek rincian item, cetak ulang struk, atau kirim ringkasan via WhatsApp
          </p>
        </div>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="boutique-btn-secondary self-start rounded-full h-10 px-4 text-xs"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          Refresh
        </button>
      </div>

      {/* Filter bar */}
      <div className="boutique-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. invoice atau pelanggan..."
            className="boutique-input pl-10"
          />
        </div>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="boutique-input"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="boutique-input"
        />
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="boutique-input"
        >
          <option value="ALL">Semua Metode</option>
          <option value="CASH">Tunai (CASH)</option>
          <option value="QRIS">QRIS</option>
          <option value="TRANSFER">Transfer</option>
        </select>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs sm:text-sm">
        <span className="text-slate-500 dark:text-slate-400">
          Menampilkan{' '}
          <strong className="text-slate-900 dark:text-white">{filteredOrders.length}</strong>{' '}
          transaksi
        </span>
        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
          Total Nilai:{' '}
          <span className="text-blue-600 dark:text-sky-300">
            {formatRp(totalFilteredRevenue)}
          </span>
        </span>
      </div>

      {loading ? (
        <div className="boutique-card flex items-center justify-center py-14">
          <Loader2 className="w-7 h-7 text-sky-500 animate-spin" strokeWidth={1.75} />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="boutique-card text-center py-14 px-4">
          <div className="w-16 h-16 rounded-full bg-sky-50 dark:bg-slate-700/60 text-sky-400 flex items-center justify-center mx-auto mb-3">
            <Receipt className="w-7 h-7" strokeWidth={1.75} />
          </div>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Belum ada transaksi
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Coba ubah rentang tanggal atau filter pencarian di atas.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Clean Card List (< md) */}
          <div className="md:hidden space-y-3">
            {filteredOrders.map((order) => {
              const isExpanded = expandedId === order.id;
              const items = order.order_items || [];
              return (
                <div key={order.id} className="boutique-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                        {order.invoice_number}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeWita(order.created_at)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getPaymentBadge(
                        order.payment_method
                      )}`}
                    >
                      {order.payment_method}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        {order.customer_name || 'Pelanggan Umum'} •{' '}
                        <span className="text-slate-400">{order.order_type}</span>
                      </p>
                      <p className="text-base font-extrabold text-blue-600 dark:text-sky-300 tabular-nums mt-0.5">
                        {formatRp(order.total_amount)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : order.id)}
                        className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        {items.length} item
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Struk
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
                      {items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between text-xs bg-[#F7FAFC] dark:bg-slate-900/60 rounded-xl px-3 py-2"
                        >
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {formatNumber(it.qty)}x {it.product_name}
                            {it.notes && (
                              <span className="text-slate-400 italic"> ({it.notes})</span>
                            )}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatRp(it.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Minimalist Table (md: ke atas) */}
          <div className="hidden md:block boutique-card overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F0F7FF]/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3.5 px-5">Invoice</th>
                  <th className="py-3.5 px-4">Waktu (WITA)</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Tipe</th>
                  <th className="py-3.5 px-4">Metode</th>
                  <th className="py-3.5 px-4 text-right">Total Bayar</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {filteredOrders.map((order) => {
                  const isExpanded = expandedId === order.id;
                  const items = order.order_items || [];
                  return (
                    <>
                      <tr
                        key={order.id}
                        className="hover:bg-[#F0F7FF]/50 dark:hover:bg-slate-700/30 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono font-bold text-slate-900 dark:text-white">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : order.id)}
                            className="inline-flex items-center gap-1.5 hover:text-blue-600 dark:hover:text-sky-300"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            {order.invoice_number}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-300 whitespace-nowrap text-xs">
                          {formatDateTimeWita(order.created_at)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">
                          {order.customer_name || '-'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            {order.order_type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getPaymentBadge(
                              order.payment_method
                            )}`}
                          >
                            {order.payment_method}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatRp(order.total_amount)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-600 dark:text-sky-300 border border-sky-100 dark:border-sky-800 text-xs font-semibold transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Struk
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr
                          key={`${order.id}-detail`}
                          className="bg-[#F7FAFC] dark:bg-slate-900/50"
                        >
                          <td colSpan={7} className="px-6 py-3.5">
                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                              Item Terjual ({items.length}):
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {items.map((it) => (
                                <div
                                  key={it.id}
                                  className="flex items-center justify-between bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                                      {formatNumber(it.qty)}x {it.product_name}
                                    </span>
                                    {it.notes && (
                                      <p className="text-[11px] text-slate-400 italic">
                                        {it.notes}
                                      </p>
                                    )}
                                  </div>
                                  <span className="font-bold text-blue-600 dark:text-sky-300 tabular-nums">
                                    {formatRp(it.subtotal)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {selectedOrder && (
        <ReceiptModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}
    </div>
  );
}
