// Screenshot tool (dev only, not part of the game): drives headless Chrome over the DevTools
// protocol and saves a JPEG of each composed game state in shots.json.
// Usage: node tools/shoot.mjs [baseUrl]

import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:8080';
const PORT = Number(process.env.CHROME_PORT ?? 9333);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = '.tmp/chrome-shoot';
const WIDTH = 1280;
const HEIGHT = 800;

const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));

let chrome = null;
async function reachable() {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    return response.ok;
  } catch {
    return false;
  }
}

if (!(await reachable())) {
  rmSync(PROFILE, { recursive: true, force: true });
  chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${PORT}`,
      `--remote-allow-origins=*`,
      `--user-data-dir=${resolve(PROFILE)}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      `--window-size=${WIDTH},${HEIGHT}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endpoint(path) {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}${path}`);
      if (response.ok) return await response.json();
    } catch {
      // Chrome is still starting.
    }
    await sleep(250);
  }
  throw new Error('Chrome DevTools did not answer');
}

const targets = await endpoint('/json/list');
const page = targets.find((target) => target.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  }
});

function send(method, params = {}) {
  const id = ++nextId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: WIDTH,
  height: HEIGHT,
  deviceScaleFactor: 1,
  mobile: false,
});

mkdirSync('screenshots', { recursive: true });
for (const shot of shots) {
  await send('Page.navigate', { url: `${BASE}/${shot.path ?? 'index.html'}${shot.query}` });
  await sleep(shot.wait ?? 2200);
  const result = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  const buffer = Buffer.from(result.data, 'base64');
  writeFileSync(`screenshots/${shot.name}`, buffer);
  console.log(`${shot.name} ${Math.round(buffer.length / 1024)} KiB`);
}

socket.close();
if (chrome) {
  chrome.kill();
  await sleep(300);
}
