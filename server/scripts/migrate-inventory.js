import 'dotenv/config';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import { prepareAllocation } from '../src/services/migration.js';
import connectDatabase from '../src/config/database.js';

// No .env contents, customer addresses or password hashes are written to the inventory report.
const args = process.argv.slice(2);
const option = name => args[args.indexOf(name) + 1];
const apply = args.includes('--apply');
const restore = args.includes('--restore');
const EJSON = mongoose.mongo.BSON.EJSON;
const inventoryKeys = ['variants', 'stock', 'sizes', 'colors'];
const snapshot = p => Object.fromEntries([...inventoryKeys, '__v'].filter(k => p[k] !== undefined).map(k => [k, p[k]]));

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  await connectDatabase({ quiet: true, readOnly: true });
  if (!apply && !args.includes('--plan') && !restore) {
    const products = await Product.collection.find({ $or: [{ variants: { $exists: false } }, { variants: { $size: 0 } }] }).toArray();
    console.log(JSON.stringify({ note: 'Allocate actual counted quantities; do not guess. Save as allocation plan.', products: products.map(p => ({ id: String(p._id), version: p.__v ?? 0, name: p.name, legacyStock: p.stock, sizes: p.sizes, colors: p.colors, variants: [] })) }, null, 2));
  } else {
    if (apply && process.env.MAINTENANCE_MODE !== 'true') throw new Error('Stop application writers and set MAINTENANCE_MODE=true before applying');
    if (restore) {
      const backup = EJSON.parse(await fs.readFile(option('--restore'), 'utf8'));
      if (backup.format !== 'modena-inventory-v1') throw new Error('Invalid backup format');
      if (!apply) { console.log(`Restore dry-run: ${backup.products.length} products. Use --apply only with writers stopped.`); }
      else {
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            for (const row of backup.products) {
              const current = await Product.collection.findOne({ _id: new mongoose.Types.ObjectId(row.id) }, { session });
              if (!current || (current.__v ?? 0) !== (row.before.__v ?? 0) + 1 || inventoryKeys.some(k => JSON.stringify(current[k]) !== JSON.stringify(row.after[k])))
                throw new Error(`Product changed since migration; refusing to overwrite: ${row.id}`);
              const $set = {}, $unset = {};
              for (const k of inventoryKeys) {
                if (Object.hasOwn(row.before, k)) $set[k] = row.before[k]; else $unset[k] = '';
              }
              await Product.collection.updateOne({ _id: current._id }, { $set, $unset, $inc: { __v: 1 } }, { session });
            }
          });
          console.log(`Restored ${backup.products.length} products. Keep writers stopped until rollback verification is complete.`);
        } finally { await session.endSession(); }
      }
    } else {
      if (!args.includes('--plan')) throw new Error('--plan is required');
      const plan = JSON.parse(await fs.readFile(option('--plan'), 'utf8'));
      if (!Array.isArray(plan.products) || !plan.products.length) throw new Error('Plan must contain products');
      if (new Set(plan.products.map(p => p.id)).size !== plan.products.length) throw new Error('Duplicate product IDs in plan');
      const rows = [];
      for (const row of plan.products) {
        const product = await Product.collection.findOne({ _id: new mongoose.Types.ObjectId(row.id) });
        if (!product) throw new Error(`Product missing: ${row.id}`);
        if (await Order.exists({ inventoryDeducted: true, status: { $in: ['pending', 'confirmed', 'shipping'] }, items: { $elemMatch: { productId: product._id, inventoryMode: 'shared' } } }))
          throw new Error(`Resolve orders using shared inventory before allocation: ${row.id}`);
        rows.push({ id: row.id, before: snapshot(product), after: prepareAllocation(product, row) });
      }
      if (!apply) console.log(`Dry-run passed: ${rows.length} products. No database changes.`);
      else {
        if (!args.includes('--backup')) throw new Error('--backup path is required');
        await fs.writeFile(option('--backup'), EJSON.stringify({ format: 'modena-inventory-v1', id: crypto.randomUUID(), createdAt: new Date(), products: rows }, null, 2), { flag: 'wx' });
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            for (const row of rows) {
              const current = await Product.collection.findOne({ _id: new mongoose.Types.ObjectId(row.id) }, { session });
              if (!current || JSON.stringify(snapshot(current)) !== JSON.stringify(row.before)) throw new Error(`Concurrent change: ${row.id}`);
              await Product.collection.updateOne({ _id: current._id }, { $set: row.after, $inc: { __v: 1 } }, { session });
            }
          });
          console.log(`Applied ${rows.length} allocations. Inventory backup saved to the requested path.`);
        } finally { await session.endSession(); }
      }
    }
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
