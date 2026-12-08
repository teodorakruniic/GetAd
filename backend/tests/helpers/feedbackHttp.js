import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import authRoutes from '../../src/routes/auth.js';
import adminRoutes from '../../src/routes/admin.js';
import questRoutes from '../../src/routes/quests.js';
import submissionRoutes from '../../src/routes/submissions.js';
import { closeExpiredQuests } from '../../src/middleware/closeExpired.js';
import { feedbackJsonError } from '../../src/submissionFeedback.js';

export async function startFeedbackServer() {
  const app = express();
  app.use(express.json(), cookieParser());
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', closeExpiredQuests, adminRoutes);
  app.use('/api/quests', closeExpiredQuests, questRoutes);
  app.use('/api/submissions', closeExpiredQuests, submissionRoutes);
  app.use(feedbackJsonError);

  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    listener.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return {
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
    request(path, { user, cookie, method = 'GET', body, raw, type = 'application/json' } = {}) {
      const headers = {};
      if (user) headers.cookie = `token=${jwt.sign({ id: user }, process.env.JWT_SECRET)}`;
      if (cookie) headers.cookie = cookie;
      if (body !== undefined || raw !== undefined) headers['Content-Type'] = type;
      return fetch(base + path, { method, headers, body: raw ?? JSON.stringify(body) });
    },
  };
}
