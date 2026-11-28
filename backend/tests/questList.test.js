import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import prisma from '../src/db.js';
import questRoutes from '../src/routes/quests.js';

vi.mock('../src/db.js', () => ({
  default: {
    user: { findUnique: vi.fn() },
    quest: { findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    company: { findUnique: vi.fn() },
  },
}));

let server;
let baseUrl;
const testSecret = 'quest-list-test-secret';
const token = jwt.sign({ id: 1 }, testSecret);
const rows = Array.from({ length: 13 }, (_, index) => ({
  id: 13 - index,
  title: 'Testni quest',
  company: { name: 'Testno podjetje' },
  assets: [],
}));

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', testSecret);
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/quests', questRoutes);
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/quests`;
});

afterAll(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.resetAllMocks();
  prisma.user.findUnique.mockResolvedValue({ id: 1, role: 'creator' });
  prisma.quest.findMany.mockImplementation(async ({ skip = 0, take = rows.length }) =>
    rows.slice(skip, skip + take));
  prisma.quest.count.mockResolvedValue(rows.length);
});

function request(query = '', cookie = token) {
  return fetch(`${baseUrl}?${query}`, { headers: { cookie: cookie ? `token=${cookie}` : '' } });
}

it('keeps the legacy array and newest ordering for missing or blank search', async () => {
  const earliest = Date.now();
  for (const query of ['', 'q=+++']) {
    const response = await request(query);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(rows);
  }
  for (const [query] of prisma.quest.findMany.mock.calls) {
    expect(query).toEqual({
      where: { status: 'open', deadline: { gte: expect.any(Date) } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      include: { company: { select: { name: true } }, assets: { take: 1 } },
    });
    expect(query.where.deadline.gte.getTime()).toBeGreaterThanOrEqual(earliest);
  }
  expect(prisma.quest.count).not.toHaveBeenCalled();
});

it('combines both insensitive matches with inclusive filters and shares the criteria with count', async () => {
  const q = ' Živ%_\\ og ';
  const response = await request(new URLSearchParams({
    q, minReward: '0', maxReward: '150.25', deadlineTo: '2096-02-29', sort: 'reward_desc', page: '1',
  }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ page: 1, pageSize: 12, total: 13, totalPages: 2 });
  const [query] = prisma.quest.findMany.mock.lastCall;
  const match = { contains: 'Živ\\%\\_\\\\ og', mode: 'insensitive' };
  expect(query.where).toEqual({
    status: 'open',
    deadline: { gte: expect.any(Date), lte: new Date(2096, 1, 29, 23, 59, 59, 999) },
    reward_amount: { gte: 0, lte: 150.25 },
    OR: [{ title: match }, { description: match }],
  });
  expect(query.orderBy).toEqual([{ reward_amount: 'desc' }, { id: 'desc' }]);
  expect(prisma.quest.count.mock.lastCall[0].where).toBe(query.where);
});

it.each([
  [1, rows.slice(0, 12)], [2, rows.slice(12)], [3, []], [178_956_971, []],
])('returns page %i with at most 12 rows and stable deadline ordering', async (page, quests) => {
  const response = await request(`sort=deadline_asc&page=${page}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ quests, page, pageSize: 12, total: 13, totalPages: 2 });
  expect(prisma.quest.findMany).toHaveBeenCalledWith(expect.objectContaining({
    orderBy: [{ deadline: 'asc' }, { id: 'desc' }],
    skip: (page - 1) * 12,
    take: 12,
  }));
});

it('filters through the last millisecond of the same local day used to create a quest', async () => {
  const deadline = '2099-07-15';
  prisma.user.findUnique.mockResolvedValueOnce({ id: 1, role: 'company' });
  prisma.company.findUnique.mockResolvedValue({ id: 1 });
  prisma.quest.create.mockImplementation(async ({ data }) => data);

  const created = await fetch(baseUrl, {
    method: 'POST',
    headers: { cookie: `token=${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Quest', description: 'Opis', requirements: 'Zahteve', reward_amount: 50, deadline }),
  });
  expect(created.status).toBe(201);
  const savedDeadline = new Date((await created.json()).deadline);

  const listed = await request(`deadlineTo=${deadline}`);
  expect(listed.status).toBe(200);
  const cutoff = prisma.quest.findMany.mock.lastCall[0].where.deadline.lte;
  expect(cutoff.getTime()).toBe(savedDeadline.getTime() + 999);
  expect(cutoff.getTime() + 1).toBe(new Date(2099, 6, 16).getTime());
});

it('returns zero results and zero pages when combined criteria have no matches', async () => {
  prisma.quest.findMany.mockResolvedValue([]);
  prisma.quest.count.mockResolvedValue(0);
  const response = await request('q=missing&minReward=5&deadlineTo=2099-12-31&page=1');
  expect(await response.json()).toEqual({ quests: [], page: 1, pageSize: 12, total: 0, totalPages: 0 });
});

it.each([
  ...['q', 'minReward', 'maxReward', 'deadlineTo', 'sort', 'page'].map((key) => `${key}=1&${key}=2`),
  `q=${'x'.repeat(121)}`, 'deadlineTo=2099-02-29', 'deadlineTo=2099-2-03',
  'minReward=10&maxReward=9', 'maxReward=-1', 'minReward=', 'minReward=Infinity', 'maxReward=0x10',
  'page=0', 'page=1.5', 'page=1e2', 'page=178956972', 'page=9007199254740991', 'sort=toString', 'sort=unknown',
])('rejects invalid query %s before reading quests', async (query) => {
  const response = await request(query);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: expect.any(String) });
  expect(prisma.quest.findMany).not.toHaveBeenCalled();
  expect(prisma.quest.count).not.toHaveBeenCalled();
});

it('allows an administrator and rejects a company, blocked account, or guest', async () => {
  prisma.user.findUnique.mockResolvedValueOnce({ id: 1, role: 'admin' });
  expect((await request()).status).toBe(200);
  prisma.user.findUnique.mockResolvedValueOnce({ id: 1, role: 'company' });
  expect((await request()).status).toBe(403);
  prisma.user.findUnique.mockResolvedValueOnce({ id: 1, role: 'creator', is_blocked: true });
  expect((await request()).status).toBe(401);
  expect((await request('', null)).status).toBe(401);
  expect(prisma.quest.findMany).toHaveBeenCalledOnce();
});
