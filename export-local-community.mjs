import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dest = path.join(__dirname, 'assets');

const items = [
  ['95:2216', 'local-community-post.png'],
  ['130:1295', 'local-community-business.png'],
  ['54:863', 'local-community-header.png'],
  ['47:617', 'local-community-nav.png'],
  ['68:936', 'local-community-switch.png'],
  ['74:1152', 'local-community-news.png'],
  ['68:1054', 'local-community-search.png'],
];

function request(method, body, sessionId) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (sessionId) headers['mcp-session-id'] = sessionId;

    const req = http.request(
      { hostname: '127.0.0.1', port: 3845, path: '/mcp', method, headers },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: data })
        );
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function parseSse(body) {
  const events = [];
  for (const line of body.split('\n')) {
    if (line.startsWith('data: ')) {
      try {
        events.push(JSON.parse(line.slice(6)));
      } catch {
        /* ignore */
      }
    }
  }
  return events;
}

function extractImage(events) {
  const textParts = [];
  for (const ev of events) {
    const content = ev.result?.content || ev.result?.structuredContent?.content;
    if (!content) continue;
    for (const part of content) {
      if (part.type === 'text') textParts.push(part.text);
      if (part.type === 'image' && part.data) {
        return { kind: 'base64', data: part.data };
      }
    }
  }
  const joined = textParts.join('\n');
  const urlMatch = joined.match(/https:\/\/www\.figma\.com\/api\/mcp\/asset\/[a-f0-9-]+/i);
  if (urlMatch) return { kind: 'url', data: urlMatch[0] };
  const b64Match = joined.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
  if (b64Match) return { kind: 'base64', data: b64Match[1] };
  return { kind: 'debug', data: joined.slice(0, 500) };
}

async function download(url) {
  const { default: https } = await import('https');
  const mod = url.startsWith('https') ? https : http;
  return new Promise((resolve, reject) => {
    mod.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location).then(resolve, reject);
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

const init = await request('POST', {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'local-community-export', version: '1.0' },
  },
});

const sessionId = init.headers['mcp-session-id'];
if (!sessionId) {
  console.error('No mcp-session-id — open Local Community Platform in Figma desktop');
  process.exit(1);
}

await request('POST', {
  jsonrpc: '2.0',
  method: 'notifications/initialized',
  params: {},
}, sessionId);

for (const [nodeId, file] of items) {
  const res = await request('POST', {
    jsonrpc: '2.0',
    id: nodeId,
    method: 'tools/call',
    params: {
      name: 'get_screenshot',
      arguments: { nodeId, maxDimension: 1600 },
    },
  }, sessionId);

  const events = parseSse(res.body);
  const image = extractImage(events);
  const out = path.join(dest, file);

  if (image.kind === 'base64') {
    fs.writeFileSync(out, Buffer.from(image.data, 'base64'));
    console.log(`OK ${file} (${fs.statSync(out).size})`);
  } else if (image.kind === 'url') {
    const buf = await download(image.data);
    fs.writeFileSync(out, buf);
    console.log(`OK ${file} url (${buf.length})`);
  } else {
    console.log(`FAIL ${file}`);
    console.log(image.data);
  }
}
