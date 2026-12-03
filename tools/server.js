#!/usr/bin/env node
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('./config');
const { version } = require('../package.json');

function log(fields) {
  console.log(JSON.stringify({
    time: new Date().toISOString(),
    ...fields,
  }));
}

function createServer(config) {
  return http.createServer((req, res) => {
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
      }));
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

function start(config) {
  const server = createServer(config);

  server.listen(config.port, () => log({
    event: 'server_started',
    port: server.address().port,
    env: config.appEnv,
    startup_ms: Math.round(process.uptime() * 1000),
  }));

  return server;
}

function shutdown(server, signal) {
  log({ event: 'shutdown', signal });

  server.close(() => {
    log({ event: 'server_closed' });
  });
}

if (require.main === module) {
  try {
    const config = loadConfig();
    const server = start(config);

    process.on('SIGTERM', () => shutdown(server, 'SIGTERM'));
    process.on('SIGINT', () => shutdown(server, 'SIGINT'));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { createServer, start, shutdown };
