export function attachVideoOverlay(anchor, video, targetAspect, signal) {
  const { THREE } = window.AFRAME;
  const geometry = new THREE.PlaneGeometry(1, 1 / targetAspect);
  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  anchor.setObject3D('video-overlay', mesh);

  function updateCrop() {
    if (!video.videoWidth || !video.videoHeight) return;
    const videoAspect = video.videoWidth / video.videoHeight;
    const x = Math.min(1, targetAspect / videoAspect);
    const y = Math.min(1, videoAspect / targetAspect);
    texture.repeat.set(x, y);
    texture.offset.set((1 - x) / 2, (1 - y) / 2);
    mesh.visible = video.readyState >= video.HAVE_CURRENT_DATA;
  }

  video.addEventListener('loadeddata', updateCrop, { signal });
  video.addEventListener('resize', updateCrop, { signal });
  video.addEventListener('error', () => { mesh.visible = false; }, { signal });
  updateCrop();

  return () => {
    anchor.removeObject3D('video-overlay');
    texture.dispose();
    material.dispose();
    geometry.dispose();
  };
}
