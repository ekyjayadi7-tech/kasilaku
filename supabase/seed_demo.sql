-- ============================================================================
-- DATA CONTOH F&B (OPSIONAL) - IDEMPOTENT
-- Jalankan setelah 001_kasilaku_fnb_schema.sql jika ingin langsung mencoba data demo
-- ============================================================================

DO $$
DECLARE
  v_kopi uuid;
  v_susu uuid;
  v_aren uuid;
  v_cup uuid;
  v_ayam uuid;
  v_nasi uuid;
  v_tepung uuid;
  v_coklat uuid;
  v_prod_kopi uuid;
  v_prod_ricebowl uuid;
  v_prod_brownies uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.ingredients LIMIT 1) THEN
    RAISE NOTICE 'Data ingredients sudah ada, seed dilewati.';
    RETURN;
  END IF;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Biji Kopi Espresso', 'gram', 2000, 300, 220) RETURNING id INTO v_kopi;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Susu UHT Full Cream', 'ml', 10000, 2000, 19) RETURNING id INTO v_susu;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Gula Aren Cair', 'ml', 3000, 500, 35) RETURNING id INTO v_aren;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Cup Plastik + Tutup + Sedotan', 'pcs', 250, 50, 950) RETURNING id INTO v_cup;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Fillet Dada Ayam', 'gram', 5000, 1000, 55) RETURNING id INTO v_ayam;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Beras Putih Pulen', 'gram', 10000, 2000, 15) RETURNING id INTO v_nasi;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Tepung Terigu Protein Sedang', 'gram', 5000, 1000, 14) RETURNING id INTO v_tepung;

  INSERT INTO public.ingredients (name, unit, current_stock, min_stock, cost_per_unit)
  VALUES ('Dark Chocolate Compound', 'gram', 3000, 500, 95) RETURNING id INTO v_coklat;

  -- Menu DIRECT: Es Kopi Susu Aren
  INSERT INTO public.products (name, category, production_type, selling_price, is_active)
  VALUES ('Es Kopi Susu Aren', 'Minuman', 'DIRECT', 20000, true)
  RETURNING id INTO v_prod_kopi;

  INSERT INTO public.product_recipes (product_id, ingredient_id, qty_required) VALUES
    (v_prod_kopi, v_kopi, 18),
    (v_prod_kopi, v_susu, 150),
    (v_prod_kopi, v_aren, 25),
    (v_prod_kopi, v_cup, 1);

  -- Menu DIRECT: Rice Bowl Chicken Crispy
  INSERT INTO public.products (name, category, production_type, selling_price, is_active)
  VALUES ('Rice Bowl Chicken Crispy', 'Makanan', 'DIRECT', 28000, true)
  RETURNING id INTO v_prod_ricebowl;

  INSERT INTO public.product_recipes (product_id, ingredient_id, qty_required) VALUES
    (v_prod_ricebowl, v_ayam, 120),
    (v_prod_ricebowl, v_nasi, 150),
    (v_prod_ricebowl, v_tepung, 35);

  -- Menu BATCH: Fudgy Brownies Slice (perlu diproduksi dulu di menu Produksi Batch)
  INSERT INTO public.products (name, category, production_type, selling_price, current_stock, actual_hpp, is_active)
  VALUES ('Fudgy Brownies Slice', 'Makanan', 'BATCH', 18000, 12, 6500, true)
  RETURNING id INTO v_prod_brownies;

  INSERT INTO public.product_recipes (product_id, ingredient_id, qty_required) VALUES
    (v_prod_brownies, v_tepung, 50),
    (v_prod_brownies, v_coklat, 60);

END $$;
