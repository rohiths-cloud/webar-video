import { surfaceDefaults } from './config.js';

// The MindAR component normalizes the marker width to 1 and centers the
// attached geometry. Its image plane is local XY; +Z points out of the print.
export function createSimulatedSurface(targetAspect, options = {}) {
  const settings = { ...surfaceDefaults, ...options };
  const targetWidth = 1;
  const targetHeight = targetWidth / targetAspect;
  const width = targetWidth * settings.widthMultiplier;
  const height = targetHeight * settings.heightMultiplier;
  const { offsetX: x, offsetY: y, offsetZ: z } = settings;

  return {
    targetWidth, targetHeight, width, height, x, y, z,
    videoZ: Math.max(0, z) + settings.videoLift,
    contains(px, py) {
      return Math.abs(px - x) <= width / 2 && Math.abs(py - y) <= height / 2;
    },
  };
}

export function createSurfaceVisual(THREE, surface) {
  const geometry = new THREE.PlaneGeometry(surface.width, surface.height);
  const material = new THREE.MeshBasicMaterial({ color: 0x788493, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(surface.x, surface.y, surface.z);
  return { mesh, dispose() { geometry.dispose(); material.dispose(); } };
}
