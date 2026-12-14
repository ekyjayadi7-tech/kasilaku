/**
 * Menghitung estimasi stok/porsi tersedia untuk struktur 3 tingkat (BASE -> VARIANT -> BUNDLE):
 * - BUNDLE: mendukung gabungan produk (VARIANT/nested BUNDLE) & bahan kemasan (product_recipes)
 * - BASE atau VARIANT bertipe BATCH: menggunakan products.current_stock
 * - VARIANT bertipe DIRECT: menghitung porsi maksimal dari Adonan Utama (BASE) & bahan tambahan
 */
export function getProductAvailableQty(
  product,
  recipes = [],
  ingredientsMap = new Map(),
  productsMap = new Map(),
  bundles = [],
  depth = 0,
  visited = new Set()
) {
  if (!product || depth > 5 || visited.has(product.id)) return 0;

  if (product.item_type === 'BUNDLE') {
    const nextVisited = new Set(visited);
    nextVisited.add(product.id);

    const childBundles = bundles.filter((b) => b.bundle_product_id === product.id);
    const packRecipes = recipes.filter((r) => r.product_id === product.id && r.ingredient_id);
    if (childBundles.length === 0 && packRecipes.length === 0) return 0;

    let minBundles = Infinity;
    for (const b of childBundles) {
      const child = productsMap.get(b.child_product_id);
      const req = Number(b.qty) || 1;
      if (!child || req <= 0) return 0;
      const childAvail = getProductAvailableQty(
        child,
        recipes,
        ingredientsMap,
        productsMap,
        bundles,
        depth + 1,
        nextVisited
      );
      const possible = Math.floor(childAvail / req);
      if (possible < minBundles) minBundles = possible;
    }

    for (const r of packRecipes) {
      const req = Number(r.qty_required) || 0;
      if (req <= 0) continue;
      const ing = ingredientsMap.get(r.ingredient_id);
      const possible = Math.floor((Number(ing?.current_stock) || 0) / req);
      if (possible < minBundles) minBundles = possible;
    }

    return minBundles === Infinity ? 0 : Math.max(0, minBundles);
  }

  if (product.item_type === 'BASE' || product.production_type === 'BATCH') {
    return Math.max(0, Math.floor(Number(product.current_stock) || 0));
  }

  const productRecipes = recipes.filter((r) => r.product_id === product.id);
  if (productRecipes.length === 0) {
    return 999;
  }

  let maxPortions = Infinity;
  for (const r of productRecipes) {
    const req = Number(r.qty_required) || 0;
    if (req <= 0) continue;

    let sourceAvail = 0;
    if (r.ingredient_id) {
      const ing = ingredientsMap.get(r.ingredient_id);
      sourceAvail = Number(ing?.current_stock) || 0;
    } else if (r.sub_product_id) {
      const subProd = productsMap.get(r.sub_product_id);
      if (subProd) {
        sourceAvail = Number(subProd.current_stock) || 0;
      }
    }

    const possible = Math.floor(sourceAvail / req);
    if (possible < maxPortions) {
      maxPortions = possible;
    }
  }

  return maxPortions === Infinity ? 0 : Math.max(0, maxPortions);
}

/**
 * Mengambil nilai HPP efektif per unit produk:
 * Prioritas actual_hpp (jika > 0), fallback ke estimated_hpp
 */
export function getEffectiveHpp(product) {
  if (!product) return 0;
  const actual = Number(product.actual_hpp) || 0;
  const est = Number(product.estimated_hpp) || 0;
  return actual > 0 ? actual : est;
}

/**
 * Menghitung margin keuntungan (%) terhadap harga jual
 */
export function calcMarginPercent(sellingPrice, hpp) {
  const price = Number(sellingPrice) || 0;
  const cost = Number(hpp) || 0;
  if (price <= 0) return 0;
  return ((price - cost) / price) * 100;
}
