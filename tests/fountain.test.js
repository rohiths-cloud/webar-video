import assert from 'node:assert/strict';
import test from 'node:test';
import { fountainDefaults } from '../src/emoji/config.js';
import { launchParticle, stepParticle } from '../src/emoji/particle-physics.js';
import { createSimulatedSurface } from '../src/emoji/simulated-surface.js';

function vector(x, y, z) {
  return {
    x, y, z,
    set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
    multiplyScalar(value) { return this.set(this.x * value, this.y * value, this.z * value); },
  };
}

function particle(x = 0, y = 0, z = 0.3) {
  return { position: vector(x, y, z), velocity: vector(0, 0, 0), spin: vector(0, 0, 0),
    size: 0.1, radiusFactor: 0.5, rotation: 1, grounded: false };
}

const surface = createSimulatedSurface(3 / 4);
const radius = 0.05;
const settings = fountainDefaults;

test('surface uses centered target XY units, full extents, and configurable offset', () => {
  assert.equal(surface.targetWidth, 1);
  assert.equal(surface.targetHeight, 4 / 3);
  assert.equal(surface.width, 4);
  assert.equal(surface.height, 16 / 3);
  assert.equal(surface.z, 0);
  assert.ok(surface.videoZ > surface.z);
  const shifted = createSimulatedSurface(2, { widthMultiplier: 3, heightMultiplier: 2, offsetX: 1, offsetY: -2, offsetZ: 0.2 });
  assert.ok(shifted.contains(2.5, -1.5));
  assert.ok(!shifted.contains(2.501, -1.5));
  assert.ok(shifted.videoZ > shifted.z);
});

test('every launch edge clears the video and surface by its radius', () => {
  for (const choice of [0.1, 0.45, 0.8]) {
    const p = particle();
    const draws = [0.5, choice];
    launchParticle(p, surface, settings, () => draws.shift() ?? 0.5);
    const { x, y, z } = p.position;
    assert.ok(z - radius > surface.videoZ);
    assert.ok(Math.abs(x) - radius >= 0.5 || y - radius >= surface.targetHeight / 2);
    assert.ok(p.velocity.z > 0);
    assert.ok(x * p.velocity.x + y * p.velocity.y > 0);
  }
});

test('gravity acts along negative Z and bounces at the radius-adjusted surface', () => {
  const p = particle(0, 0, 0.065);
  p.velocity.set(0.4, 0, -1);
  p.spin.set(1, 2, 3);
  stepParticle(p, radius, surface, settings, 0.02);
  assert.equal(p.position.z, radius);
  assert.equal(p.velocity.z, (1 + settings.gravity * 0.02) * settings.restitution);
  assert.equal(p.velocity.x, 0.4 * (1 - settings.impactFriction));
  assert.equal(p.spin.z, 3 * (1 - settings.impactAngularDamping));
});

test('particles miss bounded surfaces and cannot snap up through them from below', () => {
  const p = particle(2.01, 0, 0.068);
  p.velocity.z = -1;
  stepParticle(p, radius, surface, settings, 0.02);
  assert.ok(p.position.z < radius && p.velocity.z < 0);
  p.velocity.x = -2;
  stepParticle(p, radius, surface, settings, 0.02);
  assert.ok(p.position.x < 2 && p.velocity.z < 0 && p.position.z < radius);
});

test('the swept collision uses the in-bounds point along the flight path', () => {
  const p = particle(1.94, 0, 0.06);
  p.velocity.set(4, 0, -1);
  stepParticle(p, radius, surface, settings, 0.02);
  assert.ok(p.position.x > 2 && p.velocity.z > 0);
});

test('settled particles shrink with the contact point fixed and slide to rest', () => {
  const p = particle(0, 0, radius);
  p.velocity.set(0.18, 0, -0.01);
  stepParticle(p, radius, surface, settings, settings.step);
  assert.equal(p.grounded, true);
  assert.ok(p.velocity.x > 0 && p.spin.y > 0);
  for (let i = 0; i < 300; i++) stepParticle(p, radius / 2, surface, settings, settings.step);
  assert.equal(p.position.z, radius / 2);
  assert.equal(p.velocity.x, 0);
  assert.equal(p.velocity.z, 0);
  p.position.x = 1.999;
  p.velocity.x = 0.3;
  stepParticle(p, radius / 2, surface, settings, settings.step);
  assert.equal(p.grounded, false);
  assert.ok(p.velocity.z < 0);
});
