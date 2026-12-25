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
const successful = ['agent', 'safe_outputs'].map(name => ({ name, conclusion: 'success', run_attempt: 1 }));
const previous = { id: 9, head_branch: 'main', event: 'push', head_sha: sha };
const dispatched = { ...previous, event: 'workflow_dispatch', display_title: 'GetAd compliance 16' };
const manual = { eventName: 'workflow_dispatch', payload: { inputs: { pr: '16' } } };
const expected = (attempt = '1', revision = sha) =>
  [['attempt', attempt], ['revision', revision], ['number', '16']];

async function simulate({ pages = [[pr]], detail = { ...pr, merged: true }, runs = [],
  payload = {}, attempt = '1', ref = 'refs/heads/main', eventName = 'push', jobs = successful } = {}) {
  const outputs = [];
  let calls = 0;
  const github = {
    rest: {
      repos: { listPullRequestsAssociatedWithCommit: 'associated' },
      actions: { listWorkflowRuns: 'runs', listJobsForWorkflowRun: 'jobs' },
      pulls: { get: async args => {
        assert.equal(args.pull_number, pr.number);
        return { data: detail };
      } },
    },
    paginate: async (method, args) => {
      if (method === 'associated') {
        assert.equal(eventName, 'push');
        assert.equal(args.commit_sha, sha);
        return pages[calls++] ?? [];
      }
      if (method === 'jobs') {
        assert.equal(args.filter, 'all');
        assert.ok(runs.some(run => run.id === args.run_id));
        return jobs;
      }
      assert.equal(method, 'runs');
      assert.equal(args.workflow_id, 'spec-adr-compliance.lock.yml');
      return runs;
    },
  };
  const context = { repo, sha, ref, eventName, runId: 10, payload: { repository: base.repo,
    ...(eventName === 'push' && { after: sha }), ...payload } };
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
    assert.deepEqual(await simulate({ pages: [[fork, fork]], payload }), expected());
  });
}

test('Zakasnjena povezava z API in drugi PR na istem commitu', async () => {
  const other = { ...pr, number: 33, base: { ...base, ref: 'dev' } };
  assert.deepEqual(await simulate({ pages: [[], [other, pr]], runs: [{ ...previous, id: 10 }] }), expected());
});

test('Brez pregleda za neposreden push, napačno vejo, repozitorij ali nezdružen PR', async () => {
  for (const options of [
    { pages: [[]] }, { payload: { forced: true } },
    { payload: { created: true } }, { payload: { deleted: true } }, { payload: { after: 'other' } },
    { pages: [[{ ...pr, merged_at: null }, { ...pr, merge_commit_sha: 'other' },
      { ...pr, base: { ...base, repo: { id: 2 } } }, { ...pr, state: 'open' }]] },
  ]) assert.deepEqual(await simulate(options), []);
});

test('Ročni zagon uporabi zgodovinski SHA združitve, ne trenutnega main', async () => {
  const revision = 'b'.repeat(40);
  const detail = { ...pr, merged: true, merge_commit_sha: revision };
  assert.deepEqual(await simulate({ ...manual, detail, runs: [previous] }), expected('1', revision));
});

test('Zavrne drugo vejo, napačen dogodek, dodaten kontekst in neveljavne številke', async () => {
  for (const opts of [{ ref: 'refs/heads/dev' }, { eventName: 'pull_request_target' },
    { payload: { inputs: { pr: '16', aw_context: '{}' } } },
    ...['', '-1', '0', '016', '1.1', '16\n', '17; echo', '12345678901'].map(value =>
      ({ payload: { inputs: { pr: value } } }))]) {
    await assert.rejects(simulate({ ...manual, ...opts }), /Only main|positive PR/);
  }
});

test('Ročno sprejme samo preverjeno združitev v main istega repozitorija', async () => {
  for (const patch of [{ merged: false }, { state: 'open' }, { merged_at: null }, { number: 17 },
    { merge_commit_sha: 'HEAD' }, { base: { ...base, ref: 'dev' } }, { base: { ...base, repo: { id: 2 } } }]) {
    await assert.rejects(simulate({ ...manual, detail: { ...pr, merged: true, ...patch } }), /Inconsistent/);
  }
});

test('Po napaki ali preskoku je dovoljen nov poskus, tudi z istim ID zagona', async () => {
  for (const jobs of [[], [{ name: 'agent', conclusion: 'failure' }], [{ name: 'agent', conclusion: 'skipped' }],
    [successful[0], { ...successful[1], conclusion: 'failure' }],
    [successful[0], { ...successful[1], run_attempt: 2 }]]) {
    assert.deepEqual(await simulate({ attempt: '2', runs: [{ ...previous, id: 10 }], jobs }), expected('2'));
    assert.deepEqual(await simulate({ ...manual, runs: [previous], jobs }), expected());
  }
});

test('Uspeh prepreči ponovitev v obeh smereh in ponovni zagon istega ID', async () => {
  for (const opts of [manual, {}]) {
    for (const run of [previous, dispatched]) assert.deepEqual(await simulate({ ...opts, runs: [run] }), []);
    assert.deepEqual(await simulate({ ...opts, attempt: '2', runs: [{ ...previous, id: 10 }] }), []);
  }
  assert.deepEqual(await simulate({ runs: [{ ...dispatched, display_title: 'GetAd compliance 160' }] }), expected());
});

test('Nejasni ali neskladni metapodatki ustavijo pregled', async () => {
  await assert.rejects(simulate({ pages: [[pr, { ...pr, number: 17 }]] }), /Ambiguous/);
  await assert.rejects(simulate({ detail: { ...pr, merged: false } }), /Inconsistent/);
});
