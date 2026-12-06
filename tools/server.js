const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('./config');
const { version } = require('../package.json');

function log(event) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    ...event,
  }));
}

function createServer(config) {
  return http.createServer((req, res) => {
    const urlPath = new URL(req.url, 'http://localhost').pathname;

    if (urlPath === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        version,
        env: config.appEnv,
      }));
      log({ method: req.method, path: urlPath, status: 200 });
      return;
    }

    if (urlPath === '/') {
      const pages = fs.readdirSync(config.siteDir)
        .filter((file) => file.endsWith('.html'));

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        `<h1>Available pages</h1><ul>${pages.map(
          (file) => `<li><a href="/${file}">${file}</a></li>`
        ).join('')}</ul>`
      );
      log({ method: req.method, path: urlPath, status: 200 });
      return;
    }

    const filename = path.basename(urlPath);
    const filePath = path.join(config.siteDir, filename);

    if (urlPath.endsWith('.html') && fs.existsSync(filePath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(filePath));
      log({ method: req.method, path: urlPath, status: 200 });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
    log({ method: req.method, path: urlPath, status: 404 });
  });
}

function start(config) {
  const server = createServer(config);

  server.listen(config.port, () => {
    log({
      event: 'server_started',
      port: server.address().port,
      env: config.appEnv,
    });
  });

  return server;
}

function shutdown(server, signal) {
  log({ event: 'shutdown', signal });

  server.close(() => {
    log({ event: 'server_closed' });
    process.exit(0);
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
