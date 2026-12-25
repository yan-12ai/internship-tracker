import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app, connectTestDb, clearTestDb, disconnectTestDb, registerUser } from './helpers.js';

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();

async function create(auth, body) {
  const res = await request(app).post('/api/applications').set('Authorization', auth.Authorization).send(body);
  expect(res.status).toBe(201);
  return res.body;
}

describe('applications', () => {
  it('requires a login', async () => {
    expect((await request(app).get('/api/applications')).status).toBe(401);
  });

  it('creates, reads, updates and deletes an application', async () => {
    const auth = await registerUser();
    const created = await create(auth, { company: 'Frigga Cloud', role: 'SDE Intern', status: 'Applied' });
    expect(created.company).toBe('Frigga Cloud');

    const got = await request(app).get(`/api/applications/${created._id}`).set('Authorization', auth.Authorization);
    expect(got.body.role).toBe('SDE Intern');

    const patched = await request(app)
      .patch(`/api/applications/${created._id}`)
      .set('Authorization', auth.Authorization)
      .send({ status: 'Interview', notes: 'Round 1 on Monday' });
    expect(patched.status).toBe(200);
    expect(patched.body.status).toBe('Interview');

    const del = await request(app).delete(`/api/applications/${created._id}`).set('Authorization', auth.Authorization);
    expect(del.status).toBe(204);
    const gone = await request(app).get(`/api/applications/${created._id}`).set('Authorization', auth.Authorization);
    expect(gone.status).toBe(404);
  });

  it('validates input and returns one message per field', async () => {
    const auth = await registerUser();
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', auth.Authorization)
      .send({ company: '', role: 'Intern', status: 'Maybe', link: 'not a link' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['company', 'status', 'link']));
  });

  it("never shows or changes another user's applications", async () => {
    const alice = await registerUser('alice@example.com');
    const bob = await registerUser('bob@example.com');
    const mine = await create(alice, { company: 'Acme', role: 'Intern' });

    const list = await request(app).get('/api/applications').set('Authorization', bob.Authorization);
    expect(list.body.total).toBe(0);
    for (const req of [
      request(app).get(`/api/applications/${mine._id}`),
      request(app).patch(`/api/applications/${mine._id}`).send({ status: 'Offer' }),
      request(app).delete(`/api/applications/${mine._id}`),
    ]) {
      expect((await req.set('Authorization', bob.Authorization)).status).toBe(404);
    }
  });

  it('returns 400 for an invalid id instead of crashing', async () => {
    const auth = await registerUser();
    const res = await request(app).get('/api/applications/not-an-id').set('Authorization', auth.Authorization);
    expect(res.status).toBe(400);
  });

  it('searches, filters, sorts and paginates', async () => {
    const auth = await registerUser();
    await create(auth, { company: 'Google', role: 'SWE Intern', status: 'Interview', deadline: daysFromNow(3) });
    await create(auth, { company: 'J.P. Morgan', role: 'Analyst Intern', status: 'Applied', deadline: daysFromNow(1) });
    await create(auth, { company: 'Zoho', role: 'Developer Intern', status: 'Rejected' });

    const get = (qs) => request(app).get(`/api/applications?${qs}`).set('Authorization', auth.Authorization);

    expect((await get('q=goo')).body.items.map((a) => a.company)).toEqual(['Google']);
    // A dot is matched literally, not as "any character".
    expect((await get('q=J.P.')).body.total).toBe(1);
    expect((await get('q=J%3FP')).body.total).toBe(0);
    expect((await get('status=Rejected')).body.items[0].company).toBe('Zoho');
    expect((await get('sort=deadline')).body.items[0].company).toBe('J.P. Morgan');

    const page = await get('limit=2&page=2&sort=company');
    expect(page.body.items.map((a) => a.company)).toEqual(['Zoho']);
    expect(page.body.pages).toBe(2);

    expect((await get('status=Unknown')).status).toBe(400);
  });

  it('builds dashboard stats with upcoming deadlines in the next 7 days', async () => {
    const auth = await registerUser();
    await create(auth, { company: 'Soon', role: 'Intern', status: 'Assessment', deadline: daysFromNow(2) });
    await create(auth, { company: 'Later', role: 'Intern', status: 'Applied', deadline: daysFromNow(20) });
    await create(auth, { company: 'Closed', role: 'Intern', status: 'Rejected', deadline: daysFromNow(1) });

    const res = await request(app).get('/api/applications/stats').set('Authorization', auth.Authorization);
    expect(res.body.total).toBe(3);
    expect(res.body.byStatus).toMatchObject({ Assessment: 1, Applied: 1, Rejected: 1, Offer: 0 });
    expect(res.body.upcoming.map((a) => a.company)).toEqual(['Soon']);
  });
});

describe('deadline sort across pages', () => {
  it('lists the nearest deadline first and applications without a deadline last, on every page', async () => {
    const auth = await registerUser();
    await create(auth, { company: 'NoDate1', role: 'Intern' });
    await create(auth, { company: 'Day5', role: 'Intern', deadline: daysFromNow(5) });
    await create(auth, { company: 'NoDate2', role: 'Intern' });
    await create(auth, { company: 'Day1', role: 'Intern', deadline: daysFromNow(1) });
    await create(auth, { company: 'Day3', role: 'Intern', deadline: daysFromNow(3) });

    const page = (n) =>
      request(app)
        .get(`/api/applications?sort=deadline&limit=2&page=${n}`)
        .set('Authorization', auth.Authorization)
        .then((r) => r.body.items.map((a) => a.company));

    expect(await page(1)).toEqual(['Day1', 'Day3']);
    expect(await page(2)).toEqual(['Day5', 'NoDate2']);
    expect(await page(3)).toEqual(['NoDate1']);
  });
});
