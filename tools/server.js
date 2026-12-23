#!/usr/bin/env node
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { loadConfig } = require('./config');
const { createVisitCounter } = require('./db');
const { version } = require('../package.json');

function log(fields) {
  console.log(JSON.stringify({
    time: new Date().toISOString(),
    ...fields,
  }));
}

function createServer(config, visitCounter) {
  return http.createServer(async (req, res) => {
    const started = Date.now();

    res.on('finish', () => log({
      method: req.method,
      path: req.url,
      status: res.statusCode,
      ms: Date.now() - started,
    }));

    const { pathname } = new URL(req.url, 'http://localhost');

    if (pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        version,
        env: config.appEnv,
        served_by: os.hostname(),
      }));
      return;
    }

    if (pathname === '/visits') {
      try {
        const count = await visitCounter.increment();

        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({
          visits: count,
          served_by: os.hostname(),
        }));
      } catch (error) {
        log({ event: 'database_error', message: error.message });
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Database error' }));
      }
      return;
    }

    if (pathname === '/') {
      fs.readdir(config.siteDir, (err, names) => {
        if (err) {
          res.writeHead(500, { 'content-type': 'text/plain' });
          res.end('Server error\n');
          return;
        }

        const pages = names.filter((name) => name.endsWith('.html'));
        const links = pages.map((page) => `<p><a href="/${page}">${page}</a></p>`);
        sendHtml(res, links.join('\n'));
      });
      return;
    }

    const name = path.basename(pathname);

    fs.readFile(path.join(config.siteDir, name), (err, body) => {
      if (err || !name.endsWith('.html')) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found\n');
        return;
      }

      sendHtml(res, body);
    });
  });
}

function sendHtml(res, body) {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(body);
}

function start(config, visitCounter) {
  const server = createServer(config, visitCounter);

  server.listen(config.port, () => log({
    event: 'server_started',
    port: server.address().port,
    env: config.appEnv,
    startup_ms: Math.round(process.uptime() * 1000),
  }));

  return server;
}

function shutdown(server, signal, visitCounter) {
  log({ event: 'shutdown', signal });

  server.close(async () => {
    try {
      if (visitCounter) {
        await visitCounter.close();
      }

      log({ event: 'server_closed' });
    } catch (error) {
      log({ event: 'shutdown_error', message: error.message });
    }
  });
}

if (require.main === module) {
  async function main() {
    const config = loadConfig();
    const visitCounter = createVisitCounter(config.dbUrl);

    try {
      await visitCounter.check();

      const server = start(config, visitCounter);

      process.on('SIGTERM', () => shutdown(server, 'SIGTERM', visitCounter));
      process.on('SIGINT', () => shutdown(server, 'SIGINT', visitCounter));
    } catch (error) {
      console.error(error.message);
      await visitCounter.close();
      process.exit(1);
    }
  }

  main();
}

module.exports = { createServer, start, shutdown };
