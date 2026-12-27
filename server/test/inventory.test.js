import assert from 'node:assert/strict';
import test from 'node:test';
import { availableStock, inventoryFields } from '../src/services/inventory.js';

test('inventory rejects duplicate, fractional, negative and invalid variants', () => {
  for (const variants of [[], null, [{ size: 'M', color: 'Black', stock: -1 }],
    [{ size: 'M', color: 'Black', stock: 0.5 }], [{ size: '', color: 'Black', stock: 1 }],
    [{ size: 'M', color: 'Black', stock: 1 }, { size: ' M ', color: 'Black', stock: 2 }]]) {
    assert.throws(() => inventoryFields(variants), { status: 400 });
  }
});

test('variant stock is independent and legacy products retain their original shared total', () => {
  const fields = inventoryFields([{ size: 'M', color: 'Black', stock: 2 }, { size: 'L', color: 'White', stock: 3 }]);
  assert.equal(fields.stock, 5);
  assert.equal(availableStock(fields, 'M', 'White'), 0);
  assert.equal(availableStock(fields, 'M', 'Black'), 2);
  assert.equal(availableStock({ stock: 99 }, 'M', 'Black'), 0);
  assert.equal(availableStock({ stock: 99, sizes: ['M'], colors: ['Black'] }, 'M', 'Black'), 99);
});
