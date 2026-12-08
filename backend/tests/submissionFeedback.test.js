import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import prisma from '../src/db.js';
import { startFeedbackServer } from './helpers/feedbackHttp.js';

vi.mock('../src/db.js', () => ({
  default: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    quest: { updateMany: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    submission: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
  },
}));

const feedback = { comment: 'Zaseben komentar', created_at: '2026-12-08T10:15:00.000Z' };
const path = '/quests/8/submissions/41/feedback';
const query = vi.fn();
const create = vi.fn();
let server;

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', 'feedback-http-test-secret');
  server = await startFeedbackServer();
});

afterAll(async () => {
  await server?.close();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.resetAllMocks();
  const users = {
    1: { role: 'company' }, 2: { role: 'creator' }, 3: { role: 'admin' },
    4: { role: 'company' }, 5: { role: 'creator' }, 6: { role: 'company', is_blocked: true },
  };
  prisma.user.findUnique.mockImplementation(({ where: { id } }) => users[id] && { id, ...users[id] });
  prisma.$transaction.mockImplementation((work) => work({ $queryRaw: query, submissionFeedback: { create } }));
  query.mockResolvedValue([{ status: 'approved', quest_status: 'open', company_id: 12 }]);
  create.mockResolvedValue(feedback);
  prisma.quest.findUnique.mockResolvedValue({
    id: 8, status: 'open', company: { id: 12, user_id: 1 }, winner: { id: 41, title: 'Video' },
  });
});

function post(options = {}, url = path) {
  return server.request(url, { user: 1, method: 'POST', body: { comment: 'Živjo' }, ...options });
}

it.each(['open', 'judging', 'closed'])('writes once for an approved submission in %s', async (status) => {
  query.mockResolvedValue([{ status: 'approved', quest_status: status, company_id: 12 }]);
  const response = await post();
  expect(response.status).toBe(201);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ submission_id: 41, feedback });
  expect(query.mock.calls[0].slice(1)).toEqual([41, 8, 1]);
  expect(query.mock.calls[0][0].join('')).toContain('FOR UPDATE OF s');
  expect(create).toHaveBeenCalledWith({
    data: { submission_id: 41, author_company_id: 12, comment: 'Živjo' },
    select: { comment: true, created_at: true },
  });
  create.mockRejectedValue({ code: 'P2002' });
  const duplicate = await post();
  expect(duplicate.status).toBe(409);
  expect(await duplicate.text()).not.toContain(feedback.comment);
  for (const method of ['PUT', 'PATCH', 'DELETE']) {
    expect((await server.request(path, { method, user: 1 })).status).toBe(404);
  }
});

it.each([[undefined, 401], [2, 403], [3, 403], [6, 401], [99, 401]])(
  'denies an unauthorized POST by %s with %i', async (user, status) => {
    expect((await post({ user })).status).toBe(status);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  },
);

it('returns the same 404 for another company and a mismatched quest or submission', async () => {
  query.mockResolvedValue([]);
  const responses = await Promise.all([
    post({ user: 4 }), post({}, '/quests/9/submissions/41/feedback'), post({}, '/quests/8/submissions/42/feedback'),
  ]);
  expect(responses.map(({ status }) => status)).toEqual([404, 404, 404]);
  const bodies = await Promise.all(responses.map((response) => response.text()));
  expect(new Set(bodies).size).toBe(1);
  expect(create).not.toHaveBeenCalled();
});

it.each([
  ['pending', 'open'], ['rejected', 'open'], ['withdrawn', 'open'], ['approved', 'draft'], ['approved', 'in_review'],
])('rejects submission %s on a quest in %s', async (status, quest_status) => {
  query.mockResolvedValue([{ status, quest_status, company_id: 12 }]);
  expect((await post()).status).toBe(409);
  expect(create).not.toHaveBeenCalled();
});

it.each([
  ['', ''], ['whitespace', ' \r\n '], ['501 code points', '😀'.repeat(501)], ['NUL', 'x\0'],
  ['unpaired surrogate', '\ud800'], ['number', 9], ['null', null],
])('rejects a comment containing %s', async (_label, comment) => {
  expect((await post({ body: { comment } })).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
});

it.each([{}, [], { comment: 'x', author_company_id: 12 }])('rejects an invalid JSON shape %j', async (body) => {
  expect((await post({ body })).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
});

it.each(['0', '-1', '1e2', '2147483648', '41%0A'])('rejects invalid IDs %s', async (id) => {
  for (const url of [`/quests/${id}/submissions/41/feedback`, `/quests/8/submissions/${id}/feedback`]) {
    expect((await post({}, url)).status).toBe(400);
  }
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

it('normalizes line endings and counts Unicode code points without recomposing characters', async () => {
  const exact = '😀'.repeat(495) + '\nŽ\ne\u0301';
  for (const [input, expected] of [[' Ž ', 'Ž'], [`  ${exact.replace('\n', '\r\n').replace('Ž\n', 'Ž\r')} \n`, exact]]) {
    expect((await post({ body: { comment: input } })).status).toBe(201);
    expect(create.mock.lastCall[0].data.comment).toBe(expected);
  }
});

it.each([
  [{ raw: '{"comment": "private"' }, 400],
  [{ raw: JSON.stringify({ comment: 'private'.repeat(20000) }) }, 413],
  [{ raw: 'comment=private', type: 'application/x-www-form-urlencoded' }, 415],
])('returns a private JSON error for parser and content type failures (%#)', async (options, status) => {
  const response = await post(options);
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ error: expect.any(String) });
  expect(create).not.toHaveBeenCalled();
});

it('projects feedback only for the submission creator and the original company', async () => {
  const row = { id: 41, creator_id: 2, status: 'approved' };
  prisma.submission.findUnique.mockImplementation(({ where, include }) => {
    if (include?.quest) return { ...row, quest: { status: 'open' } };
    if (where.quest_id_creator_id?.creator_id === 2) return { ...row, feedback };
    return null;
  });
  prisma.submission.findMany.mockImplementation(({ include }) => [
    { ...row, ...(include.feedback && { feedback: { ...feedback, author_company_id: 12 } }) },
    { ...row, id: 42, ...(include.feedback && { feedback: { ...feedback, author_company_id: 99 } }) },
  ]);
  const ownList = await server.request('/quests/8/submissions', { user: 1 });
  expect(ownList.headers.get('cache-control')).toBe('private, no-store');
  expect(await ownList.json()).toEqual([{ ...row, feedback }, { ...row, id: 42, feedback: null }]);
  expect((await server.request('/quests/8/submissions', { user: 4 })).status).toBe(404);

  for (const [method, url, status, body] of [
    ['PUT', '/submissions/41', 'pending', { title: 'Nov', description: 'Opis', ai_tool: 'Test' }],
    ['POST', '/submissions/41/withdraw', 'withdrawn', {}],
  ]) {
    prisma.submission.update.mockResolvedValue({ ...row, status, feedback });
    const response = await server.request(url, { user: 2, method, body });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toMatchObject({ status, feedback });
    expect(prisma.submission.update.mock.lastCall[0].include.feedback.select).toEqual({ comment: true, created_at: true });
  }
  for (const user of [2, 3, 5]) {
    const response = await server.request('/quests/8', { user });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const data = await response.json();
    expect(data.winner).toEqual({ id: 41, title: 'Video' });
    expect(data.my_submission).toEqual(user === 2 ? { ...row, feedback } : null);
    expect(JSON.stringify(data).includes(feedback.comment)).toBe(user === 2);
  }
  for (const status of ['pending', 'approved', 'rejected']) {
    const moderation = await server.request(`/admin/submissions?status=${status}`, { user: 3 });
    expect(await moderation.json()).toEqual([row, { ...row, id: 42 }]);
  }
});
