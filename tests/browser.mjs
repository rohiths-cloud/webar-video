import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
assert.ok(chromePath, 'Set CHROME_PATH to a Chromium browser executable.');
assert.ok(existsSync('dist/index.html'), 'Run the production build before the browser tests.');

const profile = mkdtempSync(join(tmpdir(), 'webar-fountain-test-'));
const prefix = '/webar-video/';
const openPort = async () => {
  const server = createServer().listen(0);
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
};
const devPort = await openPort();
const productionPort = await openPort();
const launchVite = (...args) => spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...args], {
  stdio: ['ignore', 'inherit', 'inherit'],
});
const dev = launchVite('--port', devPort, '--strictPort', '--bypass-lock');
const production = launchVite('preview', '--port', productionPort, '--strictPort', '--bypass-lock', '--base', prefix);
const chrome = spawn(chromePath, [
  '--headless', '--no-first-run', '--remote-debugging-port=0', '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader', '--window-size=1100,900', '--user-data-dir=' + profile, 'about:blank',
]);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(label, check, diagnostic = () => '') {
  for (let attempt = 0; attempt < 140; attempt++) {
    if (await check().catch(() => false)) return;
    await delay(200);
  }
  throw Error(`Timed out: ${label}. ${await diagnostic()}`);
}

let socket;
try {
  let tabs;
  await until('Chrome CDP', async () => {
    const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim();
    tabs = await (await fetch(`http://localhost:${port}/json/list`)).json();
    return tabs.length;
  });
  socket = new WebSocket(tabs[0].webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const requests = new Map();
  const errors = [];
  socket.addEventListener('message', ({ data }) => {
    const event = JSON.parse(data);
    if (event.method === 'Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.text);
    if (event.method === 'Log.entryAdded' && event.params.entry.level === 'error') {
      errors.push(`${event.params.entry.text} ${event.params.entry.url ?? ''}`.trim());
    }
    requests.get(event.id)?.(event);
    requests.delete(event.id);
  });
  function cdp(method, params = {}) {
    return new Promise((resolve) => {
      requests.set(++sequence, resolve);
      socket.send(JSON.stringify({ id: sequence, method, params }));
    });
  }
  async function evaluate(expression) {
    const { result } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  const waitFor = (label, expression) => until(label, () => evaluate(expression), () => evaluate(
    'document.querySelector("#ar-status, #error")?.textContent ?? document.title',
  ));
  async function navigate(url) {
    await cdp('Page.navigate', { url });
    await waitFor(url, `location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`);
  }
  async function click(selector) {
    const { x, y } = await evaluate(`(() => {
      const element = document.querySelector('${selector}');
      element.scrollIntoView({ block: 'center' });
      const bounds = element.getBoundingClientRect();
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    })()`);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
  }
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Log.enable');
  const devUrl = `http://localhost:${devPort}/dev/emoji/`;
  const productionUrl = `http://localhost:${productionPort}${prefix}`;
  await until('dev server', async () => (await fetch(devUrl)).ok);
  await until('production server', async () => (await fetch(productionUrl)).ok);
  await navigate(devUrl);
  await waitFor('gallery options', 'document.querySelector("#model").options.length === 12');

  const stats = await evaluate(`(async () => {
    const { emojis } = await import('/src/emoji/config.js');
    const { createEmojiFactory } = await import('/src/emoji/emoji-factory.js');
    const { createEmojiFountainController } = await import('/src/emoji/fountain-controller.js');
    const { createSimulatedSurface } = await import('/src/emoji/simulated-surface.js');
    const T = AFRAME.THREE;
    const expect = (ok, label) => { if (!ok) throw Error(label); };
    const ids = 'HEART_EYES CRYING_FACE HEALING_HEART WHITE_HEART HOLDING_BACK_TEARS PLEADING_FACE HEART_HANDS SMILING_WITH_HEARTS PINK_HEART RED_HEART TWO_HEARTS GROWING_HEART'.split(' ');
    expect(ids.join() === emojis.map(item => item.id).join(), 'approved IDs');
    expect(emojis.every(item => item.enabled && item.weight === 1), 'equal weights');
    const factory = createEmojiFactory(T);
    const geometries = new Set();
    let trims = [Infinity, 0, Infinity, 0];
    let bytes = 0;
    for (const id of ids) {
      const first = factory.create(id), second = factory.create(id);
      expect(new T.Box3().setFromObject(first).getSize(new T.Vector3()).z > .12, '3D depth ' + id);
      for (const [i, mesh] of first.children.entries()) {
        const geometry = mesh.geometry;
        expect(geometry === second.children[i].geometry && mesh.material === second.children[i].material, 'shared ' + id);
        geometries.add(geometry);
        bytes += geometry.index.array.byteLength + Object.values(geometry.attributes).reduce((total, attr) => total + attr.array.byteLength, 0);
      }
      factory.setOpacity(first, .3);
      expect(first.children[0].material.opacity < 1 && second.children[0].material.opacity === 1, 'isolated fade ' + id);
      const { triangles, draws } = factory.stats(id);
      trims = [Math.min(trims[0], triangles), Math.max(trims[1], triangles), Math.min(trims[2], draws), Math.max(trims[3], draws)];
    }
    const surface = createSimulatedSurface(3/4);
    let seed = 193;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const controller = createEmojiFountainController(T, factory, surface, {random, options:{contactShadows:false}});
    const slots = [...controller.root.children];
    const emitted = new Set();
    let peak = 0;
    let fading = false;
    controller.setRunning(true);
    for (let i = 0; i < 4000; i++) {
      controller.update(1/120);
      peak = Math.max(peak, controller.activeCount);
      for (const model of slots) {
        if (!model.visible) continue;
        emitted.add(model.name);
        fading ||= model.children[0].material.opacity < 1;
      }
    }
    expect(emitted.size === 12 && [...emitted].every(id => ids.includes(id)), 'seeded selection');
    expect(peak >= 19 && peak <= 20 && fading, 'lifetime and fade');
    expect(controller.root.children.every((model, i) => model === slots[i]), 'stable pool slots');
    let draw = .79;
    const weighted = createEmojiFountainController(T, factory, surface, {random:()=>draw, options:{spawnRate:40,contactShadows:false},
      collection: emojis.map((item,i)=>({...item, enabled:i<2, weight:i===0?4:1}))});
    weighted.setRunning(true);
    weighted.update(.025);
    draw = .81;
    weighted.update(.025);
    expect(weighted.root.children.some(m=>m.visible&&m.name===ids[0]) &&
      weighted.root.children.some(m=>m.visible&&m.name===ids[1]), 'weighted threshold');
    for (let i=0; i<100; i++) weighted.update(.1);
    expect(weighted.activeCount===25 && weighted.root.children.filter(m=>m.visible).every(m=>ids.slice(0,2).includes(m.name)), 'cap and disabled types');
    weighted.dispose();
    const options = { spawnRate: 20, lifetime: .20, maxActive: 6, contactShadows: false };
    const slow = createEmojiFountainController(T, factory, surface, { random: () => .5, options });
    const fast = createEmojiFountainController(T, factory, surface, { random: () => .5, options });
    slow.setRunning(true); fast.setRunning(true);
    slow.update(.1);
    const first = [...slow.root.children].reverse().find(m=>m.visible);
    for (let i=0;i<9;i++) slow.update(.1);
    for (let i=0;i<120;i++) fast.update(1/120);
    expect(slow.root.children.every((m,i)=>m.visible===fast.root.children[i].visible &&
      m.position.distanceTo(fast.root.children[i].position)<1e-8), 'fixed-step motion');
    expect(slow.activeCount < 6 && slow.root.children.includes(first), 'expiration recycles the slot');
    slow.dispose(); fast.dispose();
    controller.setRunning(false);
    const before = JSON.stringify(slots.map(model => model.position));
    controller.update(10);
    expect(!controller.root.visible && JSON.stringify(slots.map(model=>model.position)) === before, 'suspension');
    weighted.dispose(); controller.dispose();
    expect(controller.root.children.length === 0, 'controller cleanup');
    factory.dispose();
    return { revision: T.REVISION, geometries: geometries.size, bytes, trims, peak };
  })()`);
  await click('#fountain');
  await waitFor('preview emission', 'parseInt(document.querySelector("#stats").textContent, 10) > 0 && document.querySelector("#stats").textContent.includes("/ 25 active")');
  await evaluate(`(() => {
    const input = document.querySelector('[name="maxActive"]');
    input.value = 2;
    input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor('preview cap tuning', 'document.querySelector("#stats").textContent.startsWith("2 / 2")');
  console.log('Geometry, pooling, preview controls, and fixed-step browser tests passed.', stats);

  const fixture = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (location.pathname.startsWith('${prefix}')) {
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 480;
      const context = canvas.getContext('2d');
      const target = new Image();
      target.src = '${prefix}assets/images/target.jpg';
      window.showTarget = false;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.classList.contains('ar-overlay-source') && window.rejectOverlayOnce) {
          window.rejectOverlayOnce = false;
          return Promise.reject(new DOMException('Regression fixture', 'NotAllowedError'));
        }
        return play.call(this);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        if (window.denyCamera) throw new DOMException('Regression fixture', 'NotAllowedError');
        await target.decode();
        const stream = canvas.captureStream(24);
        const track = stream.getVideoTracks()[0];
        window.currentTrack = track;
        function draw() {
          if (track.readyState === 'ended') return;
          context.fillStyle = '#dedede';
          context.fillRect(0, 0, 640, 480);
          if (window.showTarget) context.drawImage(target, 181, 54, 278, 371);
          requestAnimationFrame(draw);
        }
        draw();
        return stream;
      };
      window.anchor = () => document.querySelector('[mindar-image-target]');
      window.effect = () => anchor()?.getObject3D('emoji-fountain');
      window.overlay = () => document.querySelector('video.ar-overlay-source');
      window.active = () => effect()?.children.filter(m => m.isGroup && m.visible) ?? [];
    }
  ` });
  assert.ok(fixture.result?.identifier, JSON.stringify(fixture));
  await navigate(productionUrl);
  assert.equal(await evaluate('typeof window.effect === "function"'), true, JSON.stringify(errors));
  assert.ok(!await evaluate('document.querySelector("#fountain")'));
  const state = (value) => `document.querySelector('#ar-view').dataset.state === '${value}'`;
  await click('#start-ar');
  await waitFor('scanning', state('scanning'));
  await evaluate('rejectOverlayOnce=true;showTarget=true');
  await waitFor('Tap to Play', `${state('detected')} && !document.querySelector("#play-video").hidden`);
  assert.equal(await evaluate('Boolean(effect())'), false);
  await click('#play-video');
  await waitFor('video and active particles', 'overlay().currentTime > .25 && effect()?.visible && active().length > 0');
  await waitFor('particle draw calls', 'anchor().sceneEl.renderer.info.render.calls > 1');
  assert.equal(await evaluate(`anchor().getObject3D('video-overlay').geometry.parameters.height`), 4 / 3);
  assert.equal(await evaluate(`anchor().getObject3D('video-overlay').position.z`), .001);
  assert.equal(await evaluate(`anchor().getObject3D('video-overlay').material.map.repeat.y`), .75);
  await evaluate(`(() => {
    window.firstEffect = effect();
    window.firstTrack = currentTrack;
    window.disposals = 0;
    active()[0].children[0].geometry.addEventListener('dispose', () => disposals++);
    effect().getObjectByName('emoji-contact-shadows').material.addEventListener('dispose', () => disposals++);
  })()`);
  await click('#mute-video');
  assert.equal(await evaluate('overlay().muted'), true);
  await click('#mute-video');
  assert.equal(await evaluate('overlay().muted'), false);
  await waitFor('after unmute', 'effect()?.visible && !overlay().paused');
  await evaluate('overlay().dispatchEvent(new Event("waiting"))');
  assert.equal(await evaluate('effect().visible'), false);
  await evaluate('overlay().dispatchEvent(new Event("playing"))');
  await waitFor('after buffering', 'effect() === firstEffect && effect().visible');
  await evaluate('showTarget=false');
  await waitFor('target lost', state('lost'));
  assert.equal(await evaluate('overlay().paused && !effect().visible'), true);
  const position = await evaluate('JSON.stringify(active().map(m=>m.position))');
  await delay(350);
  assert.equal(await evaluate('JSON.stringify(active().map(m=>m.position))'), position);
  await evaluate('showTarget=true');
  await waitFor('target recovered', `${state('detected')} && effect() === firstEffect && effect().visible`);
  await evaluate('overlay().currentTime=overlay().duration-.3');
  await waitFor('near end', 'overlay().currentTime > 10');
  await waitFor('clip looped', 'overlay().currentTime < 2 && effect() === firstEffect && effect().visible');
  await evaluate('Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"))');
  await waitFor('background suspend', `${state('suspended')} && !currentTrack.enabled && !effect().visible && overlay().paused`);
  await evaluate('delete document.hidden;document.dispatchEvent(new Event("visibilitychange"))');
  await waitFor('foreground recovery', `${state('detected')} && effect() === firstEffect && effect().visible`);
  await click('#back-ar');
  assert.equal(await evaluate('firstTrack.readyState==="ended" && !effect() && !overlay() && !firstEffect.parent && firstEffect.children.length===0 && disposals===2'), true);
  await click('#start-ar');
  await waitFor('fresh session', 'effect() && effect() !== firstEffect && effect().visible && active().length > 0');
  assert.equal(await evaluate('anchor().object3D.children.filter(m=>m.name==="emoji-fountain").length'), 1);
  await click('#back-ar');
  assert.equal(await evaluate('currentTrack.readyState==="ended" && !effect()'), true);
  await evaluate('window.denyCamera=true');
  await click('#start-ar');
  await waitFor('permission denial', `${state('error')} && document.querySelector("#ar-status").textContent.includes("denied")`);
  await click('#back-ar');
  const video = await fetch(new URL('assets/videos/video01.mp4', productionUrl), { headers: { range: 'bytes=0-127' } });
  assert.equal(video.status, 206);
  assert.equal(video.headers.get('content-type'), 'video/mp4');
  assert.equal((await video.arrayBuffer()).byteLength, 128);
  const excluded = await fetch(new URL('dev/emoji/preview.js', productionUrl), { headers: { accept: 'application/javascript' } });
  assert.equal(excluded.status, 404);
  assert.deepEqual(errors, []);
  console.log('Production-subpath Chrome regression passed with a simulated camera, including playback gates, loop, cleanup, restart and permission denial.');
} finally {
  socket?.close();
  chrome.kill();
  dev.kill();
  production.kill();
}
