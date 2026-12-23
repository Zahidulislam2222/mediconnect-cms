const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');

test('container uses supported Node and a locked dependency install', () => {
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /^ARG NODE_IMAGE=node:22\.(19|[2-9]\d)\.\d+@sha256:[0-9a-f]{64}$/m);
  assert.match(dockerfile, /npm ci --no-audit --no-fund/);
  assert.doesNotMatch(dockerfile, /npm install -g|node:18/);
  assert.match(dockerfile, /USER node/);
  assert.match(dockerfile, /RUN chown node:node \/opt\/app/);
});

test('container sends only explicit source paths and excludes private material', () => {
  const rules = fs.readFileSync(path.join(root, '.dockerignore'), 'utf8').split(/\r?\n/).filter(row => row && !row.startsWith('#'));
  assert.equal(rules[0], '**');
  const allowed = rules.filter(rule => rule.startsWith('!'));
  assert.deepEqual(allowed, ['!package.json', '!package-lock.json', '!tsconfig.json', '!config/', '!config/**',
    '!src/', '!src/**', '!types/', '!types/**', '!database/', '!database/migrations/', '!database/migrations/**',
    '!scripts/', '!scripts/container-build.cjs', '!public/', '!public/robots.txt', '!favicon.png']);
  for (const rule of ['**/.env*', '**/*.db*', '**/*.sqlite*', '**/*.key', '**/*.pem', '**/CREDENTIALS.md', '**/memory/**']) {
    assert.ok(rules.includes(rule), `Missing exclusion: ${rule}`);
  }
});

test('build placeholders are explicitly fake and never runtime Docker environment', () => {
  const settings = require('../../config/container-build.json');
  for (const key of ['APP_KEYS', 'ADMIN_JWT_SECRET', 'API_TOKEN_SALT', 'TRANSFER_TOKEN_SALT', 'ENCRYPTION_KEY', 'JWT_SECRET']) {
    assert.ok(settings[key].startsWith('test-key'));
  }
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  assert.doesNotMatch(dockerfile, /(?:ARG|ENV)\s+(?:APP_KEYS|ADMIN_JWT_SECRET|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY)/);
});

test('the lockfile installs one copy of one Strapi release', () => {
  // npm can keep an old release at the top and nest the new one, which loads two
  // copies of the server types and of the admin's React contexts.
  const { dependencies, overrides } = require('../../package.json');
  const release = dependencies['@strapi/strapi'];
  const { packages } = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  const copies = {};
  for (const [location, { version }] of Object.entries(packages)) {
    const name = /node_modules\/(@strapi\/[^/]+)$/.exec(location)?.[1];
    if (name) (copies[name] ??= []).push(version);
  }
  assert.deepEqual(copies['@strapi/strapi'], [release]);
  for (const [name, versions] of Object.entries(copies)) assert.equal(versions.length, 1, `${name}: ${versions}`);
  for (const name of ['core', 'admin', 'types', 'database', 'upload', 'plugin-users-permissions', 'plugin-cloud']) {
    assert.deepEqual(copies[`@strapi/${name}`], [release], name);
  }
  // Strapi pins an older axios exactly; the override keeps every copy at the audited one.
  assert.equal(overrides.axios, '$axios');
  assert.deepEqual(Object.keys(packages).filter(location => location.endsWith('node_modules/axios')), ['node_modules/axios']);
});

test('the test workflow uses the image Node release and actions pinned to a commit', () => {
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/tests.yml'), 'utf8');
  const [, release] = /^ARG NODE_IMAGE=node:([\d.]+)@/m.exec(dockerfile);
  assert.deepEqual([...workflow.matchAll(/node-version:\s*(\S+)/g)].map(match => match[1]), [release]);
  // A tag such as v4 can be moved to other code; a commit hash cannot.
  const actions = [...workflow.matchAll(/uses:\s*(\S+)/g)].map(match => match[1]);
  assert.ok(actions.length > 0);
  for (const action of actions) assert.match(action, /@[0-9a-f]{40}$/);
});
