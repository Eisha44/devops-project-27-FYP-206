
const { test } = require('node:test');
const assert = require('node:assert');

const { createServer } = require('../tools/server');

test('server returns a healthy status', async () => {
  const server = createServer({
    port: 0,
    siteDir: 'out',
    appEnv: 'test',
  });

  await new Promise((resolve) => server.listen(0, resolve));

  const port = server.address().port;

  const response = await fetch(`http://localhost:${port}/health`);
  const data = await response.json();

  assert.strictEqual(response.status, 200);
  assert.strictEqual(data.status, 'ok');
  assert.strictEqual(data.env, 'test');
  assert.ok(data.version);

  await new Promise((resolve) => server.close(resolve));
});

test('server lists available HTML pages', async () => {
  const server = createServer({
    port: 0,
    siteDir: 'out',
    appEnv: 'test',
  });

  await new Promise((resolve) => server.listen(0, resolve));

  const port = server.address().port;
  const response = await fetch(`http://localhost:${port}/`);
  const html = await response.text();

  assert.strictEqual(response.status, 200);
  assert.match(html, /greeting\.html/);
  assert.match(html, /notes\.html/);

  await new Promise((resolve) => server.close(resolve));
});

test('server returns 404 for missing pages', async () => {
  const server = createServer({
    port: 0,
    siteDir: 'out',
    appEnv: 'test',
  });

  await new Promise((resolve) => server.listen(0, resolve));

  const port = server.address().port;
  const response = await fetch(`http://localhost:${port}/missing.html`);

  assert.strictEqual(response.status, 404);
  assert.strictEqual(await response.text(), 'Not Found');

  await new Promise((resolve) => server.close(resolve));
});
