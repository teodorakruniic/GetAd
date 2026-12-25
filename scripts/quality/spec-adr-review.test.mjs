import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const merge = '408d55f03266766e446972a8cbe6b22984df0f20';
const base = '36718dcea44a0934144d6a843d777235009c8287';
const report = readFileSync('docs/specs/006-spec-adr-compliance/review-pr-11.md', 'utf8');

test('PR #11 uses the actual first parent and merged tree', () => {
  const parents = git('rev-list', '--parents', '-n', '1', merge).split(' ');
  assert.equal(parents.length, 3);
  assert.equal(parents[1], base);
  assert.match(git('show', '-s', '--format=%s', merge), /^Merge pull request #11 /);
  assert.ok(report.includes(base) && report.includes(merge));
  const files = git('diff', '--name-only', '-M', base, merge).split('\n');
  assert.equal(files.length, 34);
  assert.ok(files.includes('.github/workflows/ci-cd.yml'));
});

test('References exist at merge time and cover the accepted ADRs and ACs', () => {
  const files = new Map();
  for (const [, path, first, last = first] of report.matchAll(/`([\w./-]+):(\d+)(?:-(\d+))?`/g)) {
    assert.match(path, /\.(md|js|jsx|ts|prisma|sql|deploy|yml)$/);
    assert.ok(!path.includes('..') && !path.includes('.env'));
    if (!files.has(path)) files.set(path, git('show', merge + ':' + path).split('\n'));
    const lines = files.get(path);
    assert.ok(+first >= 1 && +first <= +last && +last <= lines.length, path + ':' + last);
  }
  const adrs = git('ls-tree', '-r', '--name-only', merge, '--', 'docs/adr').split('\n');
  for (const path of adrs.filter(path => /\/\d{4}-/.test(path))) {
    assert.ok(files.get(path)?.includes('status: sprejeta'), path);
  }
  const spec = files.get('docs/specs/002-submission-feedback/spec.md');
  for (const line of spec.filter(line => line.startsWith('- AC-'))) {
    assert.ok(report.includes(line.slice(2, 7)), line);
  }
  assert.match(spec[41], /Brez sprememb.*CI\/CD/);
  assert.match(files.get('.github/workflows/ci-cd.yml')[75], /Build MCP server/);
  assert.doesNotMatch(git('show', base + ':.github/workflows/ci-cd.yml'), /Build MCP server/);
});

test('README invokes the local skill by its declared name', () => {
  const name = 'check-spec-adr-compliance';
  const path = '.agents/skills/' + name + '/SKILL.md';
  const skill = readFileSync(path, 'utf8');
  const readme = readFileSync('README.md', 'utf8');
  assert.ok(skill.split(/\r?\n/).includes('name: ' + name));
  assert.ok(readme.includes(path) && readme.includes('$' + name));
});
