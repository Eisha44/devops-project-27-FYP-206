const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

const { start, shutdown } = require('../tools/server');

const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab08-'));

fs.writeFileSync(
  path.join(siteDir, 'hello.html'),
  '<h1>Hello Test</h1>'
);

let visitCount = 0;

const visitCounter = {
  async increment() {
    visitCount += 1;
    return visitCount;
  },

  async close() {},
};

const server = start({
  port: 0,
  siteDir,
  appEnv: 'test',
}, visitCounter);


const listening = once(server, 'listening');

after(async () => {
  const closed = once(server, 'close');
  shutdown(server, 'TEST');
  await closed;
  fs.rmSync(siteDir, { recursive: true, force: true });
});

test('health endpoint returns application status', async () => {
  await listening;

  const response = await fetch(
    `http://localhost:${server.address().port}/health`
  );

  assert.strictEqual(response.status, 200);

  const data = await response.json();

  assert.strictEqual(data.status, 'ok');
  assert.strictEqual(data.env, 'test');
});

test('visits endpoint increments the visit counter', async () => {
  const response = await fetch(
    `http://localhost:${server.address().port}/visits`
  );

  assert.strictEqual(response.status, 200);

  const data = await response.json();

  assert.strictEqual(data.visits, 1);
  assert.ok(data.served_by);
});


test('serves an HTML page', async () => {
  const response = await fetch(
    `http://localhost:${server.address().port}/hello.html`
  );

  assert.strictEqual(response.status, 200);
  assert.match(await response.text(), /Hello Test/);
});

test('homepage lists available HTML pages', async () => {
  const response = await fetch(
    `http://localhost:${server.address().port}/`
  );

  assert.strictEqual(response.status, 200);
  assert.match(await response.text(), /hello.html/);
});

test('missing page returns 404', async () => {
  const response = await fetch(
    `http://localhost:${server.address().port}/missing.html`
  );

  assert.strictEqual(response.status, 404);
});

test('non-HTML path returns 404', async () => {
  const response = await fetch(
    `http://localhost:${server.address().port}/hello.txt`
  );

  assert.strictEqual(response.status, 404);
});
