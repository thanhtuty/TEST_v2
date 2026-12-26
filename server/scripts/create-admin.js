import 'dotenv/config';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import User from '../src/models/User.js';
import connectDatabase from '../src/config/database.js';
try {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length < 12 || password.length > 128) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters) in the environment');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  await connectDatabase();
  await User.createIndexes();
  if (await User.exists({ role: 'admin' })) throw new Error('An administrator already exists; refusing to create another bootstrap admin');
  await User.create({ fullName: 'Administrator', email, passwordHash: await argon2.hash(password), role: 'admin' });
  console.log('Administrator created. Remove ADMIN_PASSWORD from your environment.');
} catch (error) { console.error(error.code === 11000 ? 'Email already exists' : error.message); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
