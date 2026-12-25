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

describe('export', () => {
  const HEADER = 'Company,Role,Location,Status,Applied,Deadline,Stipend,Link';
  const exportCsv = (auth) => request(app).get('/api/applications/export').set('Authorization', auth.Authorization);
  // The file starts with a byte order mark for Excel; drop it (if the text decoder kept it) to compare lines.
  const lines = (res) => res.text.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);

  it('requires a login', async () => {
    expect((await request(app).get('/api/applications/export')).status).toBe(401);
  });

  it('sends every application as a CSV download with the chosen columns', async () => {
    const auth = await registerUser();
    await create(auth, {
      company: 'Google',
      role: 'SWE Intern',
      location: 'Bengaluru',
      status: 'Interview',
      appliedOn: '2026-03-15',
      deadline: '2026-04-01',
      stipend: '₹80,000/month',
      link: 'https://careers.google.com/jobs/1',
      notes: 'not exported',
    });
    await create(auth, { company: 'Zoho', role: 'Developer Intern' });

    const res = await exportCsv(auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="applications-\d{4}-\d{2}-\d{2}\.csv"$/);

    const [header, ...rows] = lines(res);
    expect(header).toBe(HEADER);
    expect(rows).toHaveLength(2);
    expect(rows).toContain(
      'Google,SWE Intern,Bengaluru,Interview,2026-03-15,2026-04-01,"₹80,000/month",https://careers.google.com/jobs/1',
    );
    expect(rows).toContain('Zoho,Developer Intern,,Applied,,,,');
    expect(res.text).not.toContain('not exported');
  });

  it('starts the file with a UTF-8 byte order mark', async () => {
    const auth = await registerUser();
    const res = await exportCsv(auth)
      .buffer(true)
      .parse((stream, done) => {
        const chunks = [];
        stream.on('data', (c) => chunks.push(c));
        stream.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect([...res.body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  it("only includes the logged-in user's applications", async () => {
    const alice = await registerUser('alice@example.com');
    const bob = await registerUser('bob@example.com');
    await create(alice, { company: 'Acme', role: 'Intern' });

    const aliceRows = lines(await exportCsv(alice));
    expect(aliceRows).toHaveLength(2);
    expect(aliceRows[1]).toMatch(/^Acme,/);

    const bobRes = await exportCsv(bob);
    expect(bobRes.status).toBe(200);
    expect(lines(bobRes)).toEqual([HEADER]);
  });

  it('quotes commas, quotes and line breaks, and neutralises formulas', async () => {
    const auth = await registerUser();
    await create(auth, { company: 'Say "Hi", Inc', role: 'Line one\nLine two', location: '=HYPERLINK("x")', stipend: '-' });

    const body = (await exportCsv(auth)).text.replace(/^\uFEFF/, '');
    expect(body).toBe(`${HEADER}\r\n"Say ""Hi"", Inc","Line one\nLine two","'=HYPERLINK(""x"")",Applied,,,'-,\r\n`);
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
