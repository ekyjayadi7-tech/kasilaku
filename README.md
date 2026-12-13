# Kasilaku F&B — POS, Multi-BOM, Produksi & Laporan Keuangan

Aplikasi web manajemen usaha makanan & minuman (F&B) dengan arsitektur **Hybrid Local-First (`localStorage`) & Cloud (`Supabase`)**, tema **Clean White & Nuansa Biru Minimalis** lengkap dengan **Light / Dark Mode**, serta format **Rupiah (`Rp`)** dan zona waktu **WITA (`Asia/Makassar`)**.

## Struktur Menu Utama
1. **Dashboard & Riwayat:** Metrik hari ini (Omzet, HPP Terjual, Biaya Operasional, Laba Bersih), grafik penjualan 7 hari, alert bahan baku menipis, serta riwayat transaksi penjualan terintegrasi.
2. **POS Kasir:** Grid menu (badge sisa stok untuk produk `BATCH` & `Ready` untuk `DIRECT`), catatan item, diskon, kalkulator tunai, cetak struk & kirim WhatsApp.
3. **Bahan & Pembelian (2 Tab):** Stok Bahan Baku (Stock Opname, Waste, Log Mutasi) & Pembelian Bahan Multi-Item (Moving Average Cost).
4. **Menu & Resep (3 Tingkat Hierarki):**
   - `BASE` (Adonan Utama / Bahan Awal): Susun daftar bahan baku mentah & total hasil jadi adonan untuk menghitung HPP per satuan.
   - `VARIANT` (Menu Varian): Wajib memilih 1 Adonan Utama + takaran adonan, plus bahan tambahan/topping/kemasan opsional (`BATCH` atau `DIRECT`).
   - `BUNDLE` (Menu Paket): Gabungan dari beberapa Menu Varian (`VARIANT`).
5. **Produksi, Simulasi HPP & Biaya (3 Tab):** Produksi Adonan Utama & Multi-Varian sekaligus dalam 1 batch, Simulasi HPP (Adonan Utama + bahan tambahan opsional), dan pencatatan Biaya Operasional (`operational_expenses`: Gas LPG, Token Listrik, Air, Transport, Gaji Harian, Lain-lain).
6. **Laporan Lengkap (4 Tab + Export CSV):** Laporan Pembelian, Pemakaian Bahan, Penjualan, dan Keuntungan & Kerugian (Laba Rugi).

## Menjalankan Lokal (`localhost:5173`)
```bash
npm install
npm run dev
```

## Deploy ke Supabase & Netlify (Web + PWA)
1. Jalankan [supabase/schema.sql](supabase/schema.sql) pada SQL Editor Supabase.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env` atau Environment Variables Netlify.
3. `public/_redirects` (`/*    /index.html   200`) dan `netlify.toml` sudah tersedia untuk SPA routing.
4. Aplikasi sudah mendukung **PWA (Progressive Web App)** via `vite-plugin-pwa`: saat dibuka di Chrome Android atau Safari iPhone, pilih **Add to Home Screen / Install App** untuk memasangnya seperti aplikasi native tanpa file `.apk`.
