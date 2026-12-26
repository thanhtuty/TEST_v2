import 'dotenv/config';
import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import connectDatabase from '../src/config/database.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Session from '../src/models/Session.js';

// Logical snapshot for a small store. Large deployments should use managed point-in-time backups.
const EJSON = mongoose.mongo.BSON.EJSON;
const models = [User, Product, Cart, Order, Session];
const [mode, filename] = process.argv.slice(2);
try {
  if (!process.env.MONGODB_URI || !filename || !['backup', 'restore'].includes(mode)) throw new Error('Usage: node scripts/database-backup.js backup|restore <file> with MONGODB_URI');
  await connectDatabase({ quiet: true, readOnly: mode === 'backup' });
  if (mode === 'backup') {
    const session = await mongoose.startSession();
    let collections;
    try {
      await session.withTransaction(async () => {
        collections = {};
        for (const m of models) collections[m.collection.name] = await m.collection.find({}, { session }).toArray();
      }, { readConcern: { level: 'snapshot' } });
    } finally { await session.endSession(); }
    const payload = EJSON.stringify({ format: 'modena-database-v1', createdAt: new Date(), collections }, null, 2);
    await fs.writeFile(filename, payload, { flag: 'wx', mode: 0o600 });
    console.log('Consistent logical backup written. Contains private data; restrict access and encrypt storage.');
  } else {
    if (process.env.RESTORE_CONFIRM !== mongoose.connection.db.databaseName) throw new Error('Set RESTORE_CONFIRM to the isolated target database name');
    const data = EJSON.parse(await fs.readFile(filename, 'utf8'));
    if (data.format !== 'modena-database-v1' || !data.collections ||
        Object.keys(data.collections).length !== models.length || models.some(m => !Array.isArray(data.collections[m.collection.name]))) throw new Error('Invalid backup format');
    await Promise.all(models.map(m => m.createIndexes()));
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const m of models) {
          if (await m.collection.countDocuments({}, { session })) throw new Error('Restore requires empty target collections; existing data will not be overwritten');
        }
        for (const m of models) {
          if (m === Session) continue; // Never resurrect logged-out sessions.
          const docs = data.collections[m.collection.name];
          if (m === User) for (const user of docs) {
            delete user.resetPasswordTokenHash;
            delete user.resetPasswordExpiresAt;
            user.authVersion = (user.authVersion ?? 0) + 1;
          }
          if (docs.length) await m.collection.insertMany(docs, { session });
        }
      });
    } finally { await session.endSession(); }
    console.log('Restore committed to empty target. Sessions and password-reset links invalidated. Verify business flows before switching traffic.');
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
