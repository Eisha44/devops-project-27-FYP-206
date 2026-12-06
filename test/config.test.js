
const { test } = require('node:test');
const assert = require('node:assert');

const { loadConfig } = require('../tools/config');

test('uses default configuration values', () => {
  const config = loadConfig({});

  assert.strictEqual(config.port, 3000);
  assert.strictEqual(config.siteDir, 'out');
  assert.strictEqual(config.appEnv, 'development');
});

test('loads configuration from environment variables', () => {
  const config = loadConfig({
    PORT: '8080',
    SITE_DIR: 'public',
    APP_ENV: 'production',
  });

  assert.strictEqual(config.port, 8080);
  assert.strictEqual(config.siteDir, 'public');
  assert.strictEqual(config.appEnv, 'production');
});

test('rejects an invalid port', () => {
  assert.throws(
    () => loadConfig({ PORT: 'eighty' }),
    /PORT must be a whole number/
  );
});

test('rejects a port outside the valid range', () => {
  assert.throws(
    () => loadConfig({ PORT: '70000' }),
    /PORT must be a whole number/
  );
});
