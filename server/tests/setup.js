import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import {
  createRefreshSession,
  signAccessToken,
} from '../src/services/token.service.js';

let mongoServer;

export async function startTestDB() {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  return createApp();
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDB() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

export function extractRefreshCookie(res) {
  const setCookies = res.headers['set-cookie'];
  if (!setCookies) return null;
  const list = Array.isArray(setCookies) ? setCookies : [setCookies];
  return list.find((c) => c.startsWith('tl_refresh_token=')) || null;
}

/**
 * Helper for domain tests (jobs, profile, matching, pipeline, permissions)
 * that need an already-verified user session without repeating OTP flow.
 */
export async function createVerifiedUser({
  email,
  role,
  name = `${role} user`,
  password = 'Password123!',
}) {
  const safeEmail = email.endsWith('@gmail.com')
    ? email.toLowerCase()
    : `${email.split('@')[0].toLowerCase()}@gmail.com`;

  const passwordHash = await bcrypt.hash(password, 4);
  const userDoc = await User.create({
    name,
    email: safeEmail,
    passwordHash,
    role,
    isVerified: true,
    verifiedAt: new Date(),
  });
  const token = signAccessToken(userDoc);
  const { rawToken } = await createRefreshSession(userDoc._id);

  return {
    user: userDoc.toJSON(),
    token,
    refreshCookie: `tl_refresh_token=${rawToken}; Path=/api/auth; HttpOnly`,
  };
}
