export class BusinessError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const variantKey = (size, color) => JSON.stringify([size, color]);
export const hasVariantInventory = product => Boolean(product?.variants?.length);
export const stockKey = (product, size, color) => String(product._id) + (hasVariantInventory(product) ? variantKey(size, color) : ':shared');
export const sameStock = (product, a, b) => !hasVariantInventory(product) || (a.size === b.size && a.color === b.color);

export function availableStock(product, size, color) {
  if (!hasVariantInventory(product)) return product?.sizes?.includes(size) && product?.colors?.includes(color) && Number.isSafeInteger(product.stock) ? product.stock : 0;
  return product.variants.find(v => v.size === size && v.color === color)?.stock ?? 0;
}

export function normalizeVariants(variants) {
  if (!Array.isArray(variants) || !variants.length || variants.length > 200)
    throw new BusinessError(400, 'Cần từ 1 đến 200 biến thể với số lượng cụ thể.');
  const seen = new Set();
  return variants.map(v => {
    if (!v || typeof v.size !== 'string' || !v.size.trim() || v.size.trim().length > 50 ||
        typeof v.color !== 'string' || !v.color.trim() || v.color.trim().length > 100 ||
        !Number.isSafeInteger(v.stock) || v.stock < 0)
      throw new BusinessError(400, 'Biến thể cần size, màu và tồn kho nguyên không âm.');
    const size = v.size.trim(), color = v.color.trim();
    const key = variantKey(size, color);
    if (seen.has(key)) throw new BusinessError(400, 'Trùng tổ hợp màu và kích cỡ.');
    seen.add(key);
    return { size, color, stock: v.stock };
  });
}

export function inventoryFields(variants) {
  variants = normalizeVariants(variants);
  const stock = variants.reduce((sum, v) => sum + v.stock, 0);
  if (!Number.isSafeInteger(stock)) throw new BusinessError(400, 'Tổng tồn kho quá lớn.');
  return { variants, stock, sizes: [...new Set(variants.map(v => v.size))], colors: [...new Set(variants.map(v => v.color))] };
}
