#!/usr/bin/env node
// Source (private repo): scripts/ci/classify-changes.mjs (trimmed)
// What: decides which CI jobs a change needs from its git diff.
// Why it's interesting: handles renames and deletions, and runs everything when it meets an unknown path.

import { execFileSync } from 'node:child_process';
// …

const SHA = /^[0-9a-f]{40}$/;
const ALL_ZERO_SHA = /^0{40}$/;

function starts(path, prefixes) {
  return prefixes.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

// …

export function classifyRecords(records, source = {}) {
  const result = emptyResult(source.reason ?? 'git_diff', source);
  result.jobs.heavy_db = source.fullCi === true;
  if (records.length === 0) {
    result.source.reason = 'no_changes';
    return result;
  }

  // …
  for (const record of records) {
    const path = record.path.replaceAll('\\', '/');
    result.files.push(path);
    if (isDocumentation(path)) continue;
    // …
    if (!recognized) result.classifications.unknown = true;
    // …
  }

  const c = result.classifications;
  c.docs_only = result.files.every(isDocumentation);
  if (c.unknown) {
    Object.assign(c, {
      backend: true,
      frontend: true,
      api_contract: true,
      database: true,
      docker_runtime: true,
      security: true,
      staging_deployment: true,
      workflow_tooling: true,
      docs_only: false,
    });
    backendGeneral = true;
    frontendGeneral = true;
    backendDocker.add('unknown');
    frontendDocker.add('unknown');
    result.source.reason = 'unknown_paths_fail_closed';
  }

  // …
  return result;
}

function git(args, options = {}) {
  return execFileSync('git', args, {
    encoding: options.encoding ?? 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    stdio: options.stdio ?? ['ignore', 'pipe', 'pipe'],
  });
}

function ensureCommit(sha) {
  if (!SHA.test(sha)) throw new Error('Commit inputs must be 40 lowercase hex characters');
  try {
    git(['cat-file', '-e', `${sha}^{commit}`]);
  } catch {
    git(['fetch', '--no-tags', '--depth=1', 'origin', sha], { stdio: 'inherit' });
    git(['cat-file', '-e', `${sha}^{commit}`]);
  }
}

function diffRecords(base, head) {
  ensureCommit(head);
  if (ALL_ZERO_SHA.test(base)) {
    return { all: true, records: [] };
  }
  ensureCommit(base);
  const raw = git(
    ['diff', '--name-status', '-z', '--find-renames', base, head],
    { encoding: 'buffer' },
  );
  const tokens = raw.toString('utf8').split('\0');
  if (tokens.at(-1) === '') tokens.pop();
  const records = [];
  for (let index = 0; index < tokens.length; ) {
    const status = tokens[index++];
    if (/^[RC]\d+$/.test(status)) {
      const previous = tokens[index++];
      const current = tokens[index++];
      if (previous === undefined || current === undefined)
        throw new Error('Malformed renamed-file diff');
      records.push({ path: previous, current: false });
      records.push({ path: current, current: true });
      continue;
    }
    if (!/^[ACDMTUXB]$/.test(status)) {
      throw new Error(`Unsupported Git diff status: ${status}`);
    }
    const path = tokens[index++];
    if (path === undefined) throw new Error('Malformed Git diff');
    records.push({ path, current: status !== 'D' });
  }
  return { all: false, records };
}
