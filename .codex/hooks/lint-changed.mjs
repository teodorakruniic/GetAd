import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = execFileSync(
    'git',
    ['rev-parse', '--show-toplevel'],
    { encoding: 'utf8' }
).trim();

const changed = execFileSync(
    'git',
    ['diff', '--name-only', 'HEAD'],
    { cwd: root, encoding: 'utf8' }
);

const untracked = execFileSync(
    'git',
    ['ls-files', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8' }
);

const files = [...new Set(
    `${changed}\n${untracked}`.split(/\r?\n/)
)];

let failed = false;

for (const project of ['frontend', 'backend']) {
    const targets = files
        .filter(file =>
            file.startsWith(`${project}/src/`) &&
            /\.(js|jsx|mjs)$/.test(file) &&
            existsSync(path.join(root, file))
        )
        .map(file => file.slice(project.length + 1));

    if (!targets.length) continue;

    const cwd = path.join(root, project);

    try {
        execFileSync(process.execPath, [
            'node_modules/eslint/bin/eslint.js',
            ...targets
        ], {
            cwd,
            stdio: 'inherit'
        });
    } catch {
        failed = true;
    }
}

process.exitCode = failed ? 1 : 0;