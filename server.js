'use strict';

const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const splitTrip = require('./web/split');
const { readFileSync, mkdirSync } = require('node:fs');
const { groupApi, readGroup, createGroup, updateGroup } = require('./groups.mjs');

function localGroups() {
  const { DatabaseSync } = require('node:sqlite');
  const directory = path.join(__dirname, '.data');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(directory, 'groups.sqlite'));
  db.exec(readFileSync(path.join(__dirname, 'drizzle/0000_groups.sql'), 'utf8'));
  return {
    get: key => db.prepare(readGroup).get(key),
    write(key, revision, body) {
      if (revision === 0) return db.prepare(createGroup).run(body, key).changes;
      return db.prepare(updateGroup).run(body, key, revision).changes;
    }
  };
}

// Only expose the public files that the page needs.
const files = new Map([
  ['/', 'text/html; charset=utf-8'],
  ['/app.js', 'text/javascript'],
  ['/ledger.js', 'text/javascript'],
  ['/forms.js', 'text/javascript'],
  ['/theme.js', 'text/javascript'],
  ['/review.js', 'text/javascript'],
  ['/assets/house.jpg', 'image/jpeg'],
  ['/assets/balloon.jpg', 'image/jpeg'],
  ['/map.js', 'text/javascript'],
  ['/assets/leaflet.js', 'text/javascript'],
  ['/assets/leaflet.css', 'text/css'],
  ['/icons.js', 'text/javascript'],
  ['/split.js', 'text/javascript'],
  ['/styles.css', 'text/css'],
  ['/assets/aegean.png', 'image/png'],
  ['/assets/dm-sans.ttf', 'font/ttf'],
  ['/assets/mark.svg', 'image/svg+xml']
]);

function log(level, message, fields) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
  console.log(line);
  if (!process.env.LOKI_URL) return;
  const values = [[String(Date.now()) + '000000', line]];
  fetch(process.env.LOKI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streams: [{ stream: { app: 'expensplit', level }, values }] }),
    signal: AbortSignal.timeout(3000)
  }).then(async response => {
    await response.text();
    if (!response.ok) console.error('Loki returned', response.status);
  }).catch(error => console.error('Loki unavailable', error.message));
}

function metrics(stats) {
  return [
    '# HELP expensplit_requests_total Split requests by outcome.',
    '# TYPE expensplit_requests_total counter',
    ...Object.entries(stats.requests).map(([outcome, count]) =>
      `expensplit_requests_total{outcome="${outcome}"} ${count}`),
    '# HELP expensplit_duration_seconds Processing time for the split API.',
    '# TYPE expensplit_duration_seconds summary',
    `expensplit_duration_seconds_sum ${stats.seconds}`,
    `expensplit_duration_seconds_count ${stats.count}`,
    ''
  ].join('\n');
}

async function readBody(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new RangeError('Request too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function createServer() {
  let groups;
  const stats = { requests: { success: 0, invalid: 0, error: 0 }, seconds: 0, count: 0 };
  return http.createServer(async (req, res) => {
    const route = req.url.split('?')[0];
    const send = (status, content) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(content));
    };
    if (route === '/api/group') {
      try {
        const body = req.method === 'PUT' ? await readBody(req, 1000000) : '';
        groups ??= localGroups();
        const [status, response] = await groupApi(req.method, new Headers(req.headers), body, groups);
        return send(status, response);
      } catch (error) {
        if (error instanceof RangeError) return send(413, {error: 'size'});
        log('error', 'Group sync failed', { code: error.code });
        return send(500, {error:'sync'});
      }
    }
    if (req.method === 'POST' && route === '/api/split') {
      const started = performance.now();
      try {
        const trip = JSON.parse(await readBody(req, 65536));
        const result = splitTrip(trip);
        stats.requests.success++;
        log('info', 'Trip calculated', { people: trip.people, expenses: trip.expenses.length });
        send(200, result);
      } catch (error) {
        if (error instanceof RangeError || error instanceof SyntaxError) {
          const message = error instanceof SyntaxError ? 'Malformed JSON.' : error.message;
          stats.requests.invalid++;
          log('warning', message, { route });
          send(400, { error: message });
        } else {
          stats.requests.error++;
          log('error', 'Calculation failed', { code: error.code, route });
          send(500, { error: 'Could not calculate the trip.' });
        }
      } finally {
        stats.count++;
        stats.seconds += (performance.now() - started) / 1000;
      }
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: 'Method not allowed.' });
    if (route === '/health') return send(200, { status: 'ok' });
    if (route === '/metrics') {
      res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
      res.end(metrics(stats));
      return;
    }
    if (!files.has(route)) return send(404, { error: 'Page not found.' });
    try {
      const file = route === '/' ? 'index.html' : route;
      const body = await readFile(path.join(__dirname, 'web', file));
      res.writeHead(200, { 'Content-Type': files.get(route), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
      res.end(body);
    } catch (error) {
      log('error', 'Could not serve file', { route, code: error.code });
      send(500, { error: 'File unavailable.' });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4010);
  const host = process.env.HOST || '127.0.0.1';
  createServer().listen(port, host, () => log('info', 'Expensplit ready', { host, port }));
}
module.exports = createServer;
