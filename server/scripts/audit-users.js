import 'dotenv/config';
import mongoose from 'mongoose';
import connectDatabase from '../src/config/database.js';

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  await connectDatabase({ quiet: true, readOnly: true });
  const users = await mongoose.connection.collection('users').find({}, { projection: { _id: 1, email: 1, role: 1 } }).toArray();
  const groups = new Map();
  const invalid = [];
  for (const u of users) {
    if (typeof u.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email) || !['customer', 'admin'].includes(u.role)) invalid.push(String(u._id));
    const key = typeof u.email === 'string' ? u.email.trim().toLowerCase() : '';
    groups.set(key, [...(groups.get(key) ?? []), String(u._id)]);
  }
  const duplicates = [...groups.values()].filter(ids => ids.length > 1);
  console.log(JSON.stringify({ scanned: users.length, invalidUserIds: invalid, duplicateEmailUserIds: duplicates }, null, 2));
  if (invalid.length || duplicates.length) process.exitCode = 1;
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
