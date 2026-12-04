export function createContactShadows(THREE, surface, settings) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const strength = new THREE.InstancedBufferAttribute(new Float32Array(settings.maxActive), 1);
  geometry.setAttribute('strength', strength);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float strength;
      varying vec2 shadowUv;
      varying float shadowStrength;
      void main() {
        shadowUv = uv * 2.0 - 1.0;
        shadowStrength = strength;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 shadowUv;
      varying float shadowStrength;
      void main() {
        float fade = 1.0 - smoothstep(0.12, 1.0, length(shadowUv));
        gl_FragColor = vec4(0.10, 0.07, 0.06, fade * shadowStrength);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, settings.maxActive);
  mesh.name = 'emoji-contact-shadows';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  strength.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  const matrix = new THREE.Matrix4();

  return {
    mesh,
    update(active) {
      let count = 0;
      for (const particle of active) {
        const { x, y, z } = particle.position;
        const radius = particle.model.scale.x * particle.radiusFactor;
        const gap = Math.max(0, z - surface.z - radius);
        if (z < surface.z || gap >= settings.shadowRange || !surface.contains(x, y)) continue;
        const spread = radius * 1.32 + gap * 0.14;
        matrix.makeScale(spread, spread, 1);
        matrix.setPosition(x, y, surface.z + 0.0005);
        mesh.setMatrixAt(count, matrix);
        strength.setX(count, 0.22 * (1 - gap / settings.shadowRange) * particle.fade);
        count++;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      strength.needsUpdate = true;
    },
    dispose() { mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
