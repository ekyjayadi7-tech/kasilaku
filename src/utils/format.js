export const WITA_TIMEZONE = 'Asia/Makassar';

/**
 * Format angka ke mata uang Rupiah Indonesia (Rp)
 */
export function formatRp(value, withDecimals = false) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(num);
}

/**
 * Format angka biasa dengan pemisah ribuan Indonesia (default bulat tanpa desimal untuk stok & qty)
 */
export function formatNumber(value, maxDecimals = 0) {
  const raw = Number(value) || 0;
  const num = maxDecimals === 0 ? Math.round(raw) : raw;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

/**
 * Format tanggal dan jam ke zona waktu WITA (Asia/Makassar)
 */
export function formatDateTimeWita(dateInput) {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: WITA_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date) + ' WITA'
  );
}

/**
 * Format tanggal saja (WITA)
 */
export function formatDateWita(dateInput) {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WITA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Format jam saja (WITA)
 */
export function formatTimeWita(dateInput) {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: WITA_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date) + ' WITA'
  );
}

/**
 * Mengembalikan string tanggal YYYY-MM-DD sesuai zona waktu WITA (+08:00)
 */
export function getWitaDateString(dateInput = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WITA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(dateInput));

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Mengembalikan string tanggal YYYY-MM-DD mundur N hari di WITA
 */
export function getWitaDateOffset(daysAgo = 0) {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  return getWitaDateString(now);
}

/**
 * Konversi rentang tanggal YYYY-MM-DD (WITA +08:00) ke ISO UTC untuk query Supabase
 */
export function witaDateRangeToIso(startDateStr, endDateStr) {
  const startIso = new Date(`${startDateStr}T00:00:00+08:00`).toISOString();
  const endIso = new Date(`${endDateStr}T23:59:59.999+08:00`).toISOString();
  return { startIso, endIso };
}

/**
 * Export array of objects menjadi file CSV (kompatibel Excel dengan BOM UTF-8)
 */
export function exportToCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map((h) => escapeCell(h.label)).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h.key])).join(',')),
  ];

  // Tambahkan UTF-8 BOM agar Excel langsung membaca karakter & pemisah dengan benar
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
