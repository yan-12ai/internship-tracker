import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app, connectTestDb, clearTestDb, disconnectTestDb, registerUser } from './helpers.js';

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

describe('auth', () => {
  it('registers a user and never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayan', email: 'Ayan@Example.com', password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('ayan@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser('dup@example.com');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'DUP@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it('returns field errors for a short password and a bad email', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'X', email: 'nope', password: '123' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('logs in with the right password and refuses a wrong one with the same message as an unknown email', async () => {
    await registerUser('login@example.com');
    const ok = await request(app).post('/api/auth/login').send({ email: 'login@example.com', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();

    const wrong = await request(app).post('/api/auth/login').send({ email: 'login@example.com', password: 'wrong-pass' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'x' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toBe(unknown.body.error);
  });

  it('returns the current user for a valid token and 401 without one', async () => {
    const auth = await registerUser('me@example.com');
    const me = await request(app).get('/api/auth/me').set('Authorization', auth.Authorization);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('me@example.com');

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-token')).status).toBe(401);
  });

  it('returns 400 for a body that is not valid JSON', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});
