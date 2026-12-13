-- ============================================================================
-- KASILAKU F&B MANAGEMENT SYSTEM (POS, Inventory, Produksi & HPP)
-- Terinspirasi dari arsitektur TREPO
-- Idempotent PostgreSQL / Supabase Migration Script
-- Zona Waktu Bisnis: WITA (Asia/Makassar)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Profiles (Sinkron dengan auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'Pengguna',
  role text NOT NULL DEFAULT 'kasir' CHECK (role IN ('admin', 'kasir')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.2 Ingredients (Gudang Bahan Baku)
CREATE TABLE IF NOT EXISTS public.ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  unit text NOT NULL DEFAULT 'gram',
  current_stock numeric(14, 4) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock numeric(14, 4) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  cost_per_unit numeric(14, 4) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.3 Stock Movements (Log Pergerakan Stok Bahan Baku)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('IN', 'OUT_PRODUCTION', 'OUT_SALES', 'ADJUSTMENT', 'WASTE')),
  qty numeric(14, 4) NOT NULL,
  unit_cost numeric(14, 4) NOT NULL DEFAULT 0,
  notes text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.4 Products (Menu Makanan, Minuman, Paket)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Makanan' CHECK (category IN ('Makanan', 'Minuman', 'Paket')),
  production_type text NOT NULL DEFAULT 'DIRECT' CHECK (production_type IN ('BATCH', 'DIRECT')),
  selling_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  estimated_hpp numeric(14, 2) NOT NULL DEFAULT 0 CHECK (estimated_hpp >= 0),
  actual_hpp numeric(14, 2) NOT NULL DEFAULT 0 CHECK (actual_hpp >= 0),
  current_stock numeric(14, 4) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  is_active boolean NOT NULL DEFAULT true,
  image_url text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1.5 Product Recipes / Bill of Materials (BOM)
CREATE TABLE IF NOT EXISTS public.product_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  qty_required numeric(14, 4) NOT NULL CHECK (qty_required > 0),
  CONSTRAINT uq_product_recipe_ingredient UNIQUE (product_id, ingredient_id)
);

-- 1.6 HPP Simulations (Simulasi HPP tanpa potong stok)
CREATE TABLE IF NOT EXISTS public.hpp_simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_name text NOT NULL,
  target_selling_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (target_selling_price >= 0),
  overhead_cost numeric(14, 2) NOT NULL DEFAULT 0 CHECK (overhead_cost >= 0),
  ingredients_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_hpp numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_hpp >= 0),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.7 Productions (Riwayat Produksi Batch)
CREATE TABLE IF NOT EXISTS public.productions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  batch_qty numeric(14, 4) NOT NULL CHECK (batch_qty > 0),
  total_cost numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  hpp_per_unit numeric(14, 2) NOT NULL DEFAULT 0 CHECK (hpp_per_unit >= 0),
  notes text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.8 Daily Invoice Counters (Penomoran Invoice Otomatis WITA)
CREATE TABLE IF NOT EXISTS public.daily_invoice_counters (
  invoice_date date PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0
);

-- 1.9 Orders (Transaksi Penjualan POS)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  cashier_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name text DEFAULT '',
  payment_method text NOT NULL CHECK (payment_method IN ('CASH', 'QRIS', 'TRANSFER')),
  order_type text NOT NULL CHECK (order_type IN ('DINE_IN', 'TAKEAWAY', 'PRE_ORDER')),
  subtotal numeric(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  cash_received numeric(14, 2) NOT NULL DEFAULT 0 CHECK (cash_received >= 0),
  change_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  total_hpp numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_hpp >= 0),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.10 Order Items (Detail Item + Snapshot HPP saat transaksi)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  qty numeric(14, 4) NOT NULL CHECK (qty > 0),
  unit_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  hpp_at_sale numeric(14, 2) NOT NULL DEFAULT 0 CHECK (hpp_at_sale >= 0),
  subtotal numeric(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  notes text DEFAULT ''
);

-- Indexes untuk performa query dashboard, laporan, dan POS
CREATE INDEX IF NOT EXISTS idx_stock_movements_ingredient ON public.stock_movements(ingredient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_recipes_product ON public.product_recipes(product_id);
CREATE INDEX IF NOT EXISTS idx_product_recipes_ingredient ON public.product_recipes(ingredient_id);
CREATE INDEX IF NOT EXISTS idx_productions_product ON public.productions(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_cashier ON public.orders(cashier_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON public.order_items(product_id);

-- ============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- 2.1 Helper cek role user saat ini (SECURITY DEFINER agar bebas rekursi RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 2.2 Auto-create profile saat user baru mendaftar di auth.users
-- User pertama otomatis menjadi 'admin', selanjutnya mengikuti metadata atau default 'kasir'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_count integer;
  v_role text;
  v_full_name text;
BEGIN
  SELECT count(*) INTO v_user_count FROM public.profiles;

  v_role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), CASE WHEN v_user_count = 0 THEN 'admin' ELSE 'kasir' END);
  IF v_role NOT IN ('admin', 'kasir') THEN
    v_role := 'kasir';
  END IF;

  v_full_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    split_part(COALESCE(NEW.email, 'User'), '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (NEW.id, v_full_name, v_role)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2.3 Sinkronisasi otomatis estimated_hpp pada products saat resep atau harga bahan berubah
CREATE OR REPLACE FUNCTION public.recalculate_product_estimated_hpp(p_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est_hpp numeric(14, 2);
BEGIN
  SELECT COALESCE(ROUND(SUM(pr.qty_required * i.cost_per_unit), 2), 0)
  INTO v_est_hpp
  FROM public.product_recipes pr
  JOIN public.ingredients i ON i.id = pr.ingredient_id
  WHERE pr.product_id = p_product_id;

  UPDATE public.products
  SET estimated_hpp = v_est_hpp,
      updated_at = now()
  WHERE id = p_product_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_hpp_from_recipe()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_product_estimated_hpp(OLD.product_id);
    RETURN OLD;
  ELSE
    PERFORM public.recalculate_product_estimated_hpp(NEW.product_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_product_recipes_sync_hpp ON public.product_recipes;
CREATE TRIGGER trg_product_recipes_sync_hpp
  AFTER INSERT OR UPDATE OR DELETE ON public.product_recipes
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_hpp_from_recipe();

CREATE OR REPLACE FUNCTION public.trg_sync_hpp_from_ingredient()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod_id uuid;
BEGIN
  IF NEW.cost_per_unit IS DISTINCT FROM OLD.cost_per_unit THEN
    FOR v_prod_id IN
      SELECT DISTINCT product_id FROM public.product_recipes WHERE ingredient_id = NEW.id
    LOOP
      PERFORM public.recalculate_product_estimated_hpp(v_prod_id);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ingredients_sync_hpp ON public.ingredients;
CREATE TRIGGER trg_ingredients_sync_hpp
  AFTER UPDATE OF cost_per_unit ON public.ingredients
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_hpp_from_ingredient();

-- ============================================================================
-- 3. ATOMIC RPC FUNCTIONS (POS, PRODUKSI, RESTOCK & OPNAME)
-- ============================================================================

-- 3.1 Generator nomor invoice harian otomatis (Zona WITA / Asia/Makassar)
CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wita_date date;
  v_seq integer;
BEGIN
  v_wita_date := (now() AT TIME ZONE 'Asia/Makassar')::date;

  INSERT INTO public.daily_invoice_counters (invoice_date, last_seq)
  VALUES (v_wita_date, 1)
  ON CONFLICT (invoice_date)
  DO UPDATE SET last_seq = public.daily_invoice_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN 'INV-' || to_char(v_wita_date, 'YYYYMMDD') || '-' || lpad(v_seq::text, 4, '0');
END;
$$;

-- 3.2 RPC Restock Bahan Baku (Weighted Average Cost + Log Movement)
CREATE OR REPLACE FUNCTION public.restock_ingredient(
  p_ingredient_id uuid,
  p_qty numeric,
  p_total_cost numeric,
  p_notes text DEFAULT 'Belanja / Restock bahan'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ing public.ingredients%ROWTYPE;
  v_unit_cost numeric(14, 4);
  v_new_stock numeric(14, 4);
  v_new_cost numeric(14, 4);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat melakukan restock bahan baku.';
  END IF;

  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Jumlah restock harus lebih dari 0.';
  END IF;

  IF p_total_cost IS NULL OR p_total_cost < 0 THEN
    RAISE EXCEPTION 'Total biaya belanja tidak valid.';
  END IF;

  SELECT * INTO v_ing
  FROM public.ingredients
  WHERE id = p_ingredient_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bahan baku tidak ditemukan.';
  END IF;

  v_unit_cost := ROUND(p_total_cost / p_qty, 4);
  v_new_stock := v_ing.current_stock + p_qty;

  -- Rumus Rata-Rata Tertimbang (Weighted Average Cost)
  IF v_ing.current_stock > 0 THEN
    v_new_cost := ROUND(((v_ing.current_stock * v_ing.cost_per_unit) + p_total_cost) / v_new_stock, 4);
  ELSE
    v_new_cost := v_unit_cost;
  END IF;

  UPDATE public.ingredients
  SET current_stock = v_new_stock,
      cost_per_unit = v_new_cost,
      updated_at = now()
  WHERE id = p_ingredient_id;

  INSERT INTO public.stock_movements (
    ingredient_id, type, qty, unit_cost, notes, created_by
  ) VALUES (
    p_ingredient_id,
    'IN',
    p_qty,
    v_unit_cost,
    COALESCE(NULLIF(trim(p_notes), ''), 'Belanja / Restock bahan'),
    v_user_id
  );

  RETURN jsonb_build_object(
    'ingredient_id', p_ingredient_id,
    'previous_stock', v_ing.current_stock,
    'new_stock', v_new_stock,
    'previous_cost_per_unit', v_ing.cost_per_unit,
    'new_cost_per_unit', v_new_cost
  );
END;
$$;

-- 3.3 RPC Stock Opname / Penyesuaian & Waste
CREATE OR REPLACE FUNCTION public.adjust_ingredient_stock(
  p_ingredient_id uuid,
  p_type text,
  p_qty numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ing public.ingredients%ROWTYPE;
  v_new_stock numeric(14, 4);
  v_movement_qty numeric(14, 4);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menyesuaikan stok.';
  END IF;

  IF p_type NOT IN ('ADJUSTMENT', 'WASTE') THEN
    RAISE EXCEPTION 'Tipe penyesuaian harus ADJUSTMENT atau WASTE.';
  END IF;

  SELECT * INTO v_ing
  FROM public.ingredients
  WHERE id = p_ingredient_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bahan baku tidak ditemukan.';
  END IF;

  IF p_type = 'WASTE' THEN
    IF p_qty IS NULL OR p_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah waste/rusak harus lebih dari 0.';
    END IF;
    IF v_ing.current_stock < p_qty THEN
      RAISE EXCEPTION 'Stok "%" tidak mencukupi untuk dicatat waste (tersedia: %, input: %).', v_ing.name, v_ing.current_stock, p_qty;
    END IF;
    v_new_stock := v_ing.current_stock - p_qty;
    v_movement_qty := p_qty;
  ELSE
    -- ADJUSTMENT: p_qty adalah stok fisik aktual hasil stock opname
    IF p_qty IS NULL OR p_qty < 0 THEN
      RAISE EXCEPTION 'Stok fisik hasil opname tidak boleh negatif.';
    END IF;
    v_new_stock := p_qty;
    v_movement_qty := p_qty - v_ing.current_stock;
  END IF;

  UPDATE public.ingredients
  SET current_stock = v_new_stock,
      updated_at = now()
  WHERE id = p_ingredient_id;

  INSERT INTO public.stock_movements (
    ingredient_id, type, qty, unit_cost, notes, created_by
  ) VALUES (
    p_ingredient_id,
    p_type,
    v_movement_qty,
    v_ing.cost_per_unit,
    COALESCE(
      NULLIF(trim(p_notes), ''),
      CASE
        WHEN p_type = 'WASTE' THEN 'Bahan rusak / kedaluwarsa'
        ELSE 'Stock Opname (' || v_ing.current_stock || ' -> ' || v_new_stock || ')'
      END
    ),
    v_user_id
  );

  RETURN jsonb_build_object(
    'ingredient_id', p_ingredient_id,
    'previous_stock', v_ing.current_stock,
    'new_stock', v_new_stock,
    'delta', v_new_stock - v_ing.current_stock
  );
END;
$$;

-- 3.4 RPC Produksi Batch Atomik (Validasi bahan, potong stok bahan, tambah stok produk, update actual_hpp)
CREATE OR REPLACE FUNCTION public.process_batch_production(
  p_product_id uuid,
  p_batch_qty numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_product public.products%ROWTYPE;
  v_rec RECORD;
  v_needed numeric(14, 4);
  v_total_cost numeric(14, 2) := 0;
  v_hpp_per_unit numeric(14, 2);
  v_new_actual_hpp numeric(14, 2);
  v_recipe_count integer := 0;
  v_production_id uuid;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menjalankan produksi batch.';
  END IF;

  IF p_batch_qty IS NULL OR p_batch_qty <= 0 THEN
    RAISE EXCEPTION 'Jumlah produksi harus lebih dari 0.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan.';
  END IF;

  IF v_product.production_type <> 'BATCH' THEN
    RAISE EXCEPTION 'Produk "%" bertipe DIRECT, tidak memerlukan produksi batch.', v_product.name;
  END IF;

  -- Lock semua bahan baku dalam resep secara terurut untuk mencegah deadlock
  FOR v_rec IN
    SELECT pr.ingredient_id, pr.qty_required, i.name AS ingredient_name, i.unit, i.current_stock, i.cost_per_unit
    FROM public.product_recipes pr
    JOIN public.ingredients i ON i.id = pr.ingredient_id
    WHERE pr.product_id = p_product_id
    ORDER BY pr.ingredient_id
    FOR UPDATE OF i
  LOOP
    v_recipe_count := v_recipe_count + 1;
    v_needed := v_rec.qty_required * p_batch_qty;

    IF v_rec.current_stock < v_needed THEN
      RAISE EXCEPTION 'Stok bahan "%" tidak mencukupi (tersedia: % %, dibutuhkan: % %).',
        v_rec.ingredient_name, v_rec.current_stock, v_rec.unit, v_needed, v_rec.unit;
    END IF;

    UPDATE public.ingredients
    SET current_stock = current_stock - v_needed,
        updated_at = now()
    WHERE id = v_rec.ingredient_id;

    INSERT INTO public.stock_movements (
      ingredient_id, type, qty, unit_cost, notes, created_by
    ) VALUES (
      v_rec.ingredient_id,
      'OUT_PRODUCTION',
      v_needed,
      v_rec.cost_per_unit,
      'Produksi Batch ' || p_batch_qty || 'x ' || v_product.name,
      v_user_id
    );

    v_total_cost := v_total_cost + ROUND(v_needed * v_rec.cost_per_unit, 2);
  END LOOP;

  IF v_recipe_count = 0 THEN
    RAISE EXCEPTION 'Menu "%" belum memiliki resep bahan baku. Atur resep terlebih dahulu.', v_product.name;
  END IF;

  v_hpp_per_unit := ROUND(v_total_cost / p_batch_qty, 2);

  -- Update actual_hpp dengan rata-rata tertimbang terhadap sisa stok produk jika ada
  IF v_product.current_stock > 0 AND v_product.actual_hpp > 0 THEN
    v_new_actual_hpp := ROUND(
      ((v_product.current_stock * v_product.actual_hpp) + v_total_cost) / (v_product.current_stock + p_batch_qty),
      2
    );
  ELSE
    v_new_actual_hpp := v_hpp_per_unit;
  END IF;

  UPDATE public.products
  SET current_stock = current_stock + p_batch_qty,
      actual_hpp = v_new_actual_hpp,
      updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO public.productions (
    product_id, batch_qty, total_cost, hpp_per_unit, notes, created_by
  ) VALUES (
    p_product_id, p_batch_qty, v_total_cost, v_hpp_per_unit, COALESCE(p_notes, ''), v_user_id
  )
  RETURNING id INTO v_production_id;

  RETURN jsonb_build_object(
    'production_id', v_production_id,
    'product_id', p_product_id,
    'product_name', v_product.name,
    'batch_qty', p_batch_qty,
    'total_cost', v_total_cost,
    'hpp_per_unit', v_hpp_per_unit,
    'new_actual_hpp', v_new_actual_hpp,
    'new_product_stock', v_product.current_stock + p_batch_qty
  );
END;
$$;

-- 3.5 RPC Transaksi POS Atomik (Validasi stok, potong stok BATCH/DIRECT, simpan invoice & snapshot HPP)
CREATE OR REPLACE FUNCTION public.process_pos_order(
  p_payment_method text,
  p_order_type text,
  p_discount numeric DEFAULT 0,
  p_cash_received numeric DEFAULT 0,
  p_customer_name text DEFAULT '',
  p_notes text DEFAULT '',
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_role text;
  v_invoice_number text;
  v_order_id uuid;
  v_item jsonb;
  v_product_id uuid;
  v_qty numeric(14, 4);
  v_item_notes text;
  v_product public.products%ROWTYPE;
  v_rec RECORD;
  v_needed numeric(14, 4);
  v_recipe_hpp numeric(14, 4);
  v_has_recipe boolean;
  v_hpp_at_sale numeric(14, 2);
  v_item_subtotal numeric(14, 2);
  v_subtotal numeric(14, 2) := 0;
  v_discount numeric(14, 2) := GREATEST(0, COALESCE(p_discount, 0));
  v_total_amount numeric(14, 2);
  v_total_hpp numeric(14, 2) := 0;
  v_cash_received numeric(14, 2);
  v_change_amount numeric(14, 2) := 0;
  v_created_items jsonb := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan untuk memproses transaksi.';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_user_id;
  IF v_role NOT IN ('admin', 'kasir') THEN
    RAISE EXCEPTION 'Akses ditolak: akun Anda belum memiliki peran kasir atau admin.';
  END IF;

  IF p_payment_method NOT IN ('CASH', 'QRIS', 'TRANSFER') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid.';
  END IF;

  IF p_order_type NOT IN ('DINE_IN', 'TAKEAWAY', 'PRE_ORDER') THEN
    RAISE EXCEPTION 'Tipe pesanan tidak valid.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja masih kosong.';
  END IF;

  v_invoice_number := public.generate_invoice_number();

  -- Buat header order terlebih dahulu agar order_items dapat mereferensikan order_id
  INSERT INTO public.orders (
    invoice_number, cashier_id, customer_name, payment_method, order_type,
    subtotal, discount, total_amount, cash_received, change_amount, total_hpp, notes
  ) VALUES (
    v_invoice_number, v_user_id, COALESCE(trim(p_customer_name), ''), p_payment_method, p_order_type,
    0, v_discount, 0, 0, 0, 0, COALESCE(trim(p_notes), '')
  )
  RETURNING id INTO v_order_id;

  -- Proses setiap item secara deterministik (urut berdasarkan product_id untuk menghindari deadlock)
  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(p_items) AS t(value)
    ORDER BY (value->>'product_id')
  LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := COALESCE((v_item->>'qty')::numeric, 0);
    v_item_notes := COALESCE(trim(v_item->>'notes'), '');

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah item harus lebih dari 0.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan.';
    END IF;

    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'Produk "%" sedang nonaktif.', v_product.name;
    END IF;

    IF v_product.production_type = 'BATCH' THEN
      IF v_product.current_stock < v_qty THEN
        RAISE EXCEPTION 'Stok produk "%" tidak mencukupi (tersedia: %, diminta: %).',
          v_product.name, v_product.current_stock, v_qty;
      END IF;

      UPDATE public.products
      SET current_stock = current_stock - v_qty,
          updated_at = now()
      WHERE id = v_product.id;

      v_hpp_at_sale := COALESCE(NULLIF(v_product.actual_hpp, 0), v_product.estimated_hpp, 0);
    ELSE
      -- DIRECT: potong stok bahan baku sesuai resep BOM saat penjualan
      v_recipe_hpp := 0;
      v_has_recipe := false;

      FOR v_rec IN
        SELECT pr.ingredient_id, pr.qty_required, i.name AS ingredient_name, i.unit, i.current_stock, i.cost_per_unit
        FROM public.product_recipes pr
        JOIN public.ingredients i ON i.id = pr.ingredient_id
        WHERE pr.product_id = v_product.id
        ORDER BY pr.ingredient_id
        FOR UPDATE OF i
      LOOP
        v_has_recipe := true;
        v_needed := v_rec.qty_required * v_qty;

        IF v_rec.current_stock < v_needed THEN
          RAISE EXCEPTION 'Stok bahan "%" untuk menu "%" tidak mencukupi (tersedia: % %, dibutuhkan: % %).',
            v_rec.ingredient_name, v_product.name, v_rec.current_stock, v_rec.unit, v_needed, v_rec.unit;
        END IF;

        UPDATE public.ingredients
        SET current_stock = current_stock - v_needed,
            updated_at = now()
        WHERE id = v_rec.ingredient_id;

        INSERT INTO public.stock_movements (
          ingredient_id, type, qty, unit_cost, notes, created_by
        ) VALUES (
          v_rec.ingredient_id,
          'OUT_SALES',
          v_needed,
          v_rec.cost_per_unit,
          'POS ' || v_invoice_number || ' - ' || v_qty || 'x ' || v_product.name,
          v_user_id
        );

        v_recipe_hpp := v_recipe_hpp + (v_rec.qty_required * v_rec.cost_per_unit);
      END LOOP;

      IF v_has_recipe THEN
        v_hpp_at_sale := ROUND(v_recipe_hpp, 2);
      ELSE
        v_hpp_at_sale := COALESCE(NULLIF(v_product.actual_hpp, 0), v_product.estimated_hpp, 0);
      END IF;
    END IF;

    v_item_subtotal := ROUND(v_product.selling_price * v_qty, 2);
    v_subtotal := v_subtotal + v_item_subtotal;
    v_total_hpp := v_total_hpp + ROUND(v_hpp_at_sale * v_qty, 2);

    INSERT INTO public.order_items (
      order_id, product_id, product_name, qty, unit_price, hpp_at_sale, subtotal, notes
    ) VALUES (
      v_order_id, v_product.id, v_product.name, v_qty, v_product.selling_price, v_hpp_at_sale, v_item_subtotal, v_item_notes
    );

    v_created_items := v_created_items || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'qty', v_qty,
      'unit_price', v_product.selling_price,
      'hpp_at_sale', v_hpp_at_sale,
      'subtotal', v_item_subtotal,
      'notes', v_item_notes
    );
  END LOOP;

  IF v_discount > v_subtotal THEN
    v_discount := v_subtotal;
  END IF;

  v_total_amount := GREATEST(0, v_subtotal - v_discount);

  IF p_payment_method = 'CASH' THEN
    v_cash_received := COALESCE(p_cash_received, 0);
    IF v_cash_received < v_total_amount THEN
      RAISE EXCEPTION 'Nominal uang tunai (Rp %) kurang dari total bayar (Rp %).', v_cash_received, v_total_amount;
    END IF;
    v_change_amount := v_cash_received - v_total_amount;
  ELSE
    v_cash_received := v_total_amount;
    v_change_amount := 0;
  END IF;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      discount = v_discount,
      total_amount = v_total_amount,
      cash_received = v_cash_received,
      change_amount = v_change_amount,
      total_hpp = v_total_hpp
  WHERE id = v_order_id;

  RETURN jsonb_build_object(
    'id', v_order_id,
    'invoice_number', v_invoice_number,
    'customer_name', COALESCE(trim(p_customer_name), ''),
    'payment_method', p_payment_method,
    'order_type', p_order_type,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total_amount', v_total_amount,
    'cash_received', v_cash_received,
    'change_amount', v_change_amount,
    'total_hpp', v_total_hpp,
    'notes', COALESCE(trim(p_notes), ''),
    'created_at', now(),
    'items', v_created_items
  );
END;
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES (Idempotent)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hpp_simulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 4.1 Profiles
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4.2 Ingredients (Semua user login dapat membaca untuk kalkulasi stok POS, mutasi hanya Admin)
DROP POLICY IF EXISTS "ingredients_select_authenticated" ON public.ingredients;
CREATE POLICY "ingredients_select_authenticated" ON public.ingredients
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "ingredients_insert_admin" ON public.ingredients;
CREATE POLICY "ingredients_insert_admin" ON public.ingredients
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "ingredients_update_admin" ON public.ingredients;
CREATE POLICY "ingredients_update_admin" ON public.ingredients
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "ingredients_delete_admin" ON public.ingredients;
CREATE POLICY "ingredients_delete_admin" ON public.ingredients
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 4.3 Stock Movements (Hanya Admin)
DROP POLICY IF EXISTS "stock_movements_select_admin" ON public.stock_movements;
CREATE POLICY "stock_movements_select_admin" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "stock_movements_insert_admin" ON public.stock_movements;
CREATE POLICY "stock_movements_insert_admin" ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- 4.4 Products (Admin & Kasir dapat membaca untuk POS & Cek Stok; mutasi hanya Admin)
DROP POLICY IF EXISTS "products_select_authenticated" ON public.products;
CREATE POLICY "products_select_authenticated" ON public.products
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "products_insert_admin" ON public.products;
CREATE POLICY "products_insert_admin" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "products_update_admin" ON public.products;
CREATE POLICY "products_update_admin" ON public.products
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "products_delete_admin" ON public.products;
CREATE POLICY "products_delete_admin" ON public.products
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 4.5 Product Recipes (Admin & Kasir dapat membaca ketersediaan porsi DIRECT; mutasi hanya Admin)
DROP POLICY IF EXISTS "product_recipes_select_authenticated" ON public.product_recipes;
CREATE POLICY "product_recipes_select_authenticated" ON public.product_recipes
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "product_recipes_insert_admin" ON public.product_recipes;
CREATE POLICY "product_recipes_insert_admin" ON public.product_recipes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "product_recipes_update_admin" ON public.product_recipes;
CREATE POLICY "product_recipes_update_admin" ON public.product_recipes
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "product_recipes_delete_admin" ON public.product_recipes;
CREATE POLICY "product_recipes_delete_admin" ON public.product_recipes
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 4.6 HPP Simulations (Hanya Admin)
DROP POLICY IF EXISTS "hpp_simulations_all_admin" ON public.hpp_simulations;
CREATE POLICY "hpp_simulations_all_admin" ON public.hpp_simulations
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4.7 Productions (Hanya Admin)
DROP POLICY IF EXISTS "productions_select_admin" ON public.productions;
CREATE POLICY "productions_select_admin" ON public.productions
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "productions_insert_admin" ON public.productions;
CREATE POLICY "productions_insert_admin" ON public.productions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- 4.8 Daily Invoice Counters (Diakses melalui SECURITY DEFINER RPC, admin read-only)
DROP POLICY IF EXISTS "daily_invoice_counters_admin" ON public.daily_invoice_counters;
CREATE POLICY "daily_invoice_counters_admin" ON public.daily_invoice_counters
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- 4.9 Orders & Order Items (Admin lihat semua, Kasir lihat transaksi untuk Riwayat Transaksi)
DROP POLICY IF EXISTS "orders_select_authenticated" ON public.orders;
CREATE POLICY "orders_select_authenticated" ON public.orders
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('admin', 'kasir'));

DROP POLICY IF EXISTS "orders_insert_authenticated" ON public.orders;
CREATE POLICY "orders_insert_authenticated" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('admin', 'kasir'));

DROP POLICY IF EXISTS "order_items_select_authenticated" ON public.order_items;
CREATE POLICY "order_items_select_authenticated" ON public.order_items
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('admin', 'kasir'));

DROP POLICY IF EXISTS "order_items_insert_authenticated" ON public.order_items;
CREATE POLICY "order_items_insert_authenticated" ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('admin', 'kasir'));

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
