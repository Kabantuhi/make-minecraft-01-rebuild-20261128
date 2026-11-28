// Dev probe: open one shot URL in the running Chrome and print game state and console errors.
import { spawn } from 'node:child_process';

const BASE = process.argv[2] ?? 'http://127.0.0.1:8080';
const query = process.argv[3] ?? '?shot=title';
const PORT = Number(process.env.CHROME_PORT ?? 9555);

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => socket.addEventListener('open', r, { once: true }));

let id = 0;
const pending = new Map();
const logs = [];
socket.addEventListener('message', (event) => {
  const m = JSON.parse(event.data);
  if (m.method === 'Runtime.consoleAPICalled' || m.method === 'Runtime.exceptionThrown') {
    logs.push(JSON.stringify(m.params).slice(0, 400));
  }
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  }
});
const send = (method, params = {}) => {
  const n = ++id;
  socket.send(JSON.stringify({ id: n, method, params }));
  return new Promise((res, rej) => pending.set(n, { resolve: res, reject: rej }));
};

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/index.html${query}` });
await new Promise((r) => setTimeout(r, 1800));
const result = await send('Runtime.evaluate', {
  expression: `(() => {
    const g = window.skyfall;
    if (!g) return { error: 'no game' };
    const cam = g.cameraPosition();
    return {
      state: g.state, demo: g.demo,
      player: g.player.pos, gravity: g.player.gravity, yaw: g.player.yaw, pitch: g.player.pitch,
      roll: g.roll, target: g.target,
      cam, camDist: Math.hypot(cam.x - g.player.pos.x, cam.y - g.player.pos.y, cam.z - g.player.pos.z),
      view: { w: g.renderer.width, h: g.renderer.height, focal: g.renderer.focal, dpr: g.renderer.dpr },
      crystalTotal: g.world.crystalTotal, surface: g.world.surface.length,
    };
  })()`,
  returnByValue: true,
});
console.log(JSON.stringify(result.result.value, null, 1));
console.log('logs:', logs);
socket.close();
