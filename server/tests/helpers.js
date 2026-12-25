import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

export const app = createApp();
let memoryServer;

// Uses a throwaway in-memory MongoDB, so tests never touch your real Atlas data.
// Set TEST_MONGODB_URI to use another test database instead.
export async function connectTestDb() {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri, { dbName: `it-test-${process.pid}` });
}

export async function clearTestDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function disconnectTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

// Registers a user and returns an Authorization header for them.
export async function registerUser(email = 'ayan@example.com') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'password123' });
  return { Authorization: `Bearer ${res.body.token}`, user: res.body.user };
}
