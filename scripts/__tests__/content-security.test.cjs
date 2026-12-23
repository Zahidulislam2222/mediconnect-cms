const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const build = '../../local-tests/runtime-build/';
const defaults = require('../../src/config/runtime-defaults.json');
const enforce = require(path.join(path.dirname(require.resolve('@strapi/upload/package.json')), 'dist/server/utils/mime-validation.js')).enforceUploadSecurity;
const fake = {
  APP_KEYS: 'test-key-one,test-key-two', ADMIN_JWT_SECRET: 'test-key', API_TOKEN_SALT: 'test-key',
  TRANSFER_TOKEN_SALT: 'test-key', ENCRYPTION_KEY: 'test-key', JWT_SECRET: 'test-key',
};
const load = (name, values = {}) => require(`${build}config/${name}.js`).default({ env: key => ({ ...fake, ...values })[key] });
const middleware = (values, name) => load('middlewares', values).find(entry => entry?.name === name)?.config;

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const markup = Buffer.from('<!doctype html><script src="/uploads/x.js"></script>');
const accepted = async (originalFilename, mimetype, buffer, config) => {
  const strapi = { log: { warn() {}, error() {} }, config: { get: () => config.security } };
  return (await enforce([{ originalFilename, mimetype, buffer }], strapi)).validFiles.length === 1;
};

for (const provider of ['local', 'aws-s3']) test(`installed upload validation accepts only editorial images (${provider})`, async () => {
  const { config } = load('plugins', { CMS_UPLOAD_PROVIDER: provider, AWS_REGION: 'us-east-1', AWS_BUCKET: 'synthetic-bucket' }).upload;
  for (const [name, type] of [['a.png', 'image/png'], ['a.webp', 'image/webp'], ['a.jpg', 'image/jpeg'], ['a.gif', 'image/gif'], ['a.avif', 'image/avif']]) {
    assert.equal(await accepted(name, type, type === 'image/png' ? png : Buffer.from('synthetic'), config), true, name);
  }
  for (const [name, type, bytes] of [
    ['page.html', 'text/html', markup], ['page.htm', 'image/png', markup], ['page.xhtml', 'application/xhtml+xml', markup],
    ['vector.svg', 'image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')], ['code.js', 'application/javascript', Buffer.from('0')],
    ['shell.php', 'application/octet-stream', Buffer.from('<?php')], ['noext', 'text/html', markup], ['data.xml', 'text/xml', Buffer.from('<x/>')],
    // Real image bytes must not carry an active extension past content detection.
    ['polyglot.html', 'application/octet-stream', Buffer.concat([png, markup])], ['polyglot.html', '', Buffer.concat([png, markup])],
    ['polyglot.svg', 'application/octet-stream', png], ['polyglot.js', 'application/octet-stream', png],
  ]) assert.equal(await accepted(name, type, bytes, config), false, `${name} (${type})`);
});

test('one configured limit bounds the body parser and the upload plugin', () => {
  assert.equal(load('plugins').upload.config.sizeLimit, defaults.uploadMaxFileBytes);
  assert.equal(middleware({}, 'strapi::body').formidable.maxFileSize, defaults.uploadMaxFileBytes);
  assert.equal(load('plugins').upload.config.sharp.limitInputPixels, defaults.uploadMaxImagePixels);
  const values = { CMS_UPLOAD_MAX_FILE_BYTES: '2048', CMS_UPLOAD_MAX_IMAGE_PIXELS: '4096' };
  assert.equal(load('plugins', values).upload.config.sizeLimit, 2048);
  assert.equal(middleware(values, 'strapi::body').formidable.maxFileSize, 2048);
  assert.equal(load('plugins', values).upload.config.sharp.limitInputPixels, 4096);
  assert.throws(() => load('plugins', { CMS_UPLOAD_MAX_FILE_BYTES: '0' }));
  assert.throws(() => load('plugins', { CMS_UPLOAD_MAX_IMAGE_PIXELS: 'many' }));
});

test('cross-origin reads never carry admin cookies', () => {
  assert.equal(middleware({}, 'strapi::cors').credentials, false);
});

test('public and end-user requests read published documents only', async () => {
  const { publishedOnly } = require(`${build}src/security/content-access.js`);
  const contentType = { options: { draftAndPublish: true } };
  const run = async (strategy, action, params, type = contentType) => {
    const context = { action, contentType: type, params };
    assert.equal(await publishedOnly(() => strategy)(context, async () => 'next'), 'next');
    return context.params;
  };
  for (const action of ['findMany', 'findFirst', 'findOne', 'count']) {
    assert.equal((await run('users-permissions', action, { status: 'draft', locale: 'en' })).status, 'published', action);
    assert.equal((await run('users-permissions', action, {})).status, 'published', action);
    for (const trusted of ['api-token', 'admin', undefined]) assert.equal((await run(trusted, action, { status: 'draft' })).status, 'draft');
  }
  const original = { status: 'draft', locale: 'en' };
  assert.deepEqual(await run('users-permissions', 'findMany', original), { status: 'published', locale: 'en' });
  assert.equal(original.status, 'draft');
  assert.deepEqual(await run('users-permissions', 'update', { status: 'draft' }), { status: 'draft' });
  assert.deepEqual(await run('users-permissions', 'findMany', {}, { options: {} }), {});
});

test('a media file never lists the documents that use it, which may be drafts', () => {
  const { isPrivateAttribute } = require('@strapi/utils').contentTypes;
  const previous = global.strapi;
  global.strapi = { config: { get: (key, fallback) => key === 'api.responses.privateAttributes' ? load('api').responses?.privateAttributes ?? fallback : fallback } };
  try { assert.equal(isPrivateAttribute({ uid: 'plugin::upload.file', attributes: { related: { type: 'relation' } }, options: {} }, 'related'), true); }
  finally { global.strapi = previous; }
});

test('public account registration is closed without losing other settings', async () => {
  const { closeRegistration } = require(`${build}src/security/content-access.js`);
  const writes = [];
  const store = value => ({ get: async () => value, set: async entry => { writes.push(entry); } });
  await closeRegistration(store({ allow_register: true, unique_email: true, default_role: 'authenticated' }));
  assert.deepEqual(writes, [{ key: 'advanced', value: { allow_register: false, unique_email: true, default_role: 'authenticated' } }]);
  await closeRegistration(store({ allow_register: false }));
  assert.equal(writes.length, 1);
  await assert.rejects(closeRegistration(store(null)));
});

test('every stored file needs an image extension, whatever its content', async () => {
  // Strapi's deny list ignores names it cannot map to a type, such as "page.html." or "page.html ".
  const extend = require(`${build}src/extensions/upload/strapi-server.js`).default;
  const calls = [];
  const original = ({ strapi }) => ({
    async checkFileSize(file) { calls.push(['size', file.ext, Boolean(strapi)]); },
    async upload(file) { calls.push(['upload', file.ext]); },
    async replace(file) { await this.upload(file); },
  });
  const plugin = { services: { provider: original, file: 'untouched' } };
  assert.equal(extend(plugin), plugin);
  assert.equal(plugin.services.file, 'untouched');
  const strapi = { config: { get: key => key === 'plugin::upload' ? load('plugins').upload.config : undefined } };
  const provider = plugin.services.provider({ strapi });
  for (const ext of ['.png', '.PNG', '.jpg', '.jpeg', '.webp', '.gif', '.avif']) await provider.checkFileSize({ ext });
  assert.equal(calls.length, 7);
  for (const ext of ['.', '.html ', '.html', '.svg', '.svgz', '.mht', '.foo', '.undefined', '', undefined]) {
    await assert.rejects(provider.checkFileSize({ ext }), { name: 'ApplicationError' }, String(ext));
  }
  assert.equal(calls.length, 7);
  await provider.replace({ ext: '.png' }, { ext: '.png' });
  assert.deepEqual(calls.at(-1), ['upload', '.png']);
  assert.equal(calls.length, 8);
});

test('replacing keeps the old file name, so an old active file cannot be refilled', async () => {
  // Strapi checks the new file first and only then gives it the old file's extension.
  const extend = require(`${build}src/extensions/upload/strapi-server.js`).default;
  const stored = [];
  const original = () => ({
    async checkFileSize() {},
    async upload(file) { stored.push(file.ext); },
    async replace(file) { stored.push(file.ext); },
  });
  const plugin = extend({ services: { provider: original } });
  const provider = plugin.services.provider({ strapi: { config: { get: () => load('plugins').upload.config } } });
  for (const ext of ['.html', '.svg', '.js', '.']) {
    await assert.rejects(provider.replace({ ext }, { ext }), { name: 'ApplicationError' }, ext);
    await assert.rejects(provider.replace({ ext: '.png' }, { ext }), { name: 'ApplicationError' }, ext);
    await assert.rejects(provider.upload({ ext }), { name: 'ApplicationError' }, ext);
  }
  assert.deepEqual(stored, []);
  await provider.replace({ ext: '.webp' }, { ext: '.webp' });
  await provider.upload({ ext: '.webp' });
  assert.deepEqual(stored, ['.webp', '.webp']);
});

test('the application itself installs the draft filter and closes registration at start', async () => {
  const app = require(`${build}src/index.js`).default;
  const middlewares = [];
  let state;
  const writes = [];
  const strapi = {
    documents: { use: middleware => middlewares.push(middleware) },
    requestContext: { get: () => state && { state } },
    store: scope => {
      assert.deepEqual(scope, { type: 'plugin', name: 'users-permissions' });
      return { get: async () => ({ allow_register: true, unique_email: true }), set: async entry => { writes.push(entry); } };
    },
  };
  await app.register({ strapi });
  assert.equal(middlewares.length, 1);
  const read = async () => {
    const context = { action: 'findMany', contentType: { options: { draftAndPublish: true } }, params: { status: 'draft' } };
    await middlewares[0](context, async () => undefined);
    return context.params.status;
  };
  state = { auth: { strategy: { name: 'users-permissions' } } };
  assert.equal(await read(), 'published');
  state = { auth: { strategy: { name: 'api-token' } } };
  assert.equal(await read(), 'draft');
  state = undefined;
  assert.equal(await read(), 'draft');
  assert.deepEqual(writes, []);
  await app.bootstrap({ strapi });
  assert.deepEqual(writes, [{ key: 'advanced', value: { allow_register: false, unique_email: true } }]);
});
