const { test } = require('node:test');
const assert = require('node:assert');
const { loadConfig } = require('../tools/config');

test('uses default configuration values', () => {
  assert.deepStrictEqual(loadConfig({}), {
    port: 3000,
    siteDir: 'out',
    appEnv: 'development',
    dbUrl: undefined,
  });
});

test('loads configuration from environment variables', () => {
  assert.deepStrictEqual(loadConfig({
    PORT: '8080',
    SITE_DIR: 'public',
    APP_ENV: 'production',
    DB_URL: 'postgres://site:password@db:5432/site',
  }), {
    port: 8080,
    siteDir: 'public',
    appEnv: 'production',
    dbUrl: 'postgres://site:password@db:5432/site',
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
