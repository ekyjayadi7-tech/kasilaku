import { useEffect, useState } from 'react';
import { Printer, MessageCircle, Copy, X, CheckCircle2 } from 'lucide-react';
import { formatDateTimeWita, formatNumber, formatRp } from '../utils/format';
import { useToast } from '../contexts/ToastContext';

const ORDER_TYPE_LABEL = {
  DINE_IN: 'Dine In',
  TAKEAWAY: 'Takeaway',
  PRE_ORDER: 'Pre-Order',
};

const PAYMENT_LABEL = {
  CASH: 'Tunai',
  QRIS: 'QRIS',
  TRANSFER: 'Transfer Bank',
};

export default function ReceiptModal({ order, onClose }) {
  const [waPhone, setWaPhone] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    if (!order) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [order, onClose]);

  if (!order) return null;

  const items = order.items || order.order_items || [];

  const buildPlainTextReceipt = () => {
    const lines = [
      '*STRUK PEMBAYARAN - KASILAKU CAFE*',
      `No. Invoice: ${order.invoice_number}`,
      `Waktu: ${formatDateTimeWita(order.created_at)}`,
      `Tipe: ${ORDER_TYPE_LABEL[order.order_type] || order.order_type}`,
      order.customer_name ? `Pelanggan: ${order.customer_name}` : null,
      '--------------------------------',
      ...items.map((item) => {
        const noteStr = item.notes ? ` (${item.notes})` : '';
        return `${formatNumber(item.qty)}x ${item.product_name}${noteStr}\n   ${formatRp(item.subtotal)}`;
      }),
      '--------------------------------',
      `Subtotal: ${formatRp(order.subtotal)}`,
      Number(order.discount) > 0 ? `Diskon: -${formatRp(order.discount)}` : null,
      `*TOTAL BAYAR: ${formatRp(order.total_amount)}*`,
      `Pembayaran: ${PAYMENT_LABEL[order.payment_method] || order.payment_method}`,
      order.payment_method === 'CASH'
        ? `Tunai: ${formatRp(order.cash_received)}\nKembalian: ${formatRp(order.change_amount)}`
        : null,
      '',
      'Terima kasih telah berkunjung!',
    ].filter(Boolean);

    return lines.join('\n');
  };

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt());
      showToast('Teks struk berhasil disalin ke clipboard!');
    } catch {
      showToast('Gagal menyalin teks struk.', 'error');
    }
  };

  const handleSendWhatsApp = () => {
    let phone = waPhone.replace(/[^0-9]/g, '');
    if (phone.startsWith('0')) {
      phone = '62' + phone.slice(1);
    }
    const text = encodeURIComponent(buildPlainTextReceipt());
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/55 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#131C31] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-blue-100 dark:border-[#1E3A8A] overflow-hidden flex flex-col max-h-[82vh] sm:max-h-[92vh]">
        <div className="sm:hidden w-10 h-1 rounded-full bg-blue-200 dark:bg-blue-900 mx-auto mt-3" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-blue-100/80 dark:border-[#1E3A8A] bg-gradient-to-r from-[#F8FBFF] to-white dark:from-[#0B1120]/60 dark:to-[#131C31]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Struk Digital
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {order.invoice_number}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto bg-[#F8FBFF] dark:bg-[#0B1120]/70">
          <div
            id="printable-receipt"
            className="bg-white border border-dashed border-slate-300 rounded-2xl p-5 font-mono text-xs text-slate-800 space-y-3 shadow-xs tabular-nums"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <p className="text-sm font-extrabold tracking-wide text-slate-900">
                KASILAKU CAFE
              </p>
              <p className="text-[11px] text-slate-500">POS & Manajemen Kuliner</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {formatDateTimeWita(order.created_at)}
              </p>
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice</span>
                <span className="font-bold">{order.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tipe Pesanan</span>
                <span>{ORDER_TYPE_LABEL[order.order_type] || order.order_type}</span>
              </div>
              {order.customer_name && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Pelanggan</span>
                  <span>{order.customer_name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Pembayaran</span>
                <span>{PAYMENT_LABEL[order.payment_method] || order.payment_method}</span>
              </div>
            </div>

            <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
              {items.map((item, idx) => (
                <div key={item.id || idx}>
                  <div className="flex justify-between font-semibold">
                    <span>
                      {formatNumber(item.qty)}x {item.product_name}
                    </span>
                    <span>{formatRp(item.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>@ {formatRp(item.unit_price)}</span>
                    {item.notes && <span className="italic">Catatan: {item.notes}</span>}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span>{formatRp(order.subtotal)}</span>
              </div>
              {Number(order.discount) > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon</span>
                  <span>-{formatRp(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                <span>TOTAL</span>
                <span>{formatRp(order.total_amount)}</span>
              </div>
              {order.payment_method === 'CASH' && (
                <>
                  <div className="flex justify-between text-[11px] pt-1">
                    <span className="text-slate-500">Tunai Diterima</span>
                    <span>{formatRp(order.cash_received)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold text-emerald-700">
                    <span>Kembalian</span>
                    <span>{formatRp(order.change_amount)}</span>
                  </div>
                </>
              )}
            </div>

            {order.notes && (
              <div className="pt-2 border-t border-dashed border-slate-300 text-[11px] text-slate-500">
                Catatan: {order.notes}
              </div>
            )}

            <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
              Terima kasih atas pesanan Anda!
            </p>
          </div>
        </div>

        <div className="p-4 pb-24 sm:pb-4 border-t border-blue-100/80 dark:border-[#1E3A8A] bg-white dark:bg-[#131C31] space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nomor WhatsApp Pelanggan (opsional, misal 0812xxxx)
            </label>
            <input
              type="tel"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="Kosongkan untuk pilih kontak di WhatsApp"
              className="boutique-input"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="boutique-btn-secondary h-11 px-2 text-xs sm:text-sm"
            >
              <Printer className="w-4 h-4" strokeWidth={1.75} />
              Cetak
            </button>
            <button
              type="button"
              onClick={handleCopyReceipt}
              className="boutique-btn-secondary h-11 px-2 text-xs sm:text-sm"
            >
              <Copy className="w-4 h-4" strokeWidth={1.75} />
              Salin
            </button>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs sm:text-sm px-2 shadow-sm active:scale-[0.98] transition-all duration-200"
            >
              <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
