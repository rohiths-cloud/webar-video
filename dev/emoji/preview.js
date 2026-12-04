import { emojis, fountainDefaults } from '../../src/emoji/config.js';
import { createEmojiFactory } from '../../src/emoji/emoji-factory.js';
import { createEmojiFountainController } from '../../src/emoji/fountain-controller.js';
import { createSimulatedSurface, createSurfaceVisual } from '../../src/emoji/simulated-surface.js';

const runtime = 'https://aframe.io/releases/1.5.0/aframe.min.js';
const byId = (id) => document.getElementById(id);

async function start() {
  if (!import.meta.env.DEV) throw new Error('This preview requires the development server.');
  if (!window.AFRAME) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = runtime;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Could not load the pinned A-Frame runtime.'));
      document.head.append(script);
    });
  }
  const { THREE } = window.AFRAME;
  const viewport = byId('viewport');
  const select = byId('model');
  const name = byId('name');
  const stats = byId('stats');
  const surfaceLabel = byId('surface');
  const tuning = byId('tuning');
  const fountainButton = byId('fountain');
  const pauseButton = byId('pause');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0x7e889b);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  viewport.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 25);
  scene.add(new THREE.HemisphereLight(0xf1f6ff, 0x73686e, 1.9));
  const key = new THREE.DirectionalLight(0xfff1de, 2.25);
  key.position.set(2, 4, 3);
  const rim = new THREE.DirectionalLight(0xbdcbff, 1.4);
  rim.position.set(-2, 1, -3);
  scene.add(key, rim);
  const gallery = new THREE.Group();
  const simulation = new THREE.Group();
  scene.add(gallery, simulation);
  const factory = createEmojiFactory(THREE);
  const surface = createSimulatedSurface(3 / 4);
  const surfaceVisual = createSurfaceVisual(THREE, surface);
  simulation.add(surfaceVisual.mesh);
  const panelGeometry = new THREE.PlaneGeometry(surface.targetWidth, surface.targetHeight);
  const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x394658 });
  const panel = new THREE.Mesh(panelGeometry, panelMaterial);
  panel.position.z = surface.videoZ;
  simulation.add(panel);

  let model;
  let simulating = false;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let angle = 0;
  let previous;
  let raf;
  let shownCount = -1;
  let fountain;
  const settings = { ...fountainDefaults };

  function restartFountain() {
    fountain?.dispose();
    fountain = createEmojiFountainController(THREE, factory, surface, { options: settings });
    simulation.add(fountain.root);
    fountain.setRunning(true);
    shownCount = -1;
  }

  function resize() {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    camera.aspect = width / height;
    // Increase vertical field of view in portrait so both lobes stay in frame.
    camera.fov = Math.min(68, Math.max(34, 34 / camera.aspect));
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function showModel() {
    const emoji = emojis.find(({ id }) => id === select.value);
    if (model) gallery.remove(model);
    model = factory.create(emoji.id);
    gallery.add(model);
    angle = 0;
    const { triangles, draws } = factory.stats(emoji.id);
    name.textContent = emoji.name;
    stats.textContent = `${emoji.id} · ${triangles.toLocaleString()} triangles · ${draws} draw calls`;
  }

  function setMode(value) {
    simulating = value;
    gallery.visible = !value;
    simulation.visible = value;
    surfaceLabel.hidden = !value;
    tuning.hidden = !value;
    fountainButton.setAttribute('aria-pressed', value);
    if (value) {
      name.textContent = 'Fountain simulation';
      camera.position.set(0.4, -3.0, 3.4);
      camera.lookAt(0, 0.22, 0);
      restartFountain();
    } else {
      fountain?.dispose();
      fountain = undefined;
      camera.position.set(0, 0.08, 2.6);
      camera.lookAt(0, 0, 0);
      showModel();
    }
  }

  function render(now) {
    const delta = previous === undefined ? 0 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    if (simulating) {
      if (!paused) fountain.update(delta);
      if (shownCount !== fountain.activeCount) {
        shownCount = fountain.activeCount;
        stats.textContent = `${shownCount} / ${settings.maxActive} active · ${settings.spawnRate} per second`;
      }
    } else {
      if (!paused) angle += delta * 0.7;
      model.rotation.set(0.08 * Math.sin(angle), angle, 0.04 * Math.sin(angle));
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(render);
  }

  for (const { id, name: label } of emojis) select.add(new Option(label, id));
  for (const input of tuning.querySelectorAll('input')) {
    input.value = settings[input.name];
    input.addEventListener('change', () => {
      if (input.value && input.checkValidity()) {
        settings[input.name] = input.valueAsNumber;
        restartFountain();
      } else {
        input.value = settings[input.name];
      }
    });
  }
  select.addEventListener('change', () => setMode(false));
  fountainButton.addEventListener('click', () => setMode(!simulating));
  pauseButton.setAttribute('aria-pressed', paused);
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    pauseButton.setAttribute('aria-pressed', paused);
  });
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();
  setMode(false);
  raf = requestAnimationFrame(render);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    cancelAnimationFrame(raf);
    observer.disconnect();
    fountain?.dispose();
    gallery.clear();
    factory.dispose();
    surfaceVisual.dispose();
    panelGeometry.dispose();
    panelMaterial.dispose();
    renderer.dispose();
  });
}

start().catch((error) => { byId('error').textContent = error.message; });
