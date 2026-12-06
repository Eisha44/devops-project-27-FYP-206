const { test } = require('node:test');
const assert = require('node:assert');
const { loadConfig } = require('../tools/config');

test('uses default configuration values', () => {
  assert.deepStrictEqual(loadConfig({}), {
    port: 3000,
    siteDir: 'out',
    appEnv: 'development',
  });
});

test('loads configuration from environment variables', () => {
  assert.deepStrictEqual(loadConfig({
    PORT: '8080',
    SITE_DIR: 'public',
    APP_ENV: 'production',
  }), {
    port: 8080,
    siteDir: 'public',
    appEnv: 'production',
  });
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
