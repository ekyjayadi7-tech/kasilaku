import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getWitaDateOffset, getWitaDateString } from '../utils/format';

const LOCAL_DB_KEY = 'kasilaku_fnb_db_v4';
export const LOCAL_SESSION_KEY = 'kasilaku_local_session_v1';

export const isCloudMode = isSupabaseConfigured;

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createDemoSeedData() {
  const nowIso = new Date().toISOString();
  const todayStr = getWitaDateString();
  const day1Ago = getWitaDateOffset(1);
  const day2Ago = getWitaDateOffset(2);
  const day4Ago = getWitaDateOffset(4);

  const adminId = '11111111-1111-4111-8111-111111111111';
  const kasirId = '22222222-2222-4222-8222-222222222222';

  // Bahan Mentah
  const ingTepung = 'a1000001-0000-4000-8000-000000000001';
  const ingMentega = 'a1000001-0000-4000-8000-000000000002';
  const ingGula = 'a1000001-0000-4000-8000-000000000003';
  const ingChocoChips = 'a1000001-0000-4000-8000-000000000004';
  const ingMatcha = 'a1000001-0000-4000-8000-000000000005';
  const ingKopi = 'a1000001-0000-4000-8000-000000000006';
  const ingSusu = 'a1000001-0000-4000-8000-000000000007';
  const ingAren = 'a1000001-0000-4000-8000-000000000008';
  const ingCup = 'a1000001-0000-4000-8000-000000000009';

  // 1. Adonan Utama (BASE)
  const baseCookies = 'b1000001-0000-4000-8000-000000000001';
  const baseKopiSusu = 'b1000001-0000-4000-8000-000000000002';

  // 2. Menu Varian (VARIANT)
  const varOriginal = 'b2000002-0000-4000-8000-000000000001';
  const varChocoChips = 'b2000002-0000-4000-8000-000000000002';
  const varMatcha = 'b2000002-0000-4000-8000-000000000003';
  const varKopiAren = 'b2000002-0000-4000-8000-000000000004';

  // 3. Menu Paket (BUNDLE)
  const bundleNgopi = 'b3000003-0000-4000-8000-000000000001';

  const ingredients = [
    { id: ingTepung, name: 'Tepung Terigu', unit: 'gram', current_stock: 5000, min_stock: 1000, cost_per_unit: 15, updated_at: nowIso },
    { id: ingMentega, name: 'Mentega', unit: 'gram', current_stock: 3000, min_stock: 500, cost_per_unit: 85, updated_at: nowIso },
    { id: ingGula, name: 'Gula', unit: 'gram', current_stock: 4000, min_stock: 800, cost_per_unit: 18, updated_at: nowIso },
    { id: ingChocoChips, name: 'Choco Chips', unit: 'gram', current_stock: 1500, min_stock: 300, cost_per_unit: 110, updated_at: nowIso },
    { id: ingMatcha, name: 'Bubuk Matcha', unit: 'gram', current_stock: 320, min_stock: 400, cost_per_unit: 350, updated_at: nowIso },
    { id: ingKopi, name: 'Biji Kopi', unit: 'gram', current_stock: 2000, min_stock: 400, cost_per_unit: 220, updated_at: nowIso },
    { id: ingSusu, name: 'Susu UHT', unit: 'ml', current_stock: 10000, min_stock: 2000, cost_per_unit: 19, updated_at: nowIso },
    { id: ingAren, name: 'Gula Aren', unit: 'ml', current_stock: 3000, min_stock: 500, cost_per_unit: 35, updated_at: nowIso },
    { id: ingCup, name: 'Cup', unit: 'pcs', current_stock: 200, min_stock: 50, cost_per_unit: 900, updated_at: nowIso },
  ];

  // Resep 3 Tingkat:
  // BASE menyimpan takaran per batch_yield (1000g / 1000ml)
  // VARIANT menyimpan sub_product_id (BASE) + bahan tambahan opsional (ingredients)
  const product_recipes = [
    // Adonan Cookies Dasar (hasil jadi: 1000 gr) -> 500*15 + 300*85 + 200*18 = 36.600 -> Rp 36,6/gr
    { id: generateUuid(), product_id: baseCookies, ingredient_id: ingTepung, sub_product_id: null, qty_required: 500 },
    { id: generateUuid(), product_id: baseCookies, ingredient_id: ingMentega, sub_product_id: null, qty_required: 300 },
    { id: generateUuid(), product_id: baseCookies, ingredient_id: ingGula, sub_product_id: null, qty_required: 200 },

    // Kopi Susu Base (hasil jadi: 1000 ml) -> 150*220 + 850*19 = 49.150 -> Rp 49,15/ml
    { id: generateUuid(), product_id: baseKopiSusu, ingredient_id: ingKopi, sub_product_id: null, qty_required: 150 },
    { id: generateUuid(), product_id: baseKopiSusu, ingredient_id: ingSusu, sub_product_id: null, qty_required: 850 },

    // Original Butter Cookies (30g Adonan Cookies Dasar, polos tanpa bahan tambahan) -> HPP 1.098
    { id: generateUuid(), product_id: varOriginal, ingredient_id: null, sub_product_id: baseCookies, qty_required: 30 },

    // Choco Chips Cookies (30g Adonan Cookies Dasar + 12g Choco Chips) -> HPP 1098 + 1320 = 2.418
    { id: generateUuid(), product_id: varChocoChips, ingredient_id: null, sub_product_id: baseCookies, qty_required: 30 },
    { id: generateUuid(), product_id: varChocoChips, ingredient_id: ingChocoChips, sub_product_id: null, qty_required: 12 },

    // Matcha Cookies (30g Adonan Cookies Dasar + 4g Bubuk Matcha) -> HPP 1098 + 1400 = 2.498
    { id: generateUuid(), product_id: varMatcha, ingredient_id: null, sub_product_id: baseCookies, qty_required: 30 },
    { id: generateUuid(), product_id: varMatcha, ingredient_id: ingMatcha, sub_product_id: null, qty_required: 4 },

    // Es Kopi Gula Aren (150ml Kopi Susu Base + 25ml Gula Aren + 1pcs Cup) -> HPP 7372.5 + 875 + 900 = 9.147,5
    { id: generateUuid(), product_id: varKopiAren, ingredient_id: null, sub_product_id: baseKopiSusu, qty_required: 150 },
    { id: generateUuid(), product_id: varKopiAren, ingredient_id: ingAren, sub_product_id: null, qty_required: 25 },
    { id: generateUuid(), product_id: varKopiAren, ingredient_id: ingCup, sub_product_id: null, qty_required: 1 },
  ];

  // Paket Ngopi Santai: 1 Es Kopi Gula Aren + 2 Choco Chips Cookies
  const product_bundles = [
    { id: generateUuid(), bundle_product_id: bundleNgopi, child_product_id: varKopiAren, qty: 1 },
    { id: generateUuid(), bundle_product_id: bundleNgopi, child_product_id: varChocoChips, qty: 2 },
  ];

  const products = [
    {
      id: baseCookies,
      name: 'Adonan Cookies Dasar',
      category: 'Bahan Dasar',
      item_type: 'BASE',
      unit: 'gram',
      batch_yield: 1000,
      parent_base_id: null,
      fulfillment_type: 'BATCH',
      production_type: 'BATCH',
      selling_price: 0,
      estimated_hpp: 36.6,
      actual_hpp: 36.6,
      current_stock: 1500,
      is_active: false,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: baseKopiSusu,
      name: 'Kopi Susu Base',
      category: 'Bahan Dasar',
      item_type: 'BASE',
      unit: 'ml',
      batch_yield: 1000,
      parent_base_id: null,
      fulfillment_type: 'BATCH',
      production_type: 'BATCH',
      selling_price: 0,
      estimated_hpp: 49.15,
      actual_hpp: 49.15,
      current_stock: 1200,
      is_active: false,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: varOriginal,
      name: 'Original Butter Cookies',
      category: 'Makanan',
      item_type: 'VARIANT',
      unit: 'pcs',
      batch_yield: 1,
      parent_base_id: baseCookies,
      fulfillment_type: 'BATCH',
      production_type: 'BATCH',
      selling_price: 12000,
      estimated_hpp: 1098,
      actual_hpp: 1098,
      current_stock: 15,
      is_active: true,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: varChocoChips,
      name: 'Choco Chips Cookies',
      category: 'Makanan',
      item_type: 'VARIANT',
      unit: 'pcs',
      batch_yield: 1,
      parent_base_id: baseCookies,
      fulfillment_type: 'BATCH',
      production_type: 'BATCH',
      selling_price: 15000,
      estimated_hpp: 2418,
      actual_hpp: 2418,
      current_stock: 14,
      is_active: true,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: varMatcha,
      name: 'Matcha Cookies',
      category: 'Makanan',
      item_type: 'VARIANT',
      unit: 'pcs',
      batch_yield: 1,
      parent_base_id: baseCookies,
      fulfillment_type: 'BATCH',
      production_type: 'BATCH',
      selling_price: 16000,
      estimated_hpp: 2498,
      actual_hpp: 2498,
      current_stock: 10,
      is_active: true,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: varKopiAren,
      name: 'Es Kopi Gula Aren',
      category: 'Minuman',
      item_type: 'VARIANT',
      unit: 'cup',
      batch_yield: 1,
      parent_base_id: baseKopiSusu,
      fulfillment_type: 'DIRECT',
      production_type: 'DIRECT',
      selling_price: 20000,
      estimated_hpp: 9147.5,
      actual_hpp: 0,
      current_stock: 0,
      is_active: true,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: bundleNgopi,
      name: 'Paket Ngopi Santai',
      category: 'Paket',
      item_type: 'BUNDLE',
      unit: 'paket',
      batch_yield: 1,
      parent_base_id: null,
      fulfillment_type: 'DIRECT',
      production_type: 'DIRECT',
      selling_price: 45000,
      estimated_hpp: 13983.5,
      actual_hpp: 0,
      current_stock: 0,
      is_active: true,
      image_url: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const profiles = [
    {
      id: adminId,
      username: 'ikka',
      full_name: 'Ikka',
      role: 'admin',
      email: 'ikka@kasilaku.com',
      pin: 'admin123',
      created_at: nowIso,
    },
    {
      id: kasirId,
      username: 'kasir',
      full_name: 'Kasir Shift Pagi',
      role: 'kasir',
      email: 'kasir@kasilaku.com',
      pin: '0000',
      created_at: nowIso,
    },
  ];

  const pur1Id = generateUuid();
  const purNo = `BLJ-${day4Ago.replaceAll('-', '')}-001`;
  const purchases = [
    {
      id: pur1Id,
      purchase_number: purNo,
      purchase_date: day4Ago,
      supplier_name: 'Toko Bahan Kue & Kopi Nusantara',
      payment_method: 'TRANSFER',
      total_amount: 630000,
      notes: 'Belanja stok mingguan kopi & susu',
      created_by: adminId,
      created_at: `${day4Ago}T08:30:00+08:00`,
    },
  ];

  const purchase_items = [
    { id: generateUuid(), purchase_id: pur1Id, ingredient_id: ingKopi, qty: 2000, total_cost: 440000, unit_cost: 220 },
    { id: generateUuid(), purchase_id: pur1Id, ingredient_id: ingSusu, qty: 10000, total_cost: 190000, unit_cost: 19 },
  ];

  const productions = [
    {
      id: generateUuid(),
      product_id: baseCookies,
      batch_qty: 1000,
      total_cost: 36600,
      hpp_per_unit: 36.6,
      notes: 'Produksi 1000 gr Adonan Cookies Dasar',
      created_by: adminId,
      created_at: `${day2Ago}T08:30:00+08:00`,
    },
    {
      id: generateUuid(),
      product_id: varChocoChips,
      batch_qty: 14,
      total_cost: 33852,
      hpp_per_unit: 2418,
      notes: 'Produksi multi-varian cookies pagi',
      created_by: adminId,
      created_at: `${day1Ago}T09:00:00+08:00`,
    },
    {
      id: generateUuid(),
      product_id: varMatcha,
      batch_qty: 10,
      total_cost: 24980,
      hpp_per_unit: 2498,
      notes: 'Produksi multi-varian cookies pagi',
      created_by: adminId,
      created_at: `${day1Ago}T09:00:00+08:00`,
    },
  ];

  const stock_movements = [
    {
      id: generateUuid(),
      ingredient_id: ingKopi,
      type: 'IN',
      qty: 2000,
      unit_cost: 220,
      notes: `Pembelian Nota #${purNo} (Toko Bahan Kue & Kopi Nusantara)`,
      created_by: adminId,
      created_at: `${day4Ago}T08:30:00+08:00`,
    },
    {
      id: generateUuid(),
      ingredient_id: ingSusu,
      type: 'IN',
      qty: 10000,
      unit_cost: 19,
      notes: `Pembelian Nota #${purNo} (Toko Bahan Kue & Kopi Nusantara)`,
      created_by: adminId,
      created_at: `${day4Ago}T08:30:00+08:00`,
    },
    {
      id: generateUuid(),
      ingredient_id: ingTepung,
      type: 'OUT_PRODUCTION',
      qty: 500,
      unit_cost: 15,
      notes: 'Produksi 1000 gram Adonan Cookies Dasar',
      created_by: adminId,
      created_at: `${day2Ago}T08:30:00+08:00`,
    },
  ];

  const hpp_simulations = [
    {
      id: generateUuid(),
      menu_name: 'Kopi Susu Caramel (Simulasi)',
      base_id: baseKopiSusu,
      base_qty: 150,
      target_selling_price: 24000,
      overhead_cost: 1200,
      ingredients_json: [
        { ingredient_id: ingCup, name: 'Cup', unit: 'pcs', qty: 1, unit_cost: 900 },
      ],
      total_hpp: 9472.5,
      created_at: nowIso,
    },
  ];

  const ord1Id = generateUuid();
  const ord2Id = generateUuid();
  const ord3Id = generateUuid();

  const orders = [
    {
      id: ord1Id,
      invoice_number: `INV-${todayStr.replaceAll('-', '')}-001`,
      cashier_id: kasirId,
      customer_name: 'Meja 01 - Nadia',
      payment_method: 'QRIS',
      order_type: 'DINE_IN',
      subtotal: 65000,
      discount: 0,
      total_amount: 65000,
      cash_received: 65000,
      change_amount: 0,
      total_hpp: 23131,
      notes: '',
      created_at: `${todayStr}T10:15:00+08:00`,
    },
    {
      id: ord2Id,
      invoice_number: `INV-${day1Ago.replaceAll('-', '')}-001`,
      cashier_id: kasirId,
      customer_name: 'Takeaway - Rizky',
      payment_method: 'CASH',
      order_type: 'TAKEAWAY',
      subtotal: 47000,
      discount: 2000,
      total_amount: 45000,
      cash_received: 50000,
      change_amount: 5000,
      total_hpp: 12743.5,
      notes: 'Less ice',
      created_at: `${day1Ago}T15:30:00+08:00`,
    },
    {
      id: ord3Id,
      invoice_number: `INV-${day2Ago.replaceAll('-', '')}-001`,
      cashier_id: adminId,
      customer_name: 'Pre-Order Kantor',
      payment_method: 'TRANSFER',
      order_type: 'PRE_ORDER',
      subtotal: 90000,
      discount: 0,
      total_amount: 90000,
      cash_received: 90000,
      change_amount: 0,
      total_hpp: 27967,
      notes: '',
      created_at: `${day2Ago}T13:10:00+08:00`,
    },
  ];

  const order_items = [
    {
      id: generateUuid(),
      order_id: ord1Id,
      product_id: varKopiAren,
      product_name: 'Es Kopi Gula Aren',
      qty: 1,
      unit_price: 20000,
      hpp_at_sale: 9147.5,
      subtotal: 20000,
      notes: 'Less sugar',
    },
    {
      id: generateUuid(),
      order_id: ord1Id,
      product_id: bundleNgopi,
      product_name: 'Paket Ngopi Santai',
      qty: 1,
      unit_price: 45000,
      hpp_at_sale: 13983.5,
      subtotal: 45000,
      notes: '',
    },
    {
      id: generateUuid(),
      order_id: ord2Id,
      product_id: varKopiAren,
      product_name: 'Es Kopi Gula Aren',
      qty: 1,
      unit_price: 20000,
      hpp_at_sale: 9147.5,
      subtotal: 20000,
      notes: 'Less ice',
    },
    {
      id: generateUuid(),
      order_id: ord2Id,
      product_id: varOriginal,
      product_name: 'Original Butter Cookies',
      qty: 1,
      unit_price: 12000,
      hpp_at_sale: 1098,
      subtotal: 12000,
      notes: '',
    },
    {
      id: generateUuid(),
      order_id: ord2Id,
      product_id: varChocoChips,
      product_name: 'Choco Chips Cookies',
      qty: 1,
      unit_price: 15000,
      hpp_at_sale: 2418,
      subtotal: 15000,
      notes: '',
    },
    {
      id: generateUuid(),
      order_id: ord3Id,
      product_id: bundleNgopi,
      product_name: 'Paket Ngopi Santai',
      qty: 2,
      unit_price: 45000,
      hpp_at_sale: 13983.5,
      subtotal: 90000,
      notes: '',
    },
  ];

  const operational_expenses = [
    {
      id: generateUuid(),
      expense_date: todayStr,
      category: 'Gas LPG',
      description: 'Beli Gas LPG 3kg untuk oven & dapur',
      amount: 22000,
      payment_method: 'CASH',
      created_by: adminId,
      created_at: `${todayStr}T08:00:00+08:00`,
    },
    {
      id: generateUuid(),
      expense_date: day1Ago,
      category: 'Token/Tagihan Listrik',
      description: 'Isi Token Listrik Outlet',
      amount: 50000,
      payment_method: 'QRIS',
      created_by: adminId,
      created_at: `${day1Ago}T10:15:00+08:00`,
    },
  ];

  return {
    version: 4,
    profiles,
    ingredients,
    stock_movements,
    purchases,
    purchase_items,
    products,
    product_recipes,
    product_bundles,
    hpp_simulations,
    productions,
    orders,
    order_items,
    operational_expenses,
    daily_invoice_counters: {
      [todayStr]: 1,
      [day1Ago]: 1,
      [day2Ago]: 1,
    },
  };
}

function readLocalDb() {
  const raw = localStorage.getItem(LOCAL_DB_KEY);
  if (!raw) {
    const seed = createDemoSeedData();
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.ingredients)) {
      throw new Error('Invalid local DB');
    }
    return {
      ...parsed,
      purchases: parsed.purchases || [],
      purchase_items: parsed.purchase_items || [],
      product_bundles: parsed.product_bundles || [],
      operational_expenses: parsed.operational_expenses || [],
    };
  } catch {
    const seed = createDemoSeedData();
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeLocalDb(data) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(data));
}

function recalcAllLocalHpp(data) {
  const ingMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const prodMap = new Map(data.products.map((p) => [p.id, p]));
  const nowIso = new Date().toISOString();

  // Pass 1: Hitung BASE: total biaya bahan mentah / batch_yield
  for (const prod of data.products) {
    if (prod.item_type === 'BASE') {
      const recs = data.product_recipes.filter((r) => r.product_id === prod.id);
      const batchTotal = recs.reduce((sum, r) => {
        const ing = ingMap.get(r.ingredient_id);
        return sum + Number(r.qty_required || 0) * Number(ing?.cost_per_unit || 0);
      }, 0);
      const yieldVal = Math.max(1, Number(prod.batch_yield) || 1);
      prod.estimated_hpp = Math.round((batchTotal / yieldVal) * 100) / 100;
      prod.updated_at = nowIso;
    }
  }

  // Pass 2: Hitung VARIANT dari BASE (sub_product_id) + bahan tambahan opsional (ingredient_id)
  for (const prod of data.products) {
    if (prod.item_type === 'VARIANT') {
      const recs = data.product_recipes.filter((r) => r.product_id === prod.id);
      const est = recs.reduce((sum, r) => {
        if (r.ingredient_id) {
          const ing = ingMap.get(r.ingredient_id);
          return sum + Number(r.qty_required || 0) * Number(ing?.cost_per_unit || 0);
        }
        if (r.sub_product_id) {
          const sub = prodMap.get(r.sub_product_id);
          const subHpp =
            Number(sub?.actual_hpp) > 0
              ? Number(sub.actual_hpp)
              : Number(sub?.estimated_hpp) || 0;
          return sum + Number(r.qty_required || 0) * subHpp;
        }
        return sum;
      }, 0);
      prod.estimated_hpp = Math.round(est * 100) / 100;
      prod.updated_at = nowIso;
    }
  }

  // Pass 3: Hitung BUNDLE (multi-pass untuk nested bundle + bahan kemasan)
  for (let pass = 0; pass < 3; pass++) {
    for (const prod of data.products) {
      if (prod.item_type === 'BUNDLE') {
        const children = (data.product_bundles || []).filter(
          (b) => b.bundle_product_id === prod.id
        );
        const childHppSum = children.reduce((sum, b) => {
          const ch = prodMap.get(b.child_product_id);
          const chHpp =
            Number(ch?.actual_hpp) > 0
              ? Number(ch.actual_hpp)
              : Number(ch?.estimated_hpp) || 0;
          return sum + Number(b.qty || 1) * chHpp;
        }, 0);
        const packRecs = (data.product_recipes || []).filter(
          (r) => r.product_id === prod.id && r.ingredient_id
        );
        const packHppSum = packRecs.reduce((sum, r) => {
          const ing = ingMap.get(r.ingredient_id);
          return sum + Number(r.qty_required || 0) * Number(ing?.cost_per_unit || 0);
        }, 0);
        prod.estimated_hpp = Math.round((childHppSum + packHppSum) * 100) / 100;
        prod.updated_at = nowIso;
      }
    }
  }
}

export const db = {
  isCloudMode,

  ensureLocalSeeded() {
    if (isCloudMode) return null;
    return readLocalDb();
  },

  resetLocalDemoData() {
    const seed = createDemoSeedData();
    writeLocalDb(seed);
    return seed;
  },

  exportBackupJson() {
    const data = readLocalDb();
    return {
      exported_at: new Date().toISOString(),
      app: 'Kasilaku F&B',
      data,
    };
  },

  importBackupJson(payload) {
    const candidate = payload?.data ? payload.data : payload;
    const requiredKeys = [
      'profiles',
      'ingredients',
      'stock_movements',
      'products',
      'product_recipes',
      'hpp_simulations',
      'productions',
      'orders',
      'order_items',
    ];
    for (const k of requiredKeys) {
      if (!Array.isArray(candidate?.[k])) {
        throw new Error(`Format file backup tidak valid (kolom "${k}" tidak ditemukan).`);
      }
    }
    writeLocalDb({
      version: 4,
      ...candidate,
      purchases: candidate.purchases || [],
      purchase_items: candidate.purchase_items || [],
      product_bundles: candidate.product_bundles || [],
      operational_expenses: candidate.operational_expenses || [],
      daily_invoice_counters: candidate.daily_invoice_counters || {},
    });
  },

  // ---------- PROFILES ----------
  ensureLocalIkka() {
    const local = readLocalDb();
    const hasIkka = local.profiles.some(
      (p) =>
        p.username?.toLowerCase() === 'ikka' ||
        p.email?.toLowerCase() === 'ikka@kasilaku.com'
    );
    if (!hasIkka) {
      const ikkaAccount = {
        id: '11111111-1111-4111-8111-111111111111',
        username: 'ikka',
        full_name: 'Ikka',
        role: 'admin',
        email: 'ikka@kasilaku.com',
        pin: 'admin123',
        created_at: new Date().toISOString(),
      };
      local.profiles = [
        ikkaAccount,
        ...local.profiles.filter((p) => p.id !== ikkaAccount.id),
      ];
      writeLocalDb(local);
    }
    return local.profiles;
  },

  async getProfiles() {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return [...local.profiles];
  },

  async createLocalUser({ username, fullName, password, role = 'kasir' }) {
    const cleanUsername = String(username || '').trim().toLowerCase();
    const email = `${cleanUsername}@kasilaku.com`;
    const local = readLocalDb();
    const exists = local.profiles.some(
      (p) =>
        p.username?.toLowerCase() === cleanUsername ||
        p.email?.toLowerCase() === email
    );
    if (exists) {
      throw new Error('Username tersebut sudah terdaftar.');
    }
    const newProfile = {
      id: generateUuid(),
      username: cleanUsername,
      full_name: String(fullName || cleanUsername).trim(),
      role: role === 'admin' ? 'admin' : 'kasir',
      email,
      pin: password,
      created_at: new Date().toISOString(),
    };
    local.profiles.push(newProfile);
    writeLocalDb(local);
    return newProfile;
  },

  async updateProfileRole(id, role) {
    if (isCloudMode) {
      const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    local.profiles = local.profiles.map((p) => (p.id === id ? { ...p, role } : p));
    writeLocalDb(local);
  },

  // ---------- INGREDIENTS ----------
  async getIngredients() {
    if (isCloudMode) {
      const { data, error } = await supabase.from('ingredients').select('*').order('name');
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return [...local.ingredients].sort((a, b) => a.name.localeCompare(b.name));
  },

  async createIngredient(payload) {
    const cleanPayload = {
      ...payload,
      current_stock: Math.round(Math.max(0, Number(payload.current_stock) || 0)),
      min_stock: Math.round(Math.max(0, Number(payload.min_stock) || 0)),
    };
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('ingredients')
        .insert(cleanPayload)
        .select()
        .single();
      if (error) throw error;
      if (cleanPayload.current_stock > 0 && data) {
        await supabase.from('stock_movements').insert({
          ingredient_id: data.id,
          type: 'IN',
          qty: cleanPayload.current_stock,
          unit_cost: Number(cleanPayload.cost_per_unit) || 0,
          notes: 'Stok awal bahan baku',
        });
      }
      return data;
    }

    const local = readLocalDb();
    const nowIso = new Date().toISOString();
    const newIng = {
      id: generateUuid(),
      name: cleanPayload.name,
      category: cleanPayload.category || 'Makanan',
      unit: cleanPayload.unit || 'gram',
      purchase_unit: cleanPayload.purchase_unit || '',
      purchase_conversion: Number(cleanPayload.purchase_conversion) || 1,
      conversion_factor: Number(cleanPayload.conversion_factor || cleanPayload.purchase_conversion) || 1,
      current_stock: cleanPayload.current_stock,
      min_stock: cleanPayload.min_stock,
      cost_per_unit: Number(cleanPayload.cost_per_unit) || 0,
      updated_at: nowIso,
    };
    local.ingredients.push(newIng);
    if (newIng.current_stock > 0) {
      local.stock_movements.unshift({
        id: generateUuid(),
        ingredient_id: newIng.id,
        type: 'IN',
        qty: newIng.current_stock,
        unit_cost: newIng.cost_per_unit,
        notes: 'Stok awal bahan baku',
        created_at: nowIso,
      });
    }
    writeLocalDb(local);
    return newIng;
  },

  async updateIngredient(id, payload) {
    if (isCloudMode) {
      const { error } = await supabase.from('ingredients').update(payload).eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    local.ingredients = local.ingredients.map((i) =>
      i.id === id ? { ...i, ...payload, updated_at: new Date().toISOString() } : i
    );
    recalcAllLocalHpp(local);
    writeLocalDb(local);
  },

  async deleteIngredient(id) {
    if (isCloudMode) {
      const { error } = await supabase.from('ingredients').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    const usedInRecipe = local.product_recipes.some((r) => r.ingredient_id === id);
    if (usedInRecipe) {
      throw new Error(
        'Bahan baku sedang digunakan dalam resep adonan/varian. Hapus dari resep terlebih dahulu.'
      );
    }
    local.ingredients = local.ingredients.filter((i) => i.id !== id);
    local.stock_movements = local.stock_movements.filter((m) => m.ingredient_id !== id);
    writeLocalDb(local);
  },

  async adjustIngredientStock({ ingredient_id, type, qty, notes }) {
    const roundedQty = Math.round(Number(qty) || 0);
    if (isCloudMode) {
      const { data, error } = await supabase.rpc('adjust_ingredient_stock', {
        p_ingredient_id: ingredient_id,
        p_type: type,
        p_qty: roundedQty,
        p_notes: notes,
      });
      if (error) throw error;
      return data;
    }

    const local = readLocalDb();
    const ing = local.ingredients.find((i) => i.id === ingredient_id);
    if (!ing) throw new Error('Bahan baku tidak ditemukan.');

    const oldStock = Number(ing.current_stock) || 0;
    let newStock = oldStock;
    let movQty = 0;

    if (type === 'WASTE') {
      if (roundedQty <= 0) throw new Error('Jumlah waste harus lebih dari 0.');
      if (oldStock < roundedQty) throw new Error(`Stok "${ing.name}" tidak mencukupi.`);
      newStock = Math.round(oldStock - roundedQty);
      movQty = roundedQty;
    } else {
      if (roundedQty < 0) throw new Error('Stok fisik opname tidak boleh negatif.');
      newStock = roundedQty;
      movQty = Math.round(roundedQty - oldStock);
    }

    ing.current_stock = newStock;
    ing.updated_at = new Date().toISOString();

    local.stock_movements.unshift({
      id: generateUuid(),
      ingredient_id,
      type,
      qty: movQty,
      unit_cost: ing.cost_per_unit,
      notes:
        notes ||
        (type === 'WASTE'
          ? 'Bahan rusak / waste'
          : `Stock Opname (${Math.round(oldStock)} -> ${newStock})`),
      created_at: new Date().toISOString(),
    });

    writeLocalDb(local);
    return { ingredient_id, new_stock: newStock };
  },

  async adjustProductStock({ product_id, qty, notes = '' }) {
    const roundedQty = Math.round(Number(qty) || 0);
    if (isCloudMode) {
      const { data, error } = await supabase.rpc('adjust_product_stock', {
        p_product_id: product_id,
        p_qty: roundedQty,
        p_notes: notes,
      });
      if (error) throw error;
      return data;
    }

    const local = readLocalDb();
    const prod = local.products.find((p) => p.id === product_id);
    if (!prod) throw new Error('Produk tidak ditemukan.');
    if (roundedQty < 0) throw new Error('Stok fisik tidak boleh negatif.');

    const oldStock = Number(prod.current_stock) || 0;
    const movQty = Math.round(roundedQty - oldStock);
    const hpp =
      Number(prod.actual_hpp) > 0
        ? Number(prod.actual_hpp)
        : Number(prod.estimated_hpp) || 0;

    prod.current_stock = roundedQty;
    prod.updated_at = new Date().toISOString();

    local.stock_movements.unshift({
      id: generateUuid(),
      product_id,
      type: 'ADJUSTMENT',
      qty: movQty,
      unit_cost: hpp,
      notes: notes || `Opname produk (${Math.round(oldStock)} -> ${roundedQty})`,
      created_at: new Date().toISOString(),
    });

    writeLocalDb(local);
    return { product_id, new_stock: roundedQty };
  },

  async getStockMovements(limit = 200) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('stock_movements')
        .select('*, ingredients(name, unit), products(name, unit)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    const ingMap = new Map(local.ingredients.map((i) => [i.id, i]));
    const prodMap = new Map(local.products.map((p) => [p.id, p]));
    return [...local.stock_movements]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
      .map((m) => ({
        ...m,
        ingredients: ingMap.has(m.ingredient_id)
          ? {
              name: ingMap.get(m.ingredient_id).name,
              unit: ingMap.get(m.ingredient_id).unit,
            }
          : null,
        products: prodMap.has(m.product_id)
          ? {
              name: prodMap.get(m.product_id).name,
              unit: prodMap.get(m.product_id).unit,
            }
          : null,
      }));
  },

  // ---------- PURCHASES ----------
  async getPurchases(limit = 100) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('purchases')
        .select('*, purchase_items(*, ingredients(name, unit))')
        .order('purchase_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    }

    const local = readLocalDb();
    const ingMap = new Map(local.ingredients.map((i) => [i.id, i]));
    return [...(local.purchases || [])]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
      .map((p) => ({
        ...p,
        purchase_items: (local.purchase_items || [])
          .filter((it) => it.purchase_id === p.id)
          .map((it) => ({
            ...it,
            ingredients: ingMap.has(it.ingredient_id)
              ? {
                  name: ingMap.get(it.ingredient_id).name,
                  unit: ingMap.get(it.ingredient_id).unit,
                }
              : null,
          })),
      }));
  },

  async createPurchase({
    purchase_number = '',
    purchase_date,
    supplier_name = '',
    payment_method = 'CASH',
    notes = '',
    items = [],
    user_id = null,
  }) {
    if (!items || items.length === 0) {
      throw new Error('Tambahkan minimal 1 bahan baku dalam pembelian.');
    }

    if (isCloudMode) {
      const { data, error } = await supabase.rpc('create_purchase', {
        p_purchase_number: purchase_number || null,
        p_purchase_date: purchase_date,
        p_supplier_name: supplier_name,
        p_payment_method: payment_method,
        p_notes: notes,
        p_items: items,
      });
      if (error) throw error;
      return data;
    }

    const local = readLocalDb();
    const nowIso = new Date().toISOString();
    const witaDate = purchase_date || getWitaDateString();
    const cleanNo = purchase_number?.trim() || '';

    const ingMap = new Map(local.ingredients.map((i) => [i.id, i]));
    for (const item of items) {
      const ing = ingMap.get(item.ingredient_id);
      if (!ing) throw new Error('Bahan baku tidak ditemukan.');
      if (Number(item.qty) <= 0) throw new Error(`Jumlah beli "${ing.name}" harus > 0.`);
      if (Number(item.total_cost) < 0)
        throw new Error(`Total harga beli "${ing.name}" tidak valid.`);
    }

    const purchaseId = generateUuid();
    let grandTotal = 0;
    const createdPurchaseItems = [];

    for (const item of items) {
      const ing = ingMap.get(item.ingredient_id);
      const qty = Math.round(Number(item.qty) || 0);
      const totalCost = Number(item.total_cost);
      const unitCost = Math.round((totalCost / qty) * 10000) / 10000;

      const oldStock = Number(ing.current_stock) || 0;
      const oldCost = Number(ing.cost_per_unit) || 0;
      const newStock = Math.round(oldStock + qty);
      const newAvgCost =
        oldStock > 0
          ? Math.round(((oldStock * oldCost + totalCost) / newStock) * 10000) / 10000
          : unitCost;

      ing.current_stock = newStock;
      ing.cost_per_unit = newAvgCost;
      ing.updated_at = nowIso;

      createdPurchaseItems.push({
        id: generateUuid(),
        purchase_id: purchaseId,
        ingredient_id: ing.id,
        qty,
        total_cost: totalCost,
        unit_cost: unitCost,
        conversion_note: item.conversion_note || '',
      });

      local.stock_movements.unshift({
        id: generateUuid(),
        ingredient_id: ing.id,
        type: 'IN',
        qty,
        unit_cost: unitCost,
        notes: `Pembelian Bahan${
          item.conversion_note ? ` [${item.conversion_note}]` : ''
        }${supplier_name.trim() ? ` (${supplier_name.trim()})` : ''}`,
        created_by: user_id,
        created_at: nowIso,
      });

      grandTotal += totalCost;
    }

    const purchaseUnitLabel = items
      .map((it) => it.conversion_note)
      .filter(Boolean)
      .join(', ');
    const purchaseTotalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

    const newPurchase = {
      id: purchaseId,
      purchase_number: cleanNo,
      purchase_date: witaDate,
      supplier_name: supplier_name.trim(),
      payment_method,
      purchase_qty: purchaseTotalQty,
      purchase_unit_label: purchaseUnitLabel,
      total_amount: grandTotal,
      notes: notes.trim(),
      created_by: user_id,
      created_at: nowIso,
    };

    local.purchases.unshift(newPurchase);
    local.purchase_items.push(...createdPurchaseItems);
    recalcAllLocalHpp(local);
    writeLocalDb(local);

    return { ...newPurchase, purchase_items: createdPurchaseItems };
  },

  // ---------- 3-TIER PRODUCTS, RECIPES & BUNDLES ----------
  async getProducts({ activeOnly = false } = {}) {
    if (isCloudMode) {
      let query = supabase.from('products').select('*').order('name');
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return local.products
      .filter((p) => (!activeOnly ? true : Boolean(p.is_active)))
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async getProductRecipes() {
    if (isCloudMode) {
      const { data, error } = await supabase.from('product_recipes').select('*');
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return [...local.product_recipes];
  },

  async getProductBundles() {
    if (isCloudMode) {
      const { data, error } = await supabase.from('product_bundles').select('*');
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return [...(local.product_bundles || [])];
  },

  async createProduct(payload) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const local = readLocalDb();
    const nowIso = new Date().toISOString();
    const newProd = {
      id: generateUuid(),
      name: payload.name,
      category: payload.category || 'Makanan',
      item_type: payload.item_type || 'VARIANT',
      unit: payload.unit || 'pcs',
      batch_yield: Math.max(1, Number(payload.batch_yield) || 1),
      parent_base_id: payload.parent_base_id || null,
      fulfillment_type: payload.fulfillment_type || payload.production_type || 'DIRECT',
      production_type: payload.production_type || payload.fulfillment_type || 'DIRECT',
      selling_price: Number(payload.selling_price) || 0,
      estimated_hpp: 0,
      actual_hpp: 0,
      current_stock:
        payload.production_type === 'BATCH' ? Number(payload.current_stock) || 0 : 0,
      is_active: payload.is_active !== false,
      image_url: payload.image_url || '',
      created_at: nowIso,
      updated_at: nowIso,
    };
    local.products.push(newProd);
    writeLocalDb(local);
    return newProd;
  },

  async updateProduct(id, payload) {
    if (isCloudMode) {
      const { error } = await supabase.from('products').update(payload).eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    local.products = local.products.map((p) =>
      p.id === id ? { ...p, ...payload, updated_at: new Date().toISOString() } : p
    );
    recalcAllLocalHpp(local);
    writeLocalDb(local);
  },

  async deleteProduct(id) {
    if (isCloudMode) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    const usedAsBase =
      local.product_recipes.some((r) => r.sub_product_id === id) ||
      local.products.some((p) => p.parent_base_id === id);
    const usedInBundle = (local.product_bundles || []).some(
      (b) => b.child_product_id === id
    );
    if (usedAsBase) {
      throw new Error(
        'Adonan Utama ini masih digunakan oleh Menu Varian. Hapus atau ubah varian terkait terlebih dahulu.'
      );
    }
    if (usedInBundle) {
      throw new Error(
        'Varian ini masih digunakan di dalam Menu Paket. Lepaskan dari paket terlebih dahulu.'
      );
    }
    local.products = local.products.filter((p) => p.id !== id);
    local.product_recipes = local.product_recipes.filter((r) => r.product_id !== id);
    local.product_bundles = (local.product_bundles || []).filter(
      (b) => b.bundle_product_id !== id
    );
    local.productions = local.productions.filter((pr) => pr.product_id !== id);
    writeLocalDb(local);
  },

  async saveProductRecipes(productId, cleanedRows) {
    if (isCloudMode) {
      const { error: delErr } = await supabase
        .from('product_recipes')
        .delete()
        .eq('product_id', productId);
      if (delErr) throw delErr;

      if (cleanedRows.length > 0) {
        const { error: insErr } = await supabase
          .from('product_recipes')
          .insert(cleanedRows);
        if (insErr) throw insErr;
      } else {
        await supabase
          .from('products')
          .update({ estimated_hpp: 0 })
          .eq('id', productId);
      }
      return;
    }

    const local = readLocalDb();
    local.product_recipes = local.product_recipes.filter(
      (r) => r.product_id !== productId
    );
    for (const r of cleanedRows) {
      local.product_recipes.push({
        id: generateUuid(),
        product_id: productId,
        ingredient_id: r.ingredient_id || null,
        sub_product_id: r.sub_product_id || null,
        qty_required: Number(r.qty_required),
      });
    }
    recalcAllLocalHpp(local);
    writeLocalDb(local);
  },

  async saveProductBundles(bundleProductId, cleanedRows) {
    if (isCloudMode) {
      const { error: delErr } = await supabase
        .from('product_bundles')
        .delete()
        .eq('bundle_product_id', bundleProductId);
      if (delErr) throw delErr;

      if (cleanedRows.length > 0) {
        const { error: insErr } = await supabase
          .from('product_bundles')
          .insert(cleanedRows);
        if (insErr) throw insErr;
      } else {
        await supabase
          .from('products')
          .update({ estimated_hpp: 0 })
          .eq('id', bundleProductId);
      }
      return;
    }

    const local = readLocalDb();
    local.product_bundles = (local.product_bundles || []).filter(
      (b) => b.bundle_product_id !== bundleProductId
    );
    for (const b of cleanedRows) {
      local.product_bundles.push({
        id: generateUuid(),
        bundle_product_id: bundleProductId,
        child_product_id: b.child_product_id,
        qty: Number(b.qty),
      });
    }
    recalcAllLocalHpp(local);
    writeLocalDb(local);
  },

  // ---------- HPP SIMULATIONS ----------
  async getHppSimulations() {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('hpp_simulations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    return [...local.hpp_simulations].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  },

  async createHppSimulation(payload) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('hpp_simulations')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
    const local = readLocalDb();
    const sim = {
      id: generateUuid(),
      ...payload,
      created_at: new Date().toISOString(),
    };
    local.hpp_simulations.unshift(sim);
    writeLocalDb(local);
    return sim;
  },

  async deleteHppSimulation(id) {
    if (isCloudMode) {
      const { error } = await supabase.from('hpp_simulations').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    const local = readLocalDb();
    local.hpp_simulations = local.hpp_simulations.filter((s) => s.id !== id);
    writeLocalDb(local);
  },

  // ---------- PRODUCTIONS (BASE & MULTI-VARIANT) ----------
  async getProductions(limit = 100) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('productions')
        .select('*, products(name, unit, item_type)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    }
    const local = readLocalDb();
    const prodMap = new Map(local.products.map((p) => [p.id, p]));
    return [...local.productions]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
      .map((pr) => ({
        ...pr,
        products: prodMap.has(pr.product_id)
          ? {
              name: prodMap.get(pr.product_id).name,
              unit: prodMap.get(pr.product_id).unit,
              item_type: prodMap.get(pr.product_id).item_type,
            }
          : null,
      }));
  },

  async processBatchProduction({
    product_id,
    batch_qty,
    notes = '',
    production_type = null,
    waste_qty = 0,
    waste_notes = '',
  }) {
    if (isCloudMode) {
      const { data, error } = await supabase.rpc('process_batch_production', {
        p_product_id: product_id,
        p_batch_qty: batch_qty,
        p_notes: notes,
        p_production_type: production_type,
        p_waste_qty: waste_qty,
        p_waste_notes: waste_notes,
      });
      if (error) throw error;
      return data;
    }

    const res = await this.processMultiVariantProduction({
      variants: [{ product_id, qty: batch_qty, production_type, waste_qty, waste_notes }],
      notes,
      production_type,
    });
    return res[0];
  },

  async processMultiVariantProduction({ variants = [], notes = '', production_type = null }) {
    const activeVariants = variants.filter((v) => Number(v.qty) > 0);
    if (activeVariants.length === 0) {
      throw new Error('Masukkan jumlah produksi minimal untuk 1 item.');
    }

    if (isCloudMode) {
      const { data, error } = await supabase.rpc('process_multi_variant_production', {
        p_variants: activeVariants,
        p_notes: notes,
        p_production_type: production_type,
      });
      if (error) throw error;
      return data;
    }

    const local = readLocalDb();
    const ingMap = new Map(local.ingredients.map((i) => [i.id, i]));
    const prodMap = new Map(local.products.map((p) => [p.id, p]));

    const totalIngNeed = new Map();
    const totalSubNeed = new Map();

    for (const v of activeVariants) {
      const prod = prodMap.get(v.product_id);
      const qty = Number(v.qty);
      if (!prod) throw new Error('Produk tidak ditemukan.');
      const recs = local.product_recipes.filter((r) => r.product_id === prod.id);
      if (recs.length === 0) {
        throw new Error(`"${prod.name}" belum memiliki komposisi resep.`);
      }

      const multiplier =
        prod.item_type === 'BASE'
          ? qty / Math.max(1, Number(prod.batch_yield) || 1)
          : qty;

      for (const r of recs) {
        const needed = Number(r.qty_required) * multiplier;
        if (r.ingredient_id) {
          totalIngNeed.set(
            r.ingredient_id,
            (totalIngNeed.get(r.ingredient_id) || 0) + needed
          );
        } else if (r.sub_product_id) {
          totalSubNeed.set(
            r.sub_product_id,
            (totalSubNeed.get(r.sub_product_id) || 0) + needed
          );
        }
      }
    }

    for (const [ingId, needed] of totalIngNeed.entries()) {
      const ing = ingMap.get(ingId);
      if (!ing || Number(ing.current_stock) < needed) {
        throw new Error(
          `Stok bahan "${ing?.name || 'Bahan'}" tidak mencukupi (tersedia: ${
            ing?.current_stock || 0
          } ${ing?.unit || ''}, dibutuhkan: ${Math.round(needed * 100) / 100} ${
            ing?.unit || ''
          }).`
        );
      }
    }

    for (const [subId, needed] of totalSubNeed.entries()) {
      const sub = prodMap.get(subId);
      if (!sub || Number(sub.current_stock) < needed) {
        throw new Error(
          `Stok adonan "${sub?.name || 'Adonan'}" tidak mencukupi (tersedia: ${
            sub?.current_stock || 0
          } ${sub?.unit || ''}, dibutuhkan: ${Math.round(needed * 100) / 100} ${
            sub?.unit || ''
          }).`
        );
      }
    }

    const nowIso = new Date().toISOString();
    const results = [];

    for (const v of activeVariants) {
      const prod = prodMap.get(v.product_id);
      const batchQty = Number(v.qty);
      const recs = local.product_recipes.filter((r) => r.product_id === prod.id);
      const multiplier =
        prod.item_type === 'BASE'
          ? batchQty / Math.max(1, Number(prod.batch_yield) || 1)
          : batchQty;

      let totalCost = 0;
      for (const r of recs) {
        const needed = Math.round(Number(r.qty_required) * multiplier);
        if (r.ingredient_id) {
          const ing = ingMap.get(r.ingredient_id);
          ing.current_stock = Math.round(Math.max(0, Number(ing.current_stock) - needed));
          ing.updated_at = nowIso;

          local.stock_movements.unshift({
            id: generateUuid(),
            ingredient_id: ing.id,
            type: 'OUT_PRODUCTION',
            qty: needed,
            unit_cost: Number(ing.cost_per_unit),
            notes: `Produksi ${batchQty} ${prod.unit || 'pcs'} ${prod.name}`,
            created_at: nowIso,
          });
          totalCost += Math.round(needed * Number(ing.cost_per_unit) * 100) / 100;
        } else if (r.sub_product_id) {
          const sub = prodMap.get(r.sub_product_id);
          sub.current_stock = Math.round(Math.max(0, Number(sub.current_stock) - needed));
          sub.updated_at = nowIso;
          const subHpp =
            Number(sub.actual_hpp) > 0
              ? Number(sub.actual_hpp)
              : Number(sub.estimated_hpp) || 0;
          totalCost += Math.round(needed * subHpp * 100) / 100;
        }
      }

      const hppPerUnit = Math.round((totalCost / batchQty) * 10000) / 10000;
      const prevStock = Number(prod.current_stock) || 0;
      const prevActual = Number(prod.actual_hpp) || 0;
      const newActualHpp =
        prevStock > 0 && prevActual > 0
          ? Math.round(
              ((prevStock * prevActual + totalCost) / (prevStock + batchQty)) * 10000
            ) / 10000
          : hppPerUnit;

      prod.current_stock = Math.round(prevStock + batchQty);
      prod.actual_hpp = newActualHpp;
      prod.updated_at = nowIso;

      const productionRecord = {
        id: generateUuid(),
        product_id: prod.id,
        category: prod.category || '',
        production_type: v.production_type || production_type || prod.item_type || 'VARIANT',
        batch_qty: batchQty,
        total_cost: totalCost,
        hpp_per_unit: hppPerUnit,
        waste_qty: Math.max(0, Number(v.waste_qty) || 0),
        waste_notes: (v.waste_notes || '').trim(),
        notes: notes.trim(),
        created_at: nowIso,
      };
      local.productions.unshift(productionRecord);

      results.push({
        production_id: productionRecord.id,
        product_id: prod.id,
        product_name: prod.name,
        batch_qty: batchQty,
        total_cost: totalCost,
        hpp_per_unit: hppPerUnit,
        new_actual_hpp: newActualHpp,
        new_product_stock: prod.current_stock,
      });
    }

    recalcAllLocalHpp(local);
    writeLocalDb(local);
    return results;
  },

  // ---------- POS & ORDERS (VARIANT & BUNDLE) ----------
  async processPosOrder({
    payment_method,
    order_type,
    discount = 0,
    cash_received = 0,
    customer_name = '',
    notes = '',
    items = [],
    cashier_id = null,
  }) {
    if (isCloudMode) {
      const { data, error } = await supabase.rpc('process_pos_order', {
        p_payment_method: payment_method,
        p_order_type: order_type,
        p_discount: discount,
        p_cash_received: cash_received,
        p_customer_name: customer_name,
        p_notes: notes,
        p_items: items,
      });
      if (error) throw error;
      return data;
    }

    if (!items || items.length === 0) {
      throw new Error('Keranjang belanja masih kosong.');
    }

    const local = readLocalDb();
    const nowIso = new Date().toISOString();
    const witaDate = getWitaDateString();
    const counters = local.daily_invoice_counters || {};
    const nextSeq = (Number(counters[witaDate]) || 0) + 1;
    counters[witaDate] = nextSeq;
    local.daily_invoice_counters = counters;

    const invoiceNumber = `INV-${witaDate.replaceAll('-', '')}-${String(nextSeq).padStart(
      3,
      '0'
    )}`;

    const ingMap = new Map(local.ingredients.map((i) => [i.id, i]));
    const prodMap = new Map(local.products.map((p) => [p.id, p]));

    const prodStockDeduct = new Map();
    const ingStockDeduct = new Map();
    const ingDeductLog = [];

    const planProductDeduction = (prodId, qty, visited = new Set()) => {
      if (visited.has(prodId)) {
        throw new Error('Terdeteksi referensi paket melingkar (circular bundle).');
      }
      const prod = prodMap.get(prodId);
      if (!prod) throw new Error('Produk tidak ditemukan.');

      if (prod.item_type === 'BUNDLE') {
        const nextVisited = new Set(visited);
        nextVisited.add(prod.id);

        const children = (local.product_bundles || []).filter(
          (b) => b.bundle_product_id === prod.id
        );
        const packRecs = local.product_recipes.filter(
          (r) => r.product_id === prod.id && r.ingredient_id
        );
        if (children.length === 0 && packRecs.length === 0) {
          throw new Error(`Paket "${prod.name}" belum memiliki komposisi.`);
        }
        let bundleHpp = 0;
        for (const ch of children) {
          const chHpp = planProductDeduction(
            ch.child_product_id,
            Number(ch.qty) * qty,
            nextVisited
          );
          bundleHpp += Number(ch.qty) * chHpp;
        }
        for (const r of packRecs) {
          const needed = Number(r.qty_required) * qty;
          const ing = ingMap.get(r.ingredient_id);
          const plannedIng = (ingStockDeduct.get(r.ingredient_id) || 0) + needed;
          if (!ing || Number(ing.current_stock) < plannedIng) {
            throw new Error(
              `Stok kemasan "${ing?.name || 'Bahan'}" untuk "${prod.name}" tidak mencukupi (tersedia: ${
                ing?.current_stock || 0
              } ${ing?.unit || ''}, dibutuhkan: ${plannedIng} ${ing?.unit || ''}).`
            );
          }
          ingStockDeduct.set(r.ingredient_id, plannedIng);
          ingDeductLog.push({
            ingredient_id: r.ingredient_id,
            qty: needed,
            unit_cost: Number(ing.cost_per_unit) || 0,
            notes: `POS ${invoiceNumber} - ${qty}x ${prod.name}`,
          });
          bundleHpp += Number(r.qty_required) * Number(ing.cost_per_unit || 0);
        }
        return Math.round(bundleHpp * 100) / 100;
      }

      if (prod.item_type === 'BASE' || prod.production_type === 'BATCH') {
        const planned = (prodStockDeduct.get(prod.id) || 0) + qty;
        if (Number(prod.current_stock) < planned) {
          throw new Error(
            `Stok "${prod.name}" tidak mencukupi (tersedia: ${prod.current_stock}, dibutuhkan: ${planned}).`
          );
        }
        prodStockDeduct.set(prod.id, planned);
        return Number(prod.actual_hpp) > 0
          ? Number(prod.actual_hpp)
          : Number(prod.estimated_hpp) || 0;
      }

      // VARIANT bertipe DIRECT: potong stok Adonan Utama (BASE) & bahan tambahannya
      const recs = local.product_recipes.filter((r) => r.product_id === prod.id);
      if (recs.length === 0) {
        return Number(prod.actual_hpp) > 0
          ? Number(prod.actual_hpp)
          : Number(prod.estimated_hpp) || 0;
      }

      let recipeHpp = 0;
      for (const r of recs) {
        const needed = Number(r.qty_required) * qty;
        if (r.ingredient_id) {
          const ing = ingMap.get(r.ingredient_id);
          const plannedIng = (ingStockDeduct.get(r.ingredient_id) || 0) + needed;
          if (!ing || Number(ing.current_stock) < plannedIng) {
            throw new Error(
              `Stok bahan "${ing?.name || 'Bahan'}" untuk "${prod.name}" tidak mencukupi (tersedia: ${
                ing?.current_stock || 0
              } ${ing?.unit || ''}, dibutuhkan: ${plannedIng} ${ing?.unit || ''}).`
            );
          }
          ingStockDeduct.set(r.ingredient_id, plannedIng);
          ingDeductLog.push({
            ingredient_id: r.ingredient_id,
            qty: needed,
            unit_cost: Number(ing.cost_per_unit) || 0,
            notes: `POS ${invoiceNumber} - ${qty}x ${prod.name}`,
          });
          recipeHpp += Number(r.qty_required) * Number(ing.cost_per_unit || 0);
        } else if (r.sub_product_id) {
          const subHpp = planProductDeduction(r.sub_product_id, needed);
          recipeHpp += Number(r.qty_required) * subHpp;
        }
      }
      return Math.round(recipeHpp * 100) / 100;
    };

    let subtotal = 0;
    let totalHpp = 0;
    const orderId = generateUuid();
    const createdItems = [];

    for (const item of items) {
      const prod = prodMap.get(item.product_id);
      const qty = Number(item.qty) || 0;
      if (!prod) throw new Error('Produk tidak ditemukan.');
      if (!prod.is_active) throw new Error(`Produk "${prod.name}" sedang nonaktif.`);
      if (qty <= 0) throw new Error('Jumlah item harus lebih dari 0.');

      const hppAtSale = planProductDeduction(prod.id, qty);
      const itemSubtotal = Math.round(Number(prod.selling_price) * qty * 100) / 100;
      subtotal += itemSubtotal;
      totalHpp += Math.round(hppAtSale * qty * 100) / 100;

      createdItems.push({
        id: generateUuid(),
        order_id: orderId,
        product_id: prod.id,
        product_name: prod.name,
        category: prod.category || 'Lainnya',
        qty,
        unit_price: Number(prod.selling_price),
        cost_price: hppAtSale,
        hpp_at_sale: hppAtSale,
        subtotal: itemSubtotal,
        notes: (item.notes || '').trim(),
      });
    }

    const cleanDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
    const totalAmount = Math.max(0, subtotal - cleanDiscount);
    let finalCashReceived = totalAmount;
    let changeAmount = 0;

    if (payment_method === 'CASH') {
      finalCashReceived = Number(cash_received) || 0;
      if (finalCashReceived < totalAmount) {
        throw new Error('Nominal uang tunai kurang dari total pembayaran.');
      }
      changeAmount = finalCashReceived - totalAmount;
    }

    for (const [prodId, deducted] of prodStockDeduct.entries()) {
      const p = prodMap.get(prodId);
      p.current_stock = Math.round(Math.max(0, Number(p.current_stock) - deducted));
      p.updated_at = nowIso;
    }

    for (const [ingId, deducted] of ingStockDeduct.entries()) {
      const ing = ingMap.get(ingId);
      ing.current_stock = Math.round(Math.max(0, Number(ing.current_stock) - deducted));
      ing.updated_at = nowIso;
    }

    for (const log of ingDeductLog) {
      local.stock_movements.unshift({
        id: generateUuid(),
        ...log,
        created_at: nowIso,
      });
    }

    const orderRecord = {
      id: orderId,
      invoice_number: invoiceNumber,
      cashier_id,
      customer_name: customer_name.trim(),
      payment_method,
      order_type,
      subtotal,
      discount: cleanDiscount,
      total_amount: totalAmount,
      cash_received: finalCashReceived,
      change_amount: changeAmount,
      total_hpp: totalHpp,
      notes: notes.trim(),
      created_at: nowIso,
    };

    local.orders.unshift(orderRecord);
    local.order_items.push(...createdItems);
    writeLocalDb(local);

    return {
      ...orderRecord,
      items: createdItems,
    };
  },

  async getOrders({ startIso, endIso } = {}) {
    if (isCloudMode) {
      let query = supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });
      if (startIso) query = query.gte('created_at', startIso);
      if (endIso) query = query.lte('created_at', endIso);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }

    const local = readLocalDb();
    const startMs = startIso ? new Date(startIso).getTime() : -Infinity;
    const endMs = endIso ? new Date(endIso).getTime() : Infinity;

    return local.orders
      .filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= startMs && t <= endMs;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((o) => ({
        ...o,
        order_items: local.order_items.filter((it) => it.order_id === o.id),
      }));
  },

  async getPurchasesInRange({ startDate, endDate } = {}) {
    if (isCloudMode) {
      let query = supabase
        .from('purchases')
        .select('*, purchase_items(*, ingredients(name, unit))')
        .order('purchase_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (startDate) query = query.gte('purchase_date', startDate);
      if (endDate) query = query.lte('purchase_date', endDate);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }

    const all = await this.getPurchases(500);
    return all.filter((p) => {
      if (startDate && p.purchase_date < startDate) return false;
      if (endDate && p.purchase_date > endDate) return false;
      return true;
    });
  },

  async getStockMovementsInRange({ startIso, endIso } = {}) {
    if (isCloudMode) {
      let query = supabase
        .from('stock_movements')
        .select('*, ingredients(name, unit)')
        .order('created_at', { ascending: false });
      if (startIso) query = query.gte('created_at', startIso);
      if (endIso) query = query.lte('created_at', endIso);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }

    const all = await this.getStockMovements(2000);
    const startMs = startIso ? new Date(startIso).getTime() : -Infinity;
    const endMs = endIso ? new Date(endIso).getTime() : Infinity;
    return all.filter((m) => {
      const t = new Date(m.created_at).getTime();
      return t >= startMs && t <= endMs;
    });
  },

  async getOperationalExpenses({ startDate, endDate } = {}) {
    if (isCloudMode) {
      let query = supabase
        .from('operational_expenses')
        .select('*')
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (startDate) query = query.gte('expense_date', startDate);
      if (endDate) query = query.lte('expense_date', endDate);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    }

    const local = readLocalDb();
    return [...(local.operational_expenses || [])]
      .filter((e) => {
        if (startDate && e.expense_date < startDate) return false;
        if (endDate && e.expense_date > endDate) return false;
        return true;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  async createOperationalExpense(payload) {
    if (isCloudMode) {
      const { data, error } = await supabase
        .from('operational_expenses')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const local = readLocalDb();
    const record = {
      id: generateUuid(),
      expense_date: payload.expense_date || getWitaDateString(),
      category: payload.category || 'Lain-lain',
      description: payload.description || '',
      amount: Math.max(0, Number(payload.amount) || 0),
      payment_method: payload.payment_method || 'CASH',
      created_by: payload.created_by || null,
      created_at: new Date().toISOString(),
    };
    local.operational_expenses = [record, ...(local.operational_expenses || [])];
    writeLocalDb(local);
    return record;
  },

  async deleteOperationalExpense(id) {
    if (isCloudMode) {
      const { error } = await supabase
        .from('operational_expenses')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return;
    }

    const local = readLocalDb();
    local.operational_expenses = (local.operational_expenses || []).filter(
      (e) => e.id !== id
    );
    writeLocalDb(local);
  },
};
