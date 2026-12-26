import 'dotenv/config';
import mongoose from 'mongoose';

// Run with the server stopped: node scripts/repair-cart-index.js
try {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  const carts = db.collection('carts');
  const documents = await carts.find({}).sort({ _id: 1 }).toArray();
  const backupName = `carts_backup_${Date.now()}`;
  if (documents.length) await db.collection(backupName).insertMany(documents);
  if (documents.length && await db.collection(backupName).countDocuments() !== documents.length) {
    throw new Error('Backup verification failed; carts have not been modified');
  }
  console.log(`Backup: ${backupName} (${documents.length} documents)`);

  const groups = new Map();
  const invalid = [];
  for (const cart of documents) {
    if (!(cart.userId instanceof mongoose.mongo.ObjectId)) {
      invalid.push(cart._id);
      continue;
    }
    const key = cart.userId.toHexString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(cart);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const items = new Map();
    for (const cart of group) {
      for (const item of cart.items ?? []) {
        if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) throw new Error('Invalid item quantity; backup retained');
        const key = JSON.stringify([String(item.productId), item.size, item.color]);
        if (!items.has(key)) items.set(key, { ...item, quantity: 0 });
        const merged = items.get(key);
        merged.quantity += item.quantity;
        if (!Number.isSafeInteger(merged.quantity)) throw new Error('Quantity overflow; backup retained');
      }
    }
    await carts.updateOne({ _id: group[0]._id }, { $set: { items: [...items.values()], updatedAt: new Date() }, $inc: { __v: 1 } });
    await carts.deleteMany({ _id: { $in: group.slice(1).map(cart => cart._id) } });
    console.log(`Merged ${group.length} carts into one`);
  }
  if (invalid.length) await carts.deleteMany({ _id: { $in: invalid } });
  await carts.createIndex({ userId: 1 }, { unique: true });
  console.log(JSON.stringify({ archivedOwnerlessCarts: invalid.length, remainingCarts: await carts.countDocuments(), indexes: await carts.indexes() }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
