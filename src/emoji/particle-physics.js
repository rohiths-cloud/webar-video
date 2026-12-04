export function launchParticle(particle, surface, settings, random) {
  const between = (min, max) => min + (max - min) * random();
  const { position, velocity, spin, size, radiusFactor } = particle;
  const radius = size * radiusFactor;
  const margin = radius + settings.spawnGap;
  const outward = between(...settings.launchOutward);
  const edge = Math.floor(random() * 3);
  const along = between(-settings.spawnEdgeSpan / 2, settings.spawnEdgeSpan / 2);
  const drift = between(-settings.launchAlongEdge, settings.launchAlongEdge);
  const normal = between(...settings.launchNormal);
  const z = Math.max(surface.z, surface.videoZ) + margin;

  if (edge === 0) {
    position.set(along * surface.targetWidth, surface.targetHeight / 2 + margin, z);
    velocity.set(drift, outward, normal);
  } else {
    const side = edge === 1 ? -1 : 1;
    position.set(side * (surface.targetWidth / 2 + margin), along * surface.targetHeight, z);
    velocity.set(side * outward, drift, normal);
  }
  spin.set(between(-1, 1), between(-1, 1), between(-1, 1))
    .multiplyScalar(settings.spinSpeed * particle.rotation);
  particle.grounded = false;
}

export function stepParticle(particle, radius, surface, settings, delta) {
  const { position, velocity, spin } = particle;
  const x = position.x;
  const y = position.y;
  const z = position.z;
  const wasGrounded = particle.grounded;
  const floor = surface.z + radius;
  position.x += velocity.x * delta;
  position.y += velocity.y * delta;

  if (particle.grounded && !surface.contains(position.x, position.y)) particle.grounded = false;
  if (!particle.grounded) {
    velocity.z -= settings.gravity * delta;
    position.z += velocity.z * delta;
    if (!wasGrounded && velocity.z < 0 && z >= floor - 1e-9 && position.z <= floor) {
      const fraction = Math.max(0, (z - floor) / (z - position.z));
      const hitX = x + (position.x - x) * fraction;
      const hitY = y + (position.y - y) * fraction;
      if (surface.contains(hitX, hitY)) {
        position.z = floor;
        velocity.z = -velocity.z * settings.restitution;
        velocity.x *= 1 - settings.impactFriction;
        velocity.y *= 1 - settings.impactFriction;
        spin.multiplyScalar(1 - settings.impactAngularDamping);
        particle.grounded = velocity.z < settings.restSpeed;
      }
    }
  }

  if (particle.grounded) {
    position.z = floor;
    velocity.z = 0;
    velocity.x *= Math.exp(-settings.slideFriction * delta);
    velocity.y *= Math.exp(-settings.slideFriction * delta);
    const roll = 1 - Math.exp(-settings.rollingAngularDamping * delta);
    spin.x += (-velocity.y / radius - spin.x) * roll;
    spin.y += (velocity.x / radius - spin.y) * roll;
    spin.z *= 1 - roll;
    if (Math.hypot(velocity.x, velocity.y) < settings.sleepSpeed) {
      velocity.x = 0;
      velocity.y = 0;
    }
  }
}
