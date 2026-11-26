import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const executable = process.env.CHROME_PATH || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const base = process.env.GAME_URL || 'http://localhost:8080';
const browser = spawn(executable, ['--no-sandbox', '--disable-gpu', '--remote-debugging-port=9223', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
let socket;
try {
  let targets;
  for (let attempt = 0; attempt < 60; attempt++) { try { targets = await (await fetch('http://127.0.0.1:9223/json')).json(); break; } catch { await delay(100); } }
  assert.ok(targets, 'Chrome debugging endpoint available');
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let sequence = 0; const pending = new Map(), errors = [], requests = [];
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) { const promise = pending.get(message.id); pending.delete(message.id); if (message.error) promise.reject(new Error(JSON.stringify(message.error))); else promise.resolve(message.result); }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(JSON.stringify(message.params.args));
    if (message.method === 'Network.loadingFailed') errors.push(message.params.errorText);
    if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
  });
  function command(method, params = {}) { return new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); }); }
  async function evaluate(expression) { const response = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text); return response.result.value; }
  async function ready() { for (let attempt = 0; attempt < 100; attempt++) { try { if (await evaluate('document.documentElement?.dataset.ready === "true" && !!window.canyonCourier')) return; } catch (error) { if (!/context|document|navigation/i.test(error.message)) throw error; } await delay(60); } throw new Error(`Game did not render: ${errors.join('; ')}`); }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  mkdirSync('.test-artifacts', { recursive: true });
  const hashes = {};
  for (let pass = 1; pass <= 2; pass++) {
    for (const shot of ['start', 'play', 'end']) {
      await command('Page.navigate', { url: `${base}/?shot=${shot}&seed=1` }); await delay(150); await ready(); await delay(100);
      const status = await evaluate('({mode:canyonCourier.state.mode,shot:canyonCourier.state.shot,frames:canyonCourier.frames,width:document.querySelector("canvas").width,height:document.querySelector("canvas").height})');
      assert.equal(status.shot, shot); assert.ok(status.frames > 0); assert.equal(status.width, 1280); assert.equal(status.height, 800);
      const capture = await command('Page.captureScreenshot', { format: 'png' });
      const bytes = Buffer.from(capture.data, 'base64'), hash = createHash('sha256').update(bytes).digest('hex');
      if (pass === 1) hashes[shot] = hash; else assert.equal(hash, hashes[shot], `${shot} screenshot is pixel-deterministic across fresh loads`);
      console.log(`PASS browser load ${pass}: ${shot} (${status.mode}), canvas ${status.width}x${status.height}, deterministic ${hash.slice(0, 12)}`);
    }
  }
  await command('Page.navigate', { url: `${base}/?seed=1` }); await delay(200); await ready();
  await evaluate('document.querySelector("[data-mission=delivery]").click(); document.getElementById("start-button").click()');
  assert.equal(await evaluate('canyonCourier.state.mission.kind'), 'delivery');
  assert.equal(await evaluate('canyonCourier.state.mode'), 'playing');
  async function key(code, type = 'keyDown') { await command('Input.dispatchKeyEvent', { type, code, key: code === 'ArrowUp' ? 'ArrowUp' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code }); }
  await key('KeyP'); await key('KeyP', 'keyUp'); assert.equal(await evaluate('canyonCourier.state.mode'), 'paused');
  const pausedTime = await evaluate('canyonCourier.state.mission.time'); await delay(150); assert.equal(await evaluate('canyonCourier.state.mission.time'), pausedTime);
  await key('KeyP'); await key('KeyP', 'keyUp'); assert.equal(await evaluate('canyonCourier.state.mode'), 'playing');
  await key('KeyC'); await key('KeyC', 'keyUp'); assert.equal(await evaluate('canyonCourier.state.camera'), 'cockpit'); await delay(150);
  const cockpit = await command('Page.captureScreenshot', { format: 'png' }); writeFileSync('.test-artifacts/cockpit.png', Buffer.from(cockpit.data, 'base64'));
  await key('KeyM'); await key('KeyM', 'keyUp'); assert.ok((await evaluate('document.getElementById("mute-button").textContent')).includes('OFF'));
  await evaluate('canyonCourier.state.plane.throttle = 0.5');
  await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaY: -120, deltaX: 0 }); await delay(200);
  assert.ok(await evaluate('canyonCourier.state.plane.throttle > 0.5'));
  await key('KeyR'); await key('KeyR', 'keyUp'); assert.equal(await evaluate('canyonCourier.state.plane.fuel > 99'), true);
  await evaluate('Object.assign(canyonCourier.state.plane,{x:200,y:400,z:2000,speed:55,grounded:false,throttle:.75,airborne:true});canyonCourier.state.camera="chase";canyonCourier.state.cameraReset=true');
  const before = await evaluate('canyonCourier.frames'); await delay(1000); const after = await evaluate('canyonCourier.frames');
  assert.ok(after - before > 5, 'animated gameplay makes progress');
  await key('ArrowUp'); await key('ArrowRight'); await delay(500); await key('ArrowUp', 'keyUp'); await key('ArrowRight', 'keyUp');
  assert.ok(await evaluate('canyonCourier.state.plane.pitch > .04 && canyonCourier.state.plane.roll > .15'));
  assert.ok(requests.every(url => url.startsWith(`${base}/`)), `No external requests: ${requests.filter(url => !url.startsWith(`${base}/`)).join(', ')}`);
  assert.deepEqual(errors, [], 'No browser console errors, JS exceptions or failed requests');
  console.log(`PASS keyboard pitch/bank, pause/resume, camera, mute, reset, mouse-wheel throttle, mission selection; ${after - before} animated FPS`);
  console.log(`PASS ${requests.length} requests, all game-local; zero console errors or JS exceptions across 7 page loads.`);
} finally { socket?.close(); browser.kill('SIGTERM'); }
