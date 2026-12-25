import { Router } from 'express';
import mongoose from 'mongoose';
import { Application, STATUSES } from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { HttpError } from '../middleware/errors.js';
import { toCsv, csvDate } from '../lib/csv.js';
import { applicationSchema, applicationUpdateSchema, listQuerySchema, SORTS } from '../schemas.js';

export const applicationsRouter = Router();

// Every route below needs a logged-in user.
applicationsRouter.use(requireAuth);

// Characters such as "." or "(" have special meanings in a regular expression.
// Escaping them makes a search for "C++" or "J.P. Morgan" match the text literally.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// MongoDB sorts a missing date before every real date, so a plain sort by deadline
// would list applications with no deadline first. This puts the nearest deadline first
// and applications without a deadline last.
async function findByDeadline(filter, skip, limit) {
  const withDeadline = { ...filter, deadline: { $ne: null } };
  const withoutDeadline = { ...filter, deadline: null }; // matches null and missing
  const datedCount = await Application.countDocuments(withDeadline);

  // The page starts in the dated part of the list...
  if (skip < datedCount) {
    const dated = await Application.find(withDeadline).sort({ deadline: 1, createdAt: -1 }).skip(skip).limit(limit);
    const room = limit - dated.length;
    if (room === 0) return dated;
    // ...and is topped up with undated applications if it runs past the end of them.
    const undated = await Application.find(withoutDeadline).sort({ createdAt: -1 }).limit(room);
    return [...dated, ...undated];
  }
  // The page starts after every dated application.
  return Application.find(withoutDeadline)
    .sort({ createdAt: -1 })
    .skip(skip - datedCount)
    .limit(limit);
}

// GET /api/applications?q=google&status=Interview&sort=deadline&page=1&limit=20
applicationsRouter.get('/', validate(listQuerySchema, 'query'), async (req, res) => {
  const { q, status, sort, page, limit } = req.valid.query;
  const filter = { user: req.userId };
  if (status) filter.status = status;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    sort === 'deadline'
      ? findByDeadline(filter, skip, limit)
      : Application.find(filter).sort(SORTS[sort]).skip(skip).limit(limit),
    Application.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/applications/stats: numbers for the dashboard
applicationsRouter.get('/stats', async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.userId);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const inSevenDays = new Date(startOfToday.getTime() + 8 * 24 * 60 * 60 * 1000);

  const [grouped, upcoming] = await Promise.all([
    Application.aggregate([{ $match: { user: userId } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.find({
      user: userId,
      status: { $nin: ['Rejected', 'Offer'] },
      deadline: { $gte: startOfToday, $lt: inSevenDays },
    })
      .sort({ deadline: 1 })
      .limit(10),
  ]);

  // Start every status at 0 so the dashboard always shows all six.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of grouped) byStatus[row._id] = row.count;
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

  res.json({ total, byStatus, upcoming });
});

// GET /api/applications/export: every one of the user's applications as a CSV file.
// Registered before "/:id" so "export" is not taken for an id.
applicationsRouter.get('/export', async (req, res) => {
  const applications = await Application.find({ user: req.userId }).sort({ createdAt: -1 });
  const rows = [
    ['Company', 'Role', 'Location', 'Status', 'Applied', 'Deadline', 'Stipend', 'Link'],
    ...applications.map((a) => [
      a.company,
      a.role,
      a.location,
      a.status,
      csvDate(a.appliedOn),
      csvDate(a.deadline),
      a.stipend,
      a.link,
    ]),
  ];
  const today = new Date().toISOString().slice(0, 10);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="applications-${today}.csv"`);
  res.send(toCsv(rows));
});

applicationsRouter.post('/', validate(applicationSchema), async (req, res) => {
  const application = await Application.create({ ...req.valid.body, user: req.userId });
  res.status(201).json(application);
});

// Looking up by id AND user means another user's id behaves exactly like a missing one (404).
async function findOwned(req) {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) throw new HttpError(404, 'Application not found');
  return application;
}

applicationsRouter.get('/:id', async (req, res) => {
  res.json(await findOwned(req));
});

applicationsRouter.patch('/:id', validate(applicationUpdateSchema), async (req, res) => {
  const application = await findOwned(req);
  application.set(req.valid.body);
  await application.save();
  res.json(application);
});

applicationsRouter.delete('/:id', async (req, res) => {
  const application = await findOwned(req);
  await application.deleteOne();
  res.status(204).end();
});
