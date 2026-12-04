import { emojis, fountainDefaults } from './config.js';
import { createContactShadows } from './contact-shadows.js';
import { launchParticle, stepParticle } from './particle-physics.js';

export function createEmojiFountainController(THREE, factory, surface, {
  collection = emojis, options = {}, random = Math.random,
} = {}) {
  const settings = { ...fountainDefaults, ...options };
  const root = new THREE.Group();
  root.name = 'emoji-fountain';
  root.visible = false;
  let totalWeight = 0;
  const choices = collection.filter((emoji) => emoji.enabled && emoji.weight > 0).map((emoji) => {
    totalWeight += emoji.weight;
    return { emoji, limit: totalWeight };
  });
  const active = [];
  const available = Array.from({ length: settings.maxActive }, () => {
    const model = factory.createSlot();
    model.visible = false;
    root.add(model);
    return { model, position: model.position, velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
  });
  const shadows = settings.contactShadows ? createContactShadows(THREE, surface, settings) : null;
  if (shadows) root.add(shadows.mesh);

  const period = settings.spawnRate > 0 ? 1 / settings.spawnRate : Infinity;
  let elapsed = 0;
  let emission = 0;
  let running = false;
  let disposed = false;

  function spawn() {
    if (!available.length || !choices.length) return;
    const draw = random() * totalWeight;
    let index = 0;
    while (draw >= choices[index].limit) index++;
    const { emoji } = choices[index];
    const particle = available.pop();
    const { model } = particle;
    factory.assign(model, emoji.id);
    particle.size = (settings.minSize + (settings.maxSize - settings.minSize) * random()) * emoji.scale;
    particle.radiusFactor = emoji.collisionRadius;
    particle.rotation = emoji.rotation;
    particle.age = 0;
    particle.fade = 1;
    launchParticle(particle, surface, settings, random);
    model.rotation.set((random() - 0.5) * 0.9, (random() - 0.5) * 0.9, random() * Math.PI * 2);
    model.visible = true;
    active.push(particle);
  }

  function retire(index) {
    const particle = active[index];
    particle.model.visible = false;
    active[index] = active.at(-1);
    active.pop();
    available.push(particle);
  }

  function integrate() {
    const { step } = settings;
    emission += step;
    if (emission + 1e-9 >= period) {
      const count = Math.floor((emission + 1e-9) / period);
      emission -= count * period;
      const capacity = Math.min(count, available.length);
      for (let i = 0; i < capacity; i++) spawn();
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const particle = active[i];
      particle.age += step;
      if (particle.age + 1e-9 >= settings.lifetime) {
        retire(i);
        continue;
      }
      const { model, spin } = particle;
      const fade = Math.min(1, (1 - particle.age / settings.lifetime) / settings.fadeFraction);
      const scale = particle.size * (settings.minimumScale + (1 - settings.minimumScale) * fade);
      model.scale.setScalar(scale);
      if (fade !== particle.fade) factory.setOpacity(model, fade);
      particle.fade = fade;
      stepParticle(particle, scale * particle.radiusFactor, surface, settings, step);
      model.rotation.x += spin.x * step;
      model.rotation.y += spin.y * step;
      model.rotation.z += spin.z * step;
    }
  }

  return {
    root,
    get activeCount() { return active.length; },
    setRunning(value) {
      if (disposed || running === value) return;
      running = value;
      root.visible = value;
      if (!value) elapsed = 0;
    },
    update(delta) {
      if (!running || !Number.isFinite(delta) || delta <= 0) return;
      elapsed += Math.min(delta, settings.maxDelta);
      while (elapsed + 1e-9 >= settings.step) {
        integrate();
        elapsed -= settings.step;
      }
      shadows?.update(active);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      root.visible = false;
      root.removeFromParent();
      root.clear();
      active.length = 0;
      available.length = 0;
      shadows?.dispose();
    },
  };
}
