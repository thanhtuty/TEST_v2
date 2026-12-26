import { inventoryFields } from './inventory.js';

export function prepareAllocation(product, allocation) {
  if (product.variants?.length) throw new Error(`Product ${product._id} already has variants`);
  if (!allocation || allocation.version !== (product.__v ?? 0)) throw new Error(`Missing allocation or stale version: ${product._id}`);
  const inventory = inventoryFields(allocation.variants);
  if (!Number.isSafeInteger(product.stock) || inventory.stock !== product.stock)
    throw new Error(`Allocation must match legacy total stock: ${product._id}`);
  return inventory;
}
