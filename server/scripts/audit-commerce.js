import 'dotenv/config';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import connectDatabase from '../src/config/database.js';

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  await connectDatabase({ quiet: true, readOnly: true });
  const db = mongoose.connection.db;
  const products = await db.collection('products').find({}, { projection: { name: 1, price: 1, stock: 1, sizes: 1, colors: 1, variants: 1, images: 1, isActive: 1 } }).toArray();
  const issues = [];
  for (const p of products) {
    const reasons = [];
    if (!Number.isSafeInteger(p.price) || p.price < 0) reasons.push('invalid-price');
    if (!Number.isSafeInteger(p.stock) || p.stock < 0) reasons.push('invalid-stock');
    if (!p.sizes?.length || !p.colors?.length) reasons.push('missing-size-or-color');
    if (!p.images?.length) reasons.push('missing-image');
    if (p.variants?.length && p.variants.reduce((sum, v) => sum + v.stock, 0) !== p.stock) reasons.push('variant-total-mismatch');
    if (reasons.length) issues.push({ productId: String(p._id), name: p.name, active: p.isActive === true, reasons });
  }
  const legacyOrders = await db.collection('orders').find({ status: { $in: ['pending', 'confirmed', 'shipping'] }, inventoryDeducted: { $ne: true } }, { projection: { status: 1, createdAt: 1, 'items.productId': 1, 'items.quantity': 1, 'items.size': 1, 'items.color': 1 } }).toArray();
  const summary = { productCount: products.length, productsWithIssues: issues.length, activeProductsMissingOptions: issues.filter(p => p.active && p.reasons.includes('missing-size-or-color')).length,
    legacyOpenOrders: legacyOrders.length, sourceRecordsWritten: false };
  const directory = path.resolve('backups', `audit-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  await fs.writeFile(path.join(directory, 'commerce-audit.json'), JSON.stringify({ summary, productIssues: issues, ordersRequiringHumanReconciliation: legacyOrders }, null, 2), { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify({ ...summary, reportDirectory: directory }));
} catch (error) { console.error(JSON.stringify({ audit: 'failed', errorType: error.name })); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
