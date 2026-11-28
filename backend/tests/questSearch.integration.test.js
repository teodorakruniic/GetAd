import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, dirname, resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
import questRoutes from '../src/routes/quests.js';

const databaseUrl = process.env.QUEST_SEARCH_TEST_DATABASE_URL;
const testDb = vi.hoisted(() => ({ client: null }));
vi.mock('../src/db.js', () => ({ default: { get quest() { return testDb.client.quest; } } }));
vi.mock('../src/middleware/auth.js', () => ({ requireAuth: () => (_req, _res, next) => next() }));

// Call the list handler directly to exercise Prisma without starting the application or loading dotenv.
const list = questRoutes.stack.find(({ route }) => route?.path === '/' && route.methods.get)
  .route.stack.at(-1).handle;

async function search(query) {
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await list({ query: { page: '1', ...query } }, res);
  expect(res.status).not.toHaveBeenCalled();
  return res.json.mock.lastCall[0];
}

it.skipIf(!databaseUrl)('matches literal substrings and combines filters in local PostgreSQL', async () => {
  const connection = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(connection.protocol)
    || connection.hostname !== '127.0.0.1' || connection.pathname !== '/getad_test'
    || connection.search || connection.hash) {
    throw new Error('Use a dedicated local PostgreSQL database named getad_test on 127.0.0.1.');
  }

  // Prisma 6 can read dotenv files at import time if its generated client points to one.
  const require = createRequire(import.meta.url);
  const clientRequire = createRequire(require.resolve('@prisma/client'));
  const generatedRequire = createRequire(clientRequire.resolve('.prisma/client/default'));
  const generatedPath = generatedRequire.resolve('./index.js');
  const generatedSource = await readFile(generatedPath, 'utf8');
  const envPaths = generatedSource.match(/"relativeEnvPaths":\s*({[^}]+})/)?.[1];
  if (!envPaths) throw new Error('Could not verify the generated Prisma client dotenv configuration.');
  for (const path of Object.values(JSON.parse(envPaths)).filter(Boolean)) {
    const resolvedPath = resolve(dirname(generatedPath), path);
    // Inspect directory entries without opening dotenv files.
    const names = await readdir(dirname(resolvedPath));
    if (names.some((name) => name.toLowerCase() === basename(resolvedPath).toLowerCase())) {
      throw new Error('Run this test in an isolated checkout without dotenv files.');
    }
  }
  const { PrismaClient } = await import('@prisma/client');
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  const rollback = new Error('Rollback test fixtures');
  try {
    await expect(client.$transaction(async (tx) => {
      testDb.client = tx;
      const marker = randomUUID();
      const company = await tx.company.create({
        data: {
          name: 'Testno podjetje',
          user: { create: {
            email: `${marker}@example.test`, display_name: 'Test', password_hash: 'unused', role: 'company',
          } },
        },
      });
      const defaults = {
        company_id: company.id, status: 'open', requirements: 'Test', reward_amount: 50,
        deadline: new Date('2099-10-21T23:59:59.999'),
      };
      const literalCases = [
        ['50%', '500'],
        ['oglas_a', 'oglasXa'],
        ['pot\\do', 'potdo'],
      ];
      const fixtures = [
        { title: `${marker} ČŠŽ poletje`, description: 'Opis' },
        { title: 'Naslov', description: `${marker} ČŠŽ pomlad`, reward_amount: 70 },
        { title: `${marker} ČŠŽ zima`, description: 'Opis', deadline: new Date('2099-10-22T00:00:00') },
        { title: `${marker} ČŠŽ osnutek`, description: 'Opis', status: 'draft' },
        { title: `${marker} ČŠŽ potekel`, description: 'Opis', deadline: new Date(0) },
        ...literalCases.flat().map((term) => ({ title: `${marker} ${term}`, description: 'Opis' })),
      ];
      const background = Array.from({ length: 500 }, (_, index) => ({
        title: `Testni oglas ${index + 1}`, description: 'Opis testnega oglasa', reward_amount: 10 + index,
      }));
      await tx.quest.createMany({ data: [...fixtures, ...background].map((fixture) => ({ ...defaults, ...fixture })) });

      const matched = await search({ q: ` ${marker} čšž ` });
      expect(matched.quests.map(({ title }) => title)).toEqual(expect.arrayContaining([
        fixtures[0].title, fixtures[1].title, fixtures[2].title,
      ]));
      expect(matched.total).toBe(3);
      for (const [literal] of literalCases) {
        const q = `${marker} ${literal}`;
        const result = await search({ q });
        expect(result.quests.map(({ title }) => title)).toEqual([q]);
      }
      const started = performance.now();
      const filtered = await search({
        q: `${marker} čšž`, minReward: '50', maxReward: '50', deadlineTo: '2099-10-21',
      });
      console.info(`Paginated quest search on ${fixtures.length + background.length} fixtures: ${(performance.now() - started).toFixed(1)} ms`);
      expect(filtered.quests.map(({ title }) => title)).toEqual([fixtures[0].title]);
      expect(await search({ q: `${marker} missing` })).toMatchObject({ total: 0, quests: [] });

      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(defaults.deadline);
        expect((await search({ q: `${marker} čšž poletje` })).total).toBe(1);
        vi.setSystemTime(defaults.deadline.getTime() + 1);
        expect((await search({ q: `${marker} čšž poletje` })).total).toBe(0);
      } finally {
        vi.useRealTimers();
      }
      throw rollback;
    }, { timeout: 10000 })).rejects.toBe(rollback);
  } finally {
    testDb.client = null;
    await client.$disconnect();
  }
}, 15000);
