import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, dirname, resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { startFeedbackServer } from './helpers/feedbackHttp.js';

const db = vi.hoisted(() => ({ client: null, creator: null, transact: null, update: null }));
vi.mock('../src/db.js', () => ({
  default: {
    get user() { return db.client.user; },
    get quest() { return db.client.quest; },
    get submission() {
      return {
        findUnique: db.creator.submission.findUnique,
        findMany: db.creator.submission.findMany,
        findFirst: db.creator.submission.findFirst,
        update: (args) => db.update(args),
      };
    },
    $transaction: (work) => db.transact(work),
  },
}));

const databaseUrl = process.env.SUBMISSION_FEEDBACK_TEST_DATABASE_URL;
const password = 'feedback-test-password';
const marker = randomUUID();
const editFields = { title: 'Posodobitev', description: 'Nov opis', ai_tool: 'Test' };
let company;
let creator;
let stranger;
let admin;
let server;
const questIds = [];
const userIds = [];

async function loadPrisma() {
  const url = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1'
    || url.pathname !== '/getad_test' || url.search || url.hash) {
    throw new Error('Use an isolated PostgreSQL database named getad_test on 127.0.0.1.');
  }
  const require = createRequire(import.meta.url);
  const clientRequire = createRequire(require.resolve('@prisma/client'));
  const generatedRequire = createRequire(clientRequire.resolve('.prisma/client/default'));
  const generatedPath = generatedRequire.resolve('./index.js');
  const source = await readFile(generatedPath, 'utf8');
  const paths = source.match(/"relativeEnvPaths":\s*({[^}]+})/)?.[1];
  if (!paths) throw new Error('Could not verify the Prisma client dotenv configuration.');
  for (const relativePath of Object.values(JSON.parse(paths)).filter(Boolean)) {
    const path = resolve(dirname(generatedPath), relativePath);
    const names = await readdir(dirname(path));
    if (names.some((name) => name.toLowerCase() === basename(path).toLowerCase())) {
      throw new Error('Run this test in an isolated checkout without dotenv files.');
    }
  }
  return (await import('@prisma/client')).PrismaClient;
}

function resetTransactions() {
  db.transact = (work) => db.client.$transaction(work);
  db.update = (args) => db.creator.submission.update(args);
}

async function fixture() {
  const quest = await db.client.quest.create({
    data: {
      company_id: company.company.id, title: marker, description: marker, requirements: 'Test',
      reward_amount: 50, status: 'open', deadline: new Date('2099-12-01T00:00:00Z'),
    },
  });
  questIds.push(quest.id);
  const submission = await db.client.submission.create({
    data: {
      quest_id: quest.id, creator_id: creator.id, ...editFields, status: 'approved', video_path: 'test.mp4',
    },
  });
  return {
    quest, submission,
    detail: `/quests/${quest.id}`,
    feedback: `/quests/${quest.id}/submissions/${submission.id}/feedback`,
  };
}

function post(fixture, comment) {
  return server.request(fixture.feedback, { user: company.id, method: 'POST', body: { comment } });
}

async function login() {
  const response = await server.request('/auth/login', { method: 'POST', body: { email: creator.email, password } });
  expect(response.status).toBe(200);
  return response.headers.get('set-cookie').split(';')[0];
}

describe.skipIf(!databaseUrl)('submission feedback with local PostgreSQL', () => {
  beforeAll(async () => {
    const PrismaClient = await loadPrisma();
    db.client = new PrismaClient({ datasourceUrl: databaseUrl });
    db.creator = new PrismaClient({ datasourceUrl: databaseUrl });
    resetTransactions();
    vi.stubEnv('JWT_SECRET', 'feedback-postgres-test-secret');
    const password_hash = await bcrypt.hash(password, 4);
    async function user(role, name) {
      const record = await db.client.user.create({
        data: {
          role, display_name: name, email: `${marker}-${name}@example.test`, password_hash,
          company: role === 'company' ? { create: { name } } : undefined,
        },
        include: { company: true },
      });
      userIds.push(record.id);
      return record;
    }
    company = await user('company', 'company');
    creator = await user('creator', 'creator');
    stranger = await user('creator', 'stranger');
    admin = await user('admin', 'admin');
    server = await startFeedbackServer();
  });

  afterAll(async () => {
    try {
      await server?.close();
      if (questIds.length) {
        await db.client.quest.updateMany({ where: { id: { in: questIds } }, data: { winner_submission_id: null } });
        await db.client.submission.deleteMany({ where: { quest_id: { in: questIds } } });
        await db.client.quest.deleteMany({ where: { id: { in: questIds } } });
      }
      if (userIds.length) {
        await db.client.company.deleteMany({ where: { user_id: { in: userIds } } });
        await db.client.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } finally {
      await Promise.all([db.client?.$disconnect(), db.creator?.$disconnect()]);
      vi.unstubAllEnvs();
    }
  });

  it('keeps the original comment through withdrawal, fresh reads and renewed login', async () => {
    const item = await fixture();
    const privateText = `Živjo, ${marker}\n😀`;
    const response = await post(item, privateText);
    expect(response.status).toBe(201);
    const { feedback } = await response.json();
    expect(feedback).toEqual({ comment: privateText, created_at: expect.any(String) });

    const cookie = await login();
    const read = async (session) => (await server.request(item.detail, { cookie: session })).json();
    expect((await read(cookie)).my_submission).toMatchObject({ status: 'approved', feedback });
    const other = await server.request(item.detail, { user: stranger.id });
    expect(await other.json()).toMatchObject({ my_submission: null });
    const moderation = await server.request('/admin/submissions?status=approved', { user: admin.id });
    const rows = await moderation.json();
    expect(rows.find(({ id }) => id === item.submission.id)).not.toHaveProperty('feedback');
    expect(JSON.stringify(rows)).not.toContain(JSON.stringify(privateText));

    const withdrawn = await server.request(`/submissions/${item.submission.id}/withdraw`, { cookie, method: 'POST' });
    expect(await withdrawn.json()).toMatchObject({ status: 'withdrawn', feedback });
    expect((await read(cookie)).my_submission).toMatchObject({ status: 'withdrawn', feedback });
    const logout = await server.request('/auth/logout', { cookie, method: 'POST' });
    expect(logout.headers.get('set-cookie')).toMatch(/^token=;/);
    expect((await server.request(item.detail)).status).toBe(401);
    expect((await read(await login())).my_submission).toMatchObject({ status: 'withdrawn', feedback });
  });

  it('commits exactly one simultaneous POST, preserving the winning content', async () => {
    const item = await fixture();
    const results = await Promise.all([post(item, 'Prvi'), post(item, 'Drugi')]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    const { feedback } = await results.find(({ status }) => status === 201).json();
    const rows = await db.client.submissionFeedback.findMany({ where: { submission_id: item.submission.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].comment).toBe(feedback.comment);
  });

  it('omits historical feedback from moderation and winner responses', async () => {
    const item = await fixture();
    const privateText = `Zaseben odziv ${marker}`;
    expect((await post(item, privateText)).status).toBe(201);
    const submissionPath = `/submissions/${item.submission.id}`;
    const edit = () => server.request(submissionPath, { user: creator.id, method: 'PUT', body: editFields });
    const moderate = (action, body) => server.request(`/admin${submissionPath}/${action}`, {
      user: admin.id, method: 'POST', body,
    });
    async function expectPrivate(response) {
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(JSON.stringify(body)).not.toContain(privateText);
      expect(body).not.toHaveProperty('feedback');
      expect(body).not.toHaveProperty('author_company_id');
      return body;
    }

    expect((await edit()).status).toBe(200);
    expect(await expectPrivate(await moderate('approve'))).toMatchObject({ status: 'approved' });
    expect((await edit()).status).toBe(200);
    expect(await expectPrivate(await moderate('reject', { reason: 'Razlog testa' }))).toMatchObject({ status: 'rejected' });

    const winning = await fixture();
    expect((await post(winning, privateText)).status).toBe(201);
    await db.client.quest.update({ where: { id: winning.quest.id }, data: { status: 'judging' } });
    const selection = await server.request(`${winning.detail}/winner`, {
      user: company.id, method: 'POST', body: { submission_id: winning.submission.id },
    });
    expect(await expectPrivate(selection)).toMatchObject({ status: 'closed' });
    const details = await expectPrivate(await server.request(winning.detail, { user: admin.id }));
    expect(details.winner).toEqual({ id: winning.submission.id, title: editFields.title, creator: { display_name: 'creator' } });
  });

  it.each([
    ['edit', true], ['edit', false], ['withdraw', true], ['withdraw', false],
  ])('serializes feedback with %s (feedback first: %s)', async (action, feedbackFirst) => {
    const item = await fixture();
    const locked = Promise.withResolvers();
    const contender = Promise.withResolvers();
    const release = Promise.withResolvers();
    const change = () => action === 'edit'
      ? server.request(`/submissions/${item.submission.id}`, { user: creator.id, method: 'PUT', body: editFields })
      : server.request(`/submissions/${item.submission.id}/withdraw`, { user: creator.id, method: 'POST' });
    db.transact = (work) => db.client.$transaction(async (tx) => {
      if (!feedbackFirst) contender.resolve();
      const result = await work(tx);
      if (feedbackFirst) {
        locked.resolve();
        await release.promise;
      }
      return result;
    });
    db.update = (args) => db.creator.$transaction(async (tx) => {
      if (feedbackFirst) contender.resolve();
      const result = await tx.submission.update(args);
      if (!feedbackFirst) {
        locked.resolve();
        await release.promise;
      }
      return result;
    });

    const comment = 'Komentar med spremembo stanja';
    const first = feedbackFirst ? post(item, comment) : change();
    let second;
    try {
      await Promise.race([locked.promise, first.then((res) => { throw new Error(`First request ended early: ${res.status}`); })]);
      second = feedbackFirst ? change() : post(item, comment);
      await Promise.race([contender.promise, second.then((res) => { throw new Error(`Contender ended early: ${res.status}`); })]);
      release.resolve();
      const [postResponse, changeResponse] = await Promise.all(feedbackFirst ? [first, second] : [second, first]);
      expect(postResponse.status).toBe(feedbackFirst ? 201 : 409);
      expect(changeResponse.status).toBe(200);
      const expected = feedbackFirst ? (await postResponse.json()).feedback : null;
      expect((await changeResponse.json()).feedback).toEqual(expected);
      const detail = await server.request(item.detail, { user: creator.id });
      expect((await detail.json()).my_submission).toMatchObject({
        status: action === 'edit' ? 'pending' : 'withdrawn', feedback: expected,
      });
    } finally {
      release.resolve();
      await Promise.allSettled([first, second]);
      resetTransactions();
    }
  });
});
