import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Exercise the actual github-script step without contacting GitHub or running a checkout.
const lock = readFileSync('.github/workflows/spec-adr-compliance.lock.yml', 'utf8').replaceAll('\r\n', '\n');
const job = lock.split('\n  resolve:\n')[1].split('\n  safe_outputs:')[0];
const script = job.split('      - id: pr\n')[1].split('          script: |\n')[1];
const sha = 'a'.repeat(40);
const repo = { owner: 'example', repo: 'getad' };
const base = { ref: 'main', repo: { id: 1 } };
const pr = { number: 16, state: 'closed', merged_at: '2026-12-20T10:00:00Z', base, merge_commit_sha: sha };

async function simulate({ pages = [[pr]], detail = { ...pr, merged: true }, runs = [],
  payload = {}, attempt = '1', ref = 'refs/heads/main' } = {}) {
  const outputs = [];
  let calls = 0;
  const github = {
    rest: {
      repos: { listPullRequestsAssociatedWithCommit: 'associated' },
      actions: { listWorkflowRuns: 'runs' },
      pulls: { get: async args => {
        assert.equal(args.pull_number, pr.number);
        return { data: detail };
      } },
    },
    paginate: async (method, args) => {
      if (method === 'associated') {
        assert.equal(args.commit_sha, sha);
        return pages[calls++] ?? [];
      }
      assert.equal(method, 'runs');
      assert.equal(args.head_sha, sha);
      assert.equal(args.workflow_id, 'spec-adr-compliance.lock.yml');
      assert.equal(args.event, 'push');
      assert.equal(args.branch, 'main');
      return runs;
    },
  };
  const context = { repo, sha, ref, runId: 10, payload: { repository: base.repo, after: sha, ...payload } };
  const core = { info() {}, setFailed: assert.fail, setOutput: (key, value) => outputs.push([key, value]) };
  await runInNewContext('(async () => {\n' + script + '\n})()', {
    github, context, core, process: { env: { GITHUB_RUN_ATTEMPT: attempt } }, setTimeout: done => done(),
  });
  return outputs;
}

for (const [method, commits] of [['merge', ['b', sha]], ['squash', [sha]], ['rebase', ['b', 'c', sha]]]) {
  test(method + ' – en pregled končnega SHA tudi za fork', async () => {
    const fork = { ...pr, head: { repo: { id: 2 }, sha: 'd'.repeat(40) } };
    const payload = { commits: commits.map(id => ({ id, message: 'untrusted #77' })) };
    assert.deepEqual(await simulate({ pages: [[fork, fork]], payload }), [['number', '16']]);
  });
}

test('Zakasnjena povezava z API in drugi PR na istem commitu', async () => {
  const other = { ...pr, number: 33, base: { ...base, ref: 'dev' } };
  assert.deepEqual(await simulate({ pages: [[], [other, pr]], runs: [{ id: 10 }] }), [['number', '16']]);
});

test('Brez pregleda za neposreden push, napačno vejo, repozitorij ali nezdružen PR', async () => {
  for (const options of [
    { pages: [[]] }, { ref: 'refs/heads/dev' }, { payload: { forced: true } },
    { payload: { created: true } }, { payload: { deleted: true } }, { payload: { after: 'other' } },
    { pages: [[{ ...pr, merged_at: null }, { ...pr, merge_commit_sha: 'other' },
      { ...pr, base: { ...base, repo: { id: 2 } } }, { ...pr, state: 'open' }]] },
  ]) assert.deepEqual(await simulate(options), []);
});

test('Ponovljeni poskus in starejši zagon za isti SHA ne sprožita agenta', async () => {
  assert.deepEqual(await simulate({ attempt: '2' }), []);
  assert.deepEqual(await simulate({ runs: [{ id: 9 }] }), []);
});

test('Nejasni ali neskladni metapodatki ustavijo pregled', async () => {
  await assert.rejects(simulate({ pages: [[pr, { ...pr, number: 17 }]] }), /Ambiguous/);
  await assert.rejects(simulate({ detail: { ...pr, merged: false } }), /Inconsistent/);
});
