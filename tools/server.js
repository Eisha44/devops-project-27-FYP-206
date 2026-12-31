#!/usr/bin/env node

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { loadConfig } = require('./config');
const { visitCounter } = require('./db');
const { Pool } = require('pg');
const { version } = require('../package.json');

function log(fields) {
  console.log(JSON.stringify({
    time: new Date().toISOString(),
    ...fields,
  }));
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function sendHtml(res, body) {
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
  });
  res.end(body);
}

function createServer(config, counter) {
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
      return sendJson(res, 200, {
        status: 'ok',
        version,
        env: config.appEnv,
        served_by: os.hostname(),
      });
    }

    if (pathname === '/visits') {
      if (!counter) {
        return sendJson(res, 503, {
          error: 'no database configured',
        });
      }

      try {
        const increment = counter.increment || counter.hit;
        const visits = await increment.call(counter);

        return sendJson(res, 200, {
          visits,
          served_by: os.hostname(),
        });
      } catch (error) {
        log({
          event: 'database_error',
          message: error.message,
        });

        return sendJson(res, 500, {
          error: 'Database error',
        });
      }
    }

    if (pathname === '/') {
      fs.readdir(config.siteDir, (err, names) => {
        if (err) {
          res.writeHead(500, {
            'content-type': 'text/plain',
          });
          res.end('Server error\n');
          return;
        }

        const pages = names.filter((name) => name.endsWith('.html'));
        const links = pages.map(
          (page) => `<p><a href="/${page}">${page}</a></p>`
        );

        sendHtml(res, links.join('\n'));
      });
      return;
    }

    const name = path.basename(pathname);

    fs.readFile(path.join(config.siteDir, name), (err, body) => {
      if (err || !name.endsWith('.html')) {
        res.writeHead(404, {
          'content-type': 'text/plain',
        });
        res.end('not found\n');
        return;
      }

      sendHtml(res, body);
    });
  });
}

function start(config, counter) {
  const server = createServer(config, counter);

  server.listen(config.port, () => log({
    event: 'server_started',
    port: server.address().port,
    env: config.appEnv,
    startup_ms: Math.round(process.uptime() * 1000),
  }));

  return server;
}

function shutdown(server, signal, counter) {
  log({ event: 'shutdown', signal });

  server.close(async () => {
    try {
      if (counter) {
        const close = counter.close || counter.end;
        await close.call(counter);
      }

      log({ event: 'server_closed' });
    } catch (error) {
      log({
        event: 'shutdown_error',
        message: error.message,
      });
    }
  });
}

if (require.main === module) {
  async function main() {
    const config = loadConfig();
    let counter = null;

    try {
      if (config.dbUrl) {
  const pool = new Pool({ connectionString: config.dbUrl });

  // Without this handler, losing an idle connection crashes the process.
  // The pool opens a new connection on the next query, so only log it.
  pool.on('error', (err) => log({
    msg: 'database connection lost',
    error: err.message
  }));

  counter = visitCounter(pool);
  await counter.init();
}

      const server = start(config, counter);

      process.on('SIGTERM', () => {
        shutdown(server, 'SIGTERM', counter);
      });

      process.on('SIGINT', () => {
        shutdown(server, 'SIGINT', counter);
      });
    } catch (error) {
      console.error(error.message);

      if (counter) {
        await counter.close();
      }

      process.exit(1);
    }
  }

  main();
}

module.exports = { createServer, start, shutdown };
