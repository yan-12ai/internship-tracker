import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { authRouter } from './routes/auth.js';
import { applicationsRouter } from './routes/applications.js';
import { notFound, errorHandler } from './middleware/errors.js';

// Builds the Express app without starting it, so the tests can use it directly.
export function createApp() {
  const app = express();

  app.use(helmet()); // sensible security headers
  app.use(cors({ origin: config.clientOrigin })); // only the React app may call the API from a browser
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRouter);
  app.use('/api/applications', applicationsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
