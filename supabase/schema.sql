-- ============================================================================
-- KASILAKU F&B MANAGEMENT SYSTEM (3-Tier BOM: BASE -> VARIANT -> BUNDLE)
-- File Migrasi SQL Idempotent (Supabase / PostgreSQL)
-- Zona Waktu Bisnis: WITA (Asia/Makassar)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES (Semua relasi ID menggunakan UUID secara konsisten)
-- ============================================================================

-- 1.1 Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text,
  full_name text NOT NULL DEFAULT 'Pengguna',
  role text NOT NULL DEFAULT 'kasir' CHECK (role IN ('admin', 'kasir')),
  email text DEFAULT '',
  pin text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pin text DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_profiles_username
  ON public.profiles(username)
  WHERE username IS NOT NULL AND username <> '';

-- 1.2 Ingredients (Gudang Bahan Baku)
CREATE TABLE IF NOT EXISTS public.ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Makanan',
  unit text NOT NULL DEFAULT 'gram',
  purchase_unit text DEFAULT '',
  purchase_conversion numeric(14, 4) NOT NULL DEFAULT 1 CHECK (purchase_conversion > 0),
  conversion_factor numeric(14, 4) NOT NULL DEFAULT 1 CHECK (conversion_factor > 0),
  current_stock numeric(14, 4) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock numeric(14, 4) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  cost_per_unit numeric(14, 4) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ingredients ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Makanan';
ALTER TABLE public.ingredients ADD COLUMN IF NOT EXISTS purchase_unit text DEFAULT '';
ALTER TABLE public.ingredients ADD COLUMN IF NOT EXISTS purchase_conversion numeric(14, 4) NOT NULL DEFAULT 1;
ALTER TABLE public.ingredients ADD COLUMN IF NOT EXISTS conversion_factor numeric(14, 4) NOT NULL DEFAULT 1;

-- 1.3 Stock Movements
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id uuid REFERENCES public.ingredients(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('IN', 'OUT_PRODUCTION', 'OUT_SALES', 'ADJUSTMENT', 'WASTE')),
  qty numeric(14, 4) NOT NULL,
  unit_cost numeric(14, 4) NOT NULL DEFAULT 0,
  notes text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stock_movements ALTER COLUMN ingredient_id DROP NOT NULL;
ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES public.products(id) ON DELETE CASCADE;

-- 1.4 Purchases & Purchase Items
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_number text DEFAULT '',
  purchase_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Makassar')::date),
  supplier_name text DEFAULT '',
  payment_method text NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'TRANSFER', 'QRIS', 'TEMPO')),
  purchase_qty numeric(14, 4) DEFAULT 0,
  purchase_unit_label text DEFAULT '',
  total_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.purchases ALTER COLUMN purchase_number DROP NOT NULL;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_qty numeric(14, 4) DEFAULT 0;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_unit_label text DEFAULT '';

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  qty numeric(14, 4) NOT NULL CHECK (qty > 0),
  total_cost numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  unit_cost numeric(14, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  conversion_note text DEFAULT ''
);

ALTER TABLE public.purchase_items ADD COLUMN IF NOT EXISTS conversion_note text DEFAULT '';

-- 1.5 Products (Hanya 3 Tingkat: BASE, VARIANT, BUNDLE)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Makanan',
  item_type text NOT NULL DEFAULT 'VARIANT' CHECK (item_type IN ('BASE', 'VARIANT', 'BUNDLE')),
  unit text NOT NULL DEFAULT 'pcs',
  batch_yield numeric(14, 4) NOT NULL DEFAULT 1 CHECK (batch_yield > 0),
  parent_base_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  fulfillment_type text NOT NULL DEFAULT 'DIRECT' CHECK (fulfillment_type IN ('BATCH', 'DIRECT')),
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

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS batch_yield numeric(14, 4) NOT NULL DEFAULT 1;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS fulfillment_type text NOT NULL DEFAULT 'DIRECT';

-- Migrasi data lama jika sebelumnya memakai BASE_RECIPE / SINGLE
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_category_check;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_item_type_check;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_fulfillment_type_check;

UPDATE public.products SET item_type = 'BASE' WHERE item_type = 'BASE_RECIPE';
UPDATE public.products SET item_type = 'VARIANT' WHERE item_type = 'SINGLE';
UPDATE public.products SET fulfillment_type = production_type WHERE fulfillment_type IS DISTINCT FROM production_type;

ALTER TABLE public.products ADD CONSTRAINT products_item_type_check
  CHECK (item_type IN ('BASE', 'VARIANT', 'BUNDLE'));

ALTER TABLE public.products ADD CONSTRAINT products_fulfillment_type_check
  CHECK (fulfillment_type IN ('BATCH', 'DIRECT'));

-- 1.6 Product Recipes (Komposisi untuk BASE dan VARIANT)
CREATE TABLE IF NOT EXISTS public.product_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  ingredient_id uuid REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  sub_product_id uuid REFERENCES public.products(id) ON DELETE RESTRICT,
  qty_required numeric(14, 4) NOT NULL CHECK (qty_required > 0)
);

ALTER TABLE public.product_recipes ALTER COLUMN ingredient_id DROP NOT NULL;
ALTER TABLE public.product_recipes ADD COLUMN IF NOT EXISTS sub_product_id uuid REFERENCES public.products(id) ON DELETE RESTRICT;
ALTER TABLE public.product_recipes DROP CONSTRAINT IF EXISTS chk_recipe_source;
ALTER TABLE public.product_recipes ADD CONSTRAINT chk_recipe_source
  CHECK ((ingredient_id IS NOT NULL AND sub_product_id IS NULL) OR (ingredient_id IS NULL AND sub_product_id IS NOT NULL));

CREATE UNIQUE INDEX IF NOT EXISTS uq_recipe_prod_ing
  ON public.product_recipes(product_id, ingredient_id) WHERE ingredient_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_recipe_prod_sub
  ON public.product_recipes(product_id, sub_product_id) WHERE sub_product_id IS NOT NULL;

-- 1.7 Product Bundles (Paket berisi daftar VARIANT)
CREATE TABLE IF NOT EXISTS public.product_bundles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  child_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  qty numeric(14, 4) NOT NULL DEFAULT 1 CHECK (qty > 0),
  CONSTRAINT uq_product_bundle_child UNIQUE (bundle_product_id, child_product_id)
);

-- 1.8 HPP Simulations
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

-- 1.9 Productions
CREATE TABLE IF NOT EXISTS public.productions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  category text DEFAULT '',
  production_type text DEFAULT 'VARIANT',
  batch_qty numeric(14, 4) NOT NULL CHECK (batch_qty > 0),
  total_cost numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  hpp_per_unit numeric(14, 2) NOT NULL DEFAULT 0 CHECK (hpp_per_unit >= 0),
  waste_qty numeric(14, 4) NOT NULL DEFAULT 0 CHECK (waste_qty >= 0),
  waste_notes text DEFAULT '',
  notes text DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.productions ADD COLUMN IF NOT EXISTS category text DEFAULT '';
ALTER TABLE public.productions ADD COLUMN IF NOT EXISTS production_type text DEFAULT 'VARIANT';
ALTER TABLE public.productions ADD COLUMN IF NOT EXISTS waste_qty numeric(14, 4) NOT NULL DEFAULT 0;
ALTER TABLE public.productions ADD COLUMN IF NOT EXISTS waste_notes text DEFAULT '';

-- 1.10 Daily Invoice Counters, Orders & Order Items
CREATE TABLE IF NOT EXISTS public.daily_invoice_counters (
  invoice_date date PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0
);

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

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  category text DEFAULT '',
  qty numeric(14, 4) NOT NULL CHECK (qty > 0),
  unit_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  cost_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  hpp_at_sale numeric(14, 2) NOT NULL DEFAULT 0 CHECK (hpp_at_sale >= 0),
  subtotal numeric(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  notes text DEFAULT ''
);

ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS category text DEFAULT '';
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS cost_price numeric(14, 2) NOT NULL DEFAULT 0;

UPDATE public.order_items oi
SET
  category = COALESCE(NULLIF(oi.category, ''), p.category, 'Lainnya'),
  cost_price = CASE WHEN oi.cost_price = 0 THEN oi.hpp_at_sale ELSE oi.cost_price END
FROM public.products p
WHERE oi.product_id = p.id
  AND (COALESCE(oi.category, '') = '' OR oi.cost_price = 0);

-- 1.11 Operational Expenses
CREATE TABLE IF NOT EXISTS public.operational_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Makassar')::date),
  category text NOT NULL DEFAULT 'Lain-lain',
  description text NOT NULL,
  amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  payment_method text NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'TRANSFER', 'QRIS')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stock_movements_ingredient ON public.stock_movements(ingredient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON public.purchases(purchase_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON public.purchase_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_product_recipes_product ON public.product_recipes(product_id);
CREATE INDEX IF NOT EXISTS idx_product_bundles_bundle ON public.product_bundles(bundle_product_id);
CREATE INDEX IF NOT EXISTS idx_productions_product ON public.productions(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_operational_expenses_date ON public.operational_expenses(expense_date DESC, created_at DESC);

-- ============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_count integer;
  v_role text;
  v_full_name text;
  v_username text;
BEGIN
  SELECT count(*) INTO v_user_count FROM public.profiles;
  v_username := COALESCE(
    NULLIF(lower(trim(NEW.raw_user_meta_data->>'username')), ''),
    NULLIF(lower(split_part(COALESCE(NEW.email, ''), '@', 1)), '')
  );

  v_role := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'role', ''),
    CASE WHEN v_username = 'ikka' OR v_user_count = 0 THEN 'admin' ELSE 'kasir' END
  );
  IF v_role NOT IN ('admin', 'kasir') THEN
    v_role := 'kasir';
  END IF;

  v_full_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(initcap(v_username), ''),
    'Pengguna'
  );

  INSERT INTO public.profiles (id, username, full_name, role, email, pin)
  VALUES (
    NEW.id,
    v_username,
    v_full_name,
    v_role,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'pin', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    username = COALESCE(NULLIF(EXCLUDED.username, ''), public.profiles.username),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
    role = COALESCE(NULLIF(EXCLUDED.role, ''), public.profiles.role),
    email = COALESCE(NULLIF(EXCLUDED.email, ''), public.profiles.email);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Recalculate 3-Tier Estimated HPP (BASE -> VARIANT -> BUNDLE)
CREATE OR REPLACE FUNCTION public.recalculate_all_estimated_hpp()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_pass integer;
BEGIN
  -- 1. Hitung BASE: (total biaya bahan mentah) / batch_yield
  UPDATE public.products p
  SET estimated_hpp = COALESCE((
    SELECT ROUND(SUM(pr.qty_required * i.cost_per_unit) / GREATEST(p.batch_yield, 1), 2)
    FROM public.product_recipes pr
    JOIN public.ingredients i ON i.id = pr.ingredient_id
    WHERE pr.product_id = p.id
  ), 0),
  updated_at = now()
  WHERE p.item_type = 'BASE';

  -- 2. Hitung VARIANT dari BASE (sub_product_id) + bahan tambahan opsional (ingredient_id)
  UPDATE public.products p
  SET estimated_hpp = COALESCE((
    SELECT ROUND(SUM(
      CASE
        WHEN pr.ingredient_id IS NOT NULL THEN pr.qty_required * i.cost_per_unit
        WHEN pr.sub_product_id IS NOT NULL THEN pr.qty_required * COALESCE(NULLIF(sub.actual_hpp, 0), sub.estimated_hpp, 0)
        ELSE 0
      END
    ), 2)
    FROM public.product_recipes pr
    LEFT JOIN public.ingredients i ON i.id = pr.ingredient_id
    LEFT JOIN public.products sub ON sub.id = pr.sub_product_id
    WHERE pr.product_id = p.id
  ), 0),
  updated_at = now()
  WHERE p.item_type = 'VARIANT';

  -- 3. Hitung BUNDLE (multi-pass untuk mendukung nested bundle + bahan kemasan)
  FOR v_pass IN 1..3 LOOP
    UPDATE public.products p
    SET estimated_hpp = COALESCE((
      SELECT ROUND(SUM(pb.qty * COALESCE(NULLIF(ch.actual_hpp, 0), ch.estimated_hpp, 0)), 2)
      FROM public.product_bundles pb
      JOIN public.products ch ON ch.id = pb.child_product_id
      WHERE pb.bundle_product_id = p.id
    ), 0) + COALESCE((
      SELECT ROUND(SUM(pr.qty_required * i.cost_per_unit), 2)
      FROM public.product_recipes pr
      JOIN public.ingredients i ON i.id = pr.ingredient_id
      WHERE pr.product_id = p.id
    ), 0),
    updated_at = now()
    WHERE p.item_type = 'BUNDLE';
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_hpp_generic()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public.recalculate_all_estimated_hpp();
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_product_recipes_sync_hpp ON public.product_recipes;
CREATE TRIGGER trg_product_recipes_sync_hpp
  AFTER INSERT OR UPDATE OR DELETE ON public.product_recipes
  FOR EACH STATEMENT EXECUTE FUNCTION public.trg_sync_hpp_generic();

DROP TRIGGER IF EXISTS trg_product_bundles_sync_hpp ON public.product_bundles;
CREATE TRIGGER trg_product_bundles_sync_hpp
  AFTER INSERT OR UPDATE OR DELETE ON public.product_bundles
  FOR EACH STATEMENT EXECUTE FUNCTION public.trg_sync_hpp_generic();

DROP TRIGGER IF EXISTS trg_ingredients_sync_hpp ON public.ingredients;
CREATE TRIGGER trg_ingredients_sync_hpp
  AFTER UPDATE OF cost_per_unit ON public.ingredients
  FOR EACH STATEMENT EXECUTE FUNCTION public.trg_sync_hpp_generic();

-- ============================================================================
-- 3. ATOMIC RPC FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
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

  RETURN 'INV-' || to_char(v_wita_date, 'YYYYMMDD') || '-' || lpad(v_seq::text, 3, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.create_purchase(
  p_purchase_number text DEFAULT '',
  p_purchase_date date DEFAULT NULL,
  p_supplier_name text DEFAULT '',
  p_payment_method text DEFAULT 'CASH',
  p_notes text DEFAULT '',
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_purchase_id uuid;
  v_item jsonb;
  v_ing_id uuid;
  v_qty numeric(14, 4);
  v_total_cost numeric(14, 2);
  v_unit_cost numeric(14, 4);
  v_ing public.ingredients%ROWTYPE;
  v_new_stock numeric(14, 4);
  v_new_cost numeric(14, 4);
  v_grand_total numeric(14, 2) := 0;
  v_total_qty numeric(14, 4) := 0;
  v_unit_labels text := '';
  v_clean_no text;
  v_conversion_note text;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak.';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Daftar item pembelian kosong.';
  END IF;

  v_clean_no := COALESCE(NULLIF(trim(p_purchase_number), ''), '');

  INSERT INTO public.purchases (purchase_number, purchase_date, supplier_name, payment_method, total_amount, notes, created_by)
  VALUES (v_clean_no, COALESCE(p_purchase_date, (now() AT TIME ZONE 'Asia/Makassar')::date), COALESCE(trim(p_supplier_name), ''), COALESCE(NULLIF(p_payment_method, ''), 'CASH'), 0, COALESCE(trim(p_notes), ''), v_user_id)
  RETURNING id INTO v_purchase_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) AS t(value) ORDER BY (value->>'ingredient_id')
  LOOP
    v_ing_id := (v_item->>'ingredient_id')::uuid;
    v_qty := ROUND(COALESCE((v_item->>'qty')::numeric, 0), 0);
    v_total_cost := COALESCE((v_item->>'total_cost')::numeric, 0);
    v_conversion_note := COALESCE(trim(v_item->>'conversion_note'), '');
    IF v_qty <= 0 THEN RAISE EXCEPTION 'Jumlah beli harus lebih dari 0.'; END IF;

    SELECT * INTO v_ing FROM public.ingredients WHERE id = v_ing_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Bahan baku tidak ditemukan.'; END IF;

    v_unit_cost := ROUND(v_total_cost / v_qty, 4);
    v_new_stock := ROUND(v_ing.current_stock + v_qty, 0);
    IF v_ing.current_stock > 0 THEN
      v_new_cost := ROUND(((v_ing.current_stock * v_ing.cost_per_unit) + v_total_cost) / v_new_stock, 4);
    ELSE
      v_new_cost := v_unit_cost;
    END IF;

    UPDATE public.ingredients SET current_stock = v_new_stock, cost_per_unit = v_new_cost, updated_at = now() WHERE id = v_ing_id;
    INSERT INTO public.purchase_items (purchase_id, ingredient_id, qty, total_cost, unit_cost, conversion_note)
    VALUES (v_purchase_id, v_ing_id, v_qty, v_total_cost, v_unit_cost, v_conversion_note);
    INSERT INTO public.stock_movements (ingredient_id, type, qty, unit_cost, notes, created_by)
    VALUES (
      v_ing_id,
      'IN',
      v_qty,
      v_unit_cost,
      'Pembelian Bahan'
        || CASE WHEN v_conversion_note <> '' THEN ' [' || v_conversion_note || ']' ELSE '' END
        || CASE WHEN NULLIF(trim(p_supplier_name), '') IS NOT NULL THEN ' (' || trim(p_supplier_name) || ')' ELSE '' END,
      v_user_id
    );

    v_grand_total := v_grand_total + v_total_cost;
    v_total_qty := v_total_qty + v_qty;
    IF v_conversion_note <> '' THEN
      v_unit_labels := CASE WHEN v_unit_labels = '' THEN v_conversion_note ELSE v_unit_labels || ', ' || v_conversion_note END;
    END IF;
  END LOOP;

  UPDATE public.purchases
  SET total_amount = v_grand_total, purchase_qty = v_total_qty, purchase_unit_label = v_unit_labels
  WHERE id = v_purchase_id;
  PERFORM public.recalculate_all_estimated_hpp();

  RETURN jsonb_build_object('id', v_purchase_id, 'purchase_number', v_clean_no, 'total_amount', v_grand_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_ingredient_stock(
  p_ingredient_id uuid,
  p_type text,
  p_qty numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ing public.ingredients%ROWTYPE;
  v_new_stock numeric(14, 4);
  v_movement_qty numeric(14, 4);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Akses ditolak.'; END IF;
  IF p_type NOT IN ('ADJUSTMENT', 'WASTE') THEN RAISE EXCEPTION 'Tipe tidak valid.'; END IF;

  SELECT * INTO v_ing FROM public.ingredients WHERE id = p_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bahan baku tidak ditemukan.'; END IF;

  IF p_type = 'WASTE' THEN
    IF p_qty IS NULL OR p_qty <= 0 THEN RAISE EXCEPTION 'Jumlah waste harus > 0.'; END IF;
    IF v_ing.current_stock < ROUND(p_qty, 0) THEN RAISE EXCEPTION 'Stok "%" tidak mencukupi.', v_ing.name; END IF;
    v_new_stock := ROUND(v_ing.current_stock - ROUND(p_qty, 0), 0);
    v_movement_qty := ROUND(p_qty, 0);
  ELSE
    IF p_qty IS NULL OR p_qty < 0 THEN RAISE EXCEPTION 'Stok fisik tidak boleh negatif.'; END IF;
    v_new_stock := ROUND(p_qty, 0);
    v_movement_qty := ROUND(v_new_stock - v_ing.current_stock, 0);
  END IF;

  UPDATE public.ingredients SET current_stock = v_new_stock, updated_at = now() WHERE id = p_ingredient_id;
  INSERT INTO public.stock_movements (ingredient_id, type, qty, unit_cost, notes, created_by)
  VALUES (p_ingredient_id, p_type, v_movement_qty, v_ing.cost_per_unit, COALESCE(NULLIF(trim(p_notes), ''), 'Penyesuaian stok'), v_user_id);

  RETURN jsonb_build_object('ingredient_id', p_ingredient_id, 'new_stock', v_new_stock);
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id uuid,
  p_qty numeric,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_prod public.products%ROWTYPE;
  v_new_stock numeric(14, 4);
  v_movement_qty numeric(14, 4);
  v_hpp numeric(14, 4);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Akses ditolak.'; END IF;
  IF p_qty IS NULL OR p_qty < 0 THEN RAISE EXCEPTION 'Stok fisik tidak boleh negatif.'; END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Produk tidak ditemukan.'; END IF;

  v_new_stock := ROUND(p_qty, 0);
  v_movement_qty := ROUND(v_new_stock - v_prod.current_stock, 0);
  v_hpp := COALESCE(NULLIF(v_prod.actual_hpp, 0), v_prod.estimated_hpp, 0);

  UPDATE public.products SET current_stock = v_new_stock, updated_at = now() WHERE id = p_product_id;
  INSERT INTO public.stock_movements (product_id, type, qty, unit_cost, notes, created_by)
  VALUES (
    p_product_id,
    'ADJUSTMENT',
    v_movement_qty,
    v_hpp,
    COALESCE(NULLIF(trim(p_notes), ''), 'Opname stok produk: ' || v_prod.name),
    v_user_id
  );

  RETURN jsonb_build_object('product_id', p_product_id, 'new_stock', v_new_stock);
END;
$$;

-- Produksi Batch Tunggal (memperhitungkan batch_yield untuk BASE serta waste_qty / REPACK)
CREATE OR REPLACE FUNCTION public.process_batch_production(
  p_product_id uuid,
  p_batch_qty numeric,
  p_notes text DEFAULT '',
  p_production_type text DEFAULT NULL,
  p_waste_qty numeric DEFAULT 0,
  p_waste_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_product public.products%ROWTYPE;
  v_rec RECORD;
  v_multiplier numeric(14, 6);
  v_needed numeric(14, 4);
  v_total_cost numeric(14, 2) := 0;
  v_hpp_per_unit numeric(14, 4);
  v_new_actual_hpp numeric(14, 4);
  v_recipe_count integer := 0;
  v_production_id uuid;
  v_sub_hpp numeric(14, 4);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Akses ditolak.'; END IF;
  IF p_batch_qty IS NULL OR p_batch_qty <= 0 THEN RAISE EXCEPTION 'Jumlah produksi harus > 0.'; END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Produk tidak ditemukan.'; END IF;

  -- Jika BASE, resep didefinisikan per batch_yield; jika VARIANT, resep per 1 unit
  IF v_product.item_type = 'BASE' THEN
    v_multiplier := p_batch_qty / GREATEST(v_product.batch_yield, 1);
  ELSE
    v_multiplier := p_batch_qty;
  END IF;

  FOR v_rec IN
    SELECT pr.ingredient_id, pr.sub_product_id, pr.qty_required,
           i.name AS ing_name, i.unit AS ing_unit, i.current_stock AS ing_stock, i.cost_per_unit AS ing_cost,
           sp.name AS sub_name, sp.unit AS sub_unit, sp.current_stock AS sub_stock, sp.actual_hpp AS sub_actual, sp.estimated_hpp AS sub_est
    FROM public.product_recipes pr
    LEFT JOIN public.ingredients i ON i.id = pr.ingredient_id
    LEFT JOIN public.products sp ON sp.id = pr.sub_product_id
    WHERE pr.product_id = p_product_id
  LOOP
    v_recipe_count := v_recipe_count + 1;
    v_needed := ROUND(v_rec.qty_required * v_multiplier, 0);

    IF v_rec.ingredient_id IS NOT NULL THEN
      IF v_rec.ing_stock < v_needed THEN
        RAISE EXCEPTION 'Stok bahan "%" tidak mencukupi (tersedia: % %, butuh: % %).',
          v_rec.ing_name, v_rec.ing_stock, v_rec.ing_unit, v_needed, v_rec.ing_unit;
      END IF;
      UPDATE public.ingredients SET current_stock = ROUND(GREATEST(0, current_stock - v_needed), 0), updated_at = now() WHERE id = v_rec.ingredient_id;
      INSERT INTO public.stock_movements (ingredient_id, type, qty, unit_cost, notes, created_by)
      VALUES (v_rec.ingredient_id, 'OUT_PRODUCTION', v_needed, v_rec.ing_cost, 'Produksi ' || p_batch_qty || ' ' || v_product.unit || ' ' || v_product.name, v_user_id);
      v_total_cost := v_total_cost + ROUND(v_needed * v_rec.ing_cost, 2);
    ELSIF v_rec.sub_product_id IS NOT NULL THEN
      IF v_rec.sub_stock < v_needed THEN
        RAISE EXCEPTION 'Stok adonan "%" tidak mencukupi (tersedia: % %, butuh: % %).',
          v_rec.sub_name, v_rec.sub_stock, v_rec.sub_unit, v_needed, v_rec.sub_unit;
      END IF;
      UPDATE public.products SET current_stock = ROUND(GREATEST(0, current_stock - v_needed), 0), updated_at = now() WHERE id = v_rec.sub_product_id;
      v_sub_hpp := COALESCE(NULLIF(v_rec.sub_actual, 0), v_rec.sub_est, 0);
      v_total_cost := v_total_cost + ROUND(v_needed * v_sub_hpp, 2);
    END IF;
  END LOOP;

  IF v_recipe_count = 0 THEN
    RAISE EXCEPTION 'Produk "%" belum memiliki komposisi resep.', v_product.name;
  END IF;

  v_hpp_per_unit := ROUND(v_total_cost / p_batch_qty, 4);

  IF v_product.current_stock > 0 AND v_product.actual_hpp > 0 THEN
    v_new_actual_hpp := ROUND(((v_product.current_stock * v_product.actual_hpp) + v_total_cost) / (v_product.current_stock + p_batch_qty), 4);
  ELSE
    v_new_actual_hpp := v_hpp_per_unit;
  END IF;

  UPDATE public.products
  SET current_stock = ROUND(current_stock + p_batch_qty, 0), actual_hpp = v_new_actual_hpp, updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO public.productions (
    product_id, category, production_type, batch_qty, total_cost, hpp_per_unit, waste_qty, waste_notes, notes, created_by
  ) VALUES (
    p_product_id,
    COALESCE(v_product.category, ''),
    COALESCE(NULLIF(trim(p_production_type), ''), v_product.item_type, 'VARIANT'),
    p_batch_qty,
    v_total_cost,
    v_hpp_per_unit,
    GREATEST(0, COALESCE(p_waste_qty, 0)),
    COALESCE(trim(p_waste_notes), ''),
    COALESCE(p_notes, ''),
    v_user_id
  ) RETURNING id INTO v_production_id;

  PERFORM public.recalculate_all_estimated_hpp();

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

CREATE OR REPLACE FUNCTION public.process_multi_variant_production(
  p_variants jsonb,
  p_notes text DEFAULT '',
  p_production_type text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_results jsonb := '[]'::jsonb;
  v_res jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Akses ditolak.'; END IF;
  IF p_variants IS NULL OR jsonb_typeof(p_variants) <> 'array' OR jsonb_array_length(p_variants) = 0 THEN
    RAISE EXCEPTION 'Tidak ada varian yang dipilih.';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_variants) AS t(value)
  LOOP
    IF COALESCE((v_item->>'qty')::numeric, 0) > 0 THEN
      v_res := public.process_batch_production(
        (v_item->>'product_id')::uuid,
        (v_item->>'qty')::numeric,
        p_notes,
        COALESCE(NULLIF(v_item->>'production_type', ''), p_production_type),
        COALESCE((v_item->>'waste_qty')::numeric, 0),
        COALESCE(v_item->>'waste_notes', '')
      );
      v_results := v_results || v_res;
    END IF;
  END LOOP;

  IF jsonb_array_length(v_results) = 0 THEN RAISE EXCEPTION 'Masukkan jumlah minimal 1 varian.'; END IF;
  RETURN v_results;
END;
$$;

CREATE OR REPLACE FUNCTION public._deduct_direct_product_stock(
  p_product_id uuid,
  p_qty numeric,
  p_invoice_number text,
  p_user_id uuid,
  p_depth integer DEFAULT 0
)
RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_rec RECORD;
  v_bundle_row RECORD;
  v_child_hpp numeric(14, 4);
  v_bundle_hpp numeric(14, 4) := 0;
  v_needed numeric(14, 4);
  v_recipe_hpp numeric(14, 4) := 0;
  v_has_recipe boolean := false;
  v_sub_hpp numeric(14, 4);
BEGIN
  IF p_depth > 5 THEN
    RAISE EXCEPTION 'Terdeteksi referensi paket melingkar (circular bundle).';
  END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Produk tidak ditemukan.'; END IF;

  IF v_product.item_type = 'BUNDLE' THEN
    FOR v_bundle_row IN SELECT child_product_id, qty FROM public.product_bundles WHERE bundle_product_id = v_product.id
    LOOP
      v_child_hpp := public._deduct_direct_product_stock(v_bundle_row.child_product_id, v_bundle_row.qty * p_qty, p_invoice_number, p_user_id, p_depth + 1);
      v_bundle_hpp := v_bundle_hpp + (v_bundle_row.qty * v_child_hpp);
    END LOOP;

    FOR v_rec IN
      SELECT pr.ingredient_id, pr.qty_required, i.name AS ing_name, i.unit AS ing_unit, i.current_stock AS ing_stock, i.cost_per_unit AS ing_cost
      FROM public.product_recipes pr
      JOIN public.ingredients i ON i.id = pr.ingredient_id
      WHERE pr.product_id = v_product.id AND pr.ingredient_id IS NOT NULL
    LOOP
      v_needed := v_rec.qty_required * p_qty;
      IF v_rec.ing_stock < v_needed THEN
        RAISE EXCEPTION 'Stok kemasan "%" untuk "%" tidak mencukupi (tersedia: % %, butuh: % %).',
          v_rec.ing_name, v_product.name, v_rec.ing_stock, v_rec.ing_unit, v_needed, v_rec.ing_unit;
      END IF;
      UPDATE public.ingredients SET current_stock = current_stock - v_needed, updated_at = now() WHERE id = v_rec.ingredient_id;
      INSERT INTO public.stock_movements (ingredient_id, type, qty, unit_cost, notes, created_by)
      VALUES (v_rec.ingredient_id, 'OUT_SALES', v_needed, v_rec.ing_cost, 'POS ' || p_invoice_number || ' - ' || p_qty || 'x ' || v_product.name, p_user_id);
      v_bundle_hpp := v_bundle_hpp + (v_rec.qty_required * v_rec.ing_cost);
    END LOOP;

    RETURN ROUND(v_bundle_hpp, 2);
  END IF;

  IF v_product.production_type = 'BATCH' OR v_product.item_type = 'BASE' THEN
    IF v_product.current_stock < p_qty THEN
      RAISE EXCEPTION 'Stok "%" tidak mencukupi (tersedia: %, butuh: %).',
        v_product.name, v_product.current_stock, p_qty;
    END IF;
    UPDATE public.products SET current_stock = current_stock - p_qty, updated_at = now() WHERE id = v_product.id;
    RETURN COALESCE(NULLIF(v_product.actual_hpp, 0), v_product.estimated_hpp, 0);
  END IF;

  FOR v_rec IN
    SELECT pr.ingredient_id, pr.sub_product_id, pr.qty_required,
           i.name AS ing_name, i.unit AS ing_unit, i.current_stock AS ing_stock, i.cost_per_unit AS ing_cost,
           sp.id AS sub_id, sp.name AS sub_name, sp.unit AS sub_unit, sp.current_stock AS sub_stock,
           sp.actual_hpp AS sub_actual, sp.estimated_hpp AS sub_est
    FROM public.product_recipes pr
    LEFT JOIN public.ingredients i ON i.id = pr.ingredient_id
    LEFT JOIN public.products sp ON sp.id = pr.sub_product_id
    WHERE pr.product_id = p_product_id
  LOOP
    v_has_recipe := true;
    v_needed := v_rec.qty_required * p_qty;

    IF v_rec.ingredient_id IS NOT NULL THEN
      IF v_rec.ing_stock < v_needed THEN
        RAISE EXCEPTION 'Stok bahan "%" untuk "%" tidak mencukupi (tersedia: % %, butuh: % %).',
          v_rec.ing_name, v_product.name, v_rec.ing_stock, v_rec.ing_unit, v_needed, v_rec.ing_unit;
      END IF;
      UPDATE public.ingredients SET current_stock = current_stock - v_needed, updated_at = now() WHERE id = v_rec.ingredient_id;
      INSERT INTO public.stock_movements (ingredient_id, type, qty, unit_cost, notes, created_by)
      VALUES (v_rec.ingredient_id, 'OUT_SALES', v_needed, v_rec.ing_cost, 'POS ' || p_invoice_number || ' - ' || p_qty || 'x ' || v_product.name, p_user_id);
      v_recipe_hpp := v_recipe_hpp + (v_rec.qty_required * v_rec.ing_cost);

    ELSIF v_rec.sub_product_id IS NOT NULL THEN
      IF v_rec.sub_stock < v_needed THEN
        RAISE EXCEPTION 'Stok adonan "%" untuk "%" tidak mencukupi (tersedia: % %, butuh: % %).',
          v_rec.sub_name, v_product.name, v_rec.sub_stock, v_rec.sub_unit, v_needed, v_rec.sub_unit;
      END IF;
      UPDATE public.products SET current_stock = current_stock - v_needed, updated_at = now() WHERE id = v_rec.sub_id;
      v_sub_hpp := COALESCE(NULLIF(v_rec.sub_actual, 0), v_rec.sub_est, 0);
      v_recipe_hpp := v_recipe_hpp + (v_rec.qty_required * v_sub_hpp);
    END IF;
  END LOOP;

  IF v_has_recipe THEN
    RETURN ROUND(v_recipe_hpp, 2);
  ELSE
    RETURN COALESCE(NULLIF(v_product.actual_hpp, 0), v_product.estimated_hpp, 0);
  END IF;
END;
$$;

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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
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
  v_bundle_row RECORD;
  v_child_hpp numeric(14, 2);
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
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Autentikasi diperlukan.'; END IF;
  SELECT role INTO v_role FROM public.profiles WHERE id = v_user_id;
  IF v_role NOT IN ('admin', 'kasir') THEN RAISE EXCEPTION 'Akses ditolak.'; END IF;
  IF p_payment_method NOT IN ('CASH', 'QRIS', 'TRANSFER') THEN RAISE EXCEPTION 'Metode pembayaran tidak valid.'; END IF;
  IF p_order_type NOT IN ('DINE_IN', 'TAKEAWAY', 'PRE_ORDER') THEN RAISE EXCEPTION 'Tipe pesanan tidak valid.'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja masih kosong.';
  END IF;

  v_invoice_number := public.generate_invoice_number();

  INSERT INTO public.orders (
    invoice_number, cashier_id, customer_name, payment_method, order_type,
    subtotal, discount, total_amount, cash_received, change_amount, total_hpp, notes
  ) VALUES (
    v_invoice_number, v_user_id, COALESCE(trim(p_customer_name), ''), p_payment_method, p_order_type,
    0, v_discount, 0, 0, 0, 0, COALESCE(trim(p_notes), '')
  ) RETURNING id INTO v_order_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) AS t(value) ORDER BY (value->>'product_id')
  LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := COALESCE((v_item->>'qty')::numeric, 0);
    v_item_notes := COALESCE(trim(v_item->>'notes'), '');
    IF v_qty <= 0 THEN RAISE EXCEPTION 'Jumlah item harus lebih dari 0.'; END IF;

    SELECT * INTO v_product FROM public.products WHERE id = v_product_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Produk tidak ditemukan.'; END IF;
    IF NOT v_product.is_active THEN RAISE EXCEPTION 'Produk "%" sedang nonaktif.', v_product.name; END IF;

    v_hpp_at_sale := public._deduct_direct_product_stock(v_product.id, v_qty, v_invoice_number, v_user_id, 0);

    v_item_subtotal := ROUND(v_product.selling_price * v_qty, 2);
    v_subtotal := v_subtotal + v_item_subtotal;
    v_total_hpp := v_total_hpp + ROUND(v_hpp_at_sale * v_qty, 2);

    INSERT INTO public.order_items (
      order_id, product_id, product_name, category, qty, unit_price, cost_price, hpp_at_sale, subtotal, notes
    ) VALUES (
      v_order_id, v_product.id, v_product.name, COALESCE(NULLIF(v_product.category, ''), 'Lainnya'), v_qty, v_product.selling_price, v_hpp_at_sale, v_hpp_at_sale, v_item_subtotal, v_item_notes
    );

    v_created_items := v_created_items || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'category', COALESCE(NULLIF(v_product.category, ''), 'Lainnya'),
      'qty', v_qty,
      'unit_price', v_product.selling_price,
      'cost_price', v_hpp_at_sale,
      'hpp_at_sale', v_hpp_at_sale,
      'subtotal', v_item_subtotal,
      'notes', v_item_notes
    );
  END LOOP;

  IF v_discount > v_subtotal THEN v_discount := v_subtotal; END IF;
  v_total_amount := GREATEST(0, v_subtotal - v_discount);

  IF p_payment_method = 'CASH' THEN
    v_cash_received := COALESCE(p_cash_received, 0);
    IF v_cash_received < v_total_amount THEN RAISE EXCEPTION 'Nominal uang tunai kurang dari total bayar.'; END IF;
    v_change_amount := v_cash_received - v_total_amount;
  ELSE
    v_cash_received := v_total_amount;
    v_change_amount := 0;
  END IF;

  UPDATE public.orders
  SET subtotal = v_subtotal, discount = v_discount, total_amount = v_total_amount,
      cash_received = v_cash_received, change_amount = v_change_amount, total_hpp = v_total_hpp
  WHERE id = v_order_id;

  RETURN jsonb_build_object(
    'id', v_order_id, 'invoice_number', v_invoice_number,
    'customer_name', COALESCE(trim(p_customer_name), ''),
    'payment_method', p_payment_method, 'order_type', p_order_type,
    'subtotal', v_subtotal, 'discount', v_discount, 'total_amount', v_total_amount,
    'cash_received', v_cash_received, 'change_amount', v_change_amount,
    'total_hpp', v_total_hpp, 'notes', COALESCE(trim(p_notes), ''),
    'created_at', now(), 'items', v_created_items
  );
END;
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES (Idempotent)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_bundles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hpp_simulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operational_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_all_authenticated" ON public.profiles;
CREATE POLICY "profiles_all_authenticated" ON public.profiles FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "ingredients_select_authenticated" ON public.ingredients;
DROP POLICY IF EXISTS "ingredients_insert_admin" ON public.ingredients;
DROP POLICY IF EXISTS "ingredients_update_admin" ON public.ingredients;
DROP POLICY IF EXISTS "ingredients_delete_admin" ON public.ingredients;
DROP POLICY IF EXISTS "ingredients_all_authenticated" ON public.ingredients;
CREATE POLICY "ingredients_all_authenticated" ON public.ingredients FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "stock_movements_select_admin" ON public.stock_movements;
DROP POLICY IF EXISTS "stock_movements_insert_admin" ON public.stock_movements;
DROP POLICY IF EXISTS "stock_movements_all_authenticated" ON public.stock_movements;
CREATE POLICY "stock_movements_all_authenticated" ON public.stock_movements FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "purchases_all_admin" ON public.purchases;
DROP POLICY IF EXISTS "purchases_all_authenticated" ON public.purchases;
CREATE POLICY "purchases_all_authenticated" ON public.purchases FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "purchase_items_all_admin" ON public.purchase_items;
DROP POLICY IF EXISTS "purchase_items_all_authenticated" ON public.purchase_items;
CREATE POLICY "purchase_items_all_authenticated" ON public.purchase_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "products_select_authenticated" ON public.products;
DROP POLICY IF EXISTS "products_insert_admin" ON public.products;
DROP POLICY IF EXISTS "products_update_admin" ON public.products;
DROP POLICY IF EXISTS "products_delete_admin" ON public.products;
DROP POLICY IF EXISTS "products_all_authenticated" ON public.products;
CREATE POLICY "products_all_authenticated" ON public.products FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "product_recipes_select_authenticated" ON public.product_recipes;
DROP POLICY IF EXISTS "product_recipes_insert_admin" ON public.product_recipes;
DROP POLICY IF EXISTS "product_recipes_update_admin" ON public.product_recipes;
DROP POLICY IF EXISTS "product_recipes_delete_admin" ON public.product_recipes;
DROP POLICY IF EXISTS "product_recipes_all_authenticated" ON public.product_recipes;
CREATE POLICY "product_recipes_all_authenticated" ON public.product_recipes FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "product_bundles_select_authenticated" ON public.product_bundles;
DROP POLICY IF EXISTS "product_bundles_insert_admin" ON public.product_bundles;
DROP POLICY IF EXISTS "product_bundles_update_admin" ON public.product_bundles;
DROP POLICY IF EXISTS "product_bundles_delete_admin" ON public.product_bundles;
DROP POLICY IF EXISTS "product_bundles_all_authenticated" ON public.product_bundles;
CREATE POLICY "product_bundles_all_authenticated" ON public.product_bundles FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "hpp_simulations_all_admin" ON public.hpp_simulations;
DROP POLICY IF EXISTS "hpp_simulations_all_authenticated" ON public.hpp_simulations;
CREATE POLICY "hpp_simulations_all_authenticated" ON public.hpp_simulations FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "productions_select_admin" ON public.productions;
DROP POLICY IF EXISTS "productions_insert_admin" ON public.productions;
DROP POLICY IF EXISTS "productions_all_authenticated" ON public.productions;
CREATE POLICY "productions_all_authenticated" ON public.productions FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "daily_invoice_counters_admin" ON public.daily_invoice_counters;
DROP POLICY IF EXISTS "daily_invoice_counters_all_authenticated" ON public.daily_invoice_counters;
CREATE POLICY "daily_invoice_counters_all_authenticated" ON public.daily_invoice_counters FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "orders_select_authenticated" ON public.orders;
DROP POLICY IF EXISTS "orders_insert_authenticated" ON public.orders;
DROP POLICY IF EXISTS "orders_all_authenticated" ON public.orders;
CREATE POLICY "orders_all_authenticated" ON public.orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "order_items_select_authenticated" ON public.order_items;
DROP POLICY IF EXISTS "order_items_insert_authenticated" ON public.order_items;
DROP POLICY IF EXISTS "order_items_all_authenticated" ON public.order_items;
CREATE POLICY "order_items_all_authenticated" ON public.order_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "operational_expenses_all_admin" ON public.operational_expenses;
DROP POLICY IF EXISTS "operational_expenses_all_authenticated" ON public.operational_expenses;
CREATE POLICY "operational_expenses_all_authenticated" ON public.operational_expenses FOR ALL TO authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
