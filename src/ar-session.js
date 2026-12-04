import { createMindarTracker } from './mindar-tracker.js';
import { attachVideoOverlay } from './video-overlay.js';
import { createEmojiFactory } from './emoji/emoji-factory.js';
import { createEmojiFountainController } from './emoji/fountain-controller.js';
import { createSimulatedSurface } from './emoji/simulated-surface.js';

const AFRAME_URL = 'https://aframe.io/releases/1.5.0/aframe.min.js';
const MINDAR_URL = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js';
const assetRoot = new URL(`${import.meta.env.BASE_URL}assets/`, document.baseURI);
const targetUrl = new URL('targets/target.mind', assetRoot);
const imageUrl = new URL('images/target.jpg', assetRoot);
const targetIndex = 0;

let libraries;
let scene;
let anchor;

function loadScript(src, module = false) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    if (module) script.type = 'module';
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      reject(new Error('Could not load the AR libraries. Check your internet connection and try again.'));
    };
    const timeout = setTimeout(fail, 20000);
    script.onload = () => {
      clearTimeout(timeout);
      resolve();
    };
    script.onerror = fail;
    document.head.append(script);
  });
}

function loadLibraries() {
  libraries ??= (async () => {
    if (!window.AFRAME) await loadScript(AFRAME_URL);
    if (!window.MINDAR?.IMAGE || !window.AFRAME.components['mindar-image-target']) {
      await loadScript(MINDAR_URL, true);
    }
  })().catch((error) => {
    libraries = undefined;
    throw error;
  });
  return libraries;
}

function waitForEvent(element, eventName, signal, timeoutMs) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const listeners = new AbortController();
    const options = { once: true, signal: listeners.signal };
    const timer = timeoutMs && setTimeout(() => finish(reject, new DOMException('Timed out', 'TimeoutError')), timeoutMs);
    const finish = (callback, value) => {
      clearTimeout(timer);
      listeners.abort();
      callback(value);
    };
    element.addEventListener(eventName, () => finish(resolve), options);
    element.addEventListener('error', () => finish(reject, new Error('Could not initialize the AR display.')), options);
    signal.addEventListener('abort', () => finish(reject, signal.reason), options);
  });
}

async function loadTarget(signal) {
  const download = new AbortController();
  const cancelDownload = () => download.abort();
  signal.addEventListener('abort', cancelDownload, { once: true });
  const timer = setTimeout(cancelDownload, 30000);

  async function loadBuffer() {
    try {
      const response = await fetch(targetUrl, { signal: download.signal });
      if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return null;
      return await response.arrayBuffer();
    } catch {
      signal.throwIfAborted();
      throw new Error('Could not download the AR target. Check your internet connection and try again.');
    }
  }

  const image = new Image();
  const imageReady = waitForEvent(image, 'load', download.signal, 30000).catch(() => {
    signal.throwIfAborted();
    throw new Error('Could not load assets/images/target.jpg. Check the file and your connection.');
  });
  image.src = imageUrl.href;
  try {
    const [buffer] = await Promise.all([loadBuffer(), imageReady]);
    if (!buffer) throw new Error('Could not load assets/targets/target.mind. Check that the file is present.');
    return { buffer, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancelDownload);
    cancelDownload();
    image.removeAttribute('src');
  }
}

function createScene(host) {
  scene = document.createElement('a-scene');
  scene.setAttribute('embedded', '');
  scene.setAttribute('xr-mode-ui', 'enabled: false');
  scene.setAttribute('loading-screen', 'enabled: false');
  scene.addEventListener('renderstart', pauseScene, { once: true });
  scene.setAttribute('device-orientation-permission-ui', 'enabled: false');
  scene.setAttribute('renderer', 'alpha: true; colorManagement: true; maxCanvasWidth: 1600; maxCanvasHeight: 1600');

  const camera = document.createElement('a-camera');
  camera.setAttribute('position', '0 0 0');
  camera.setAttribute('look-controls', 'enabled: false');
  camera.setAttribute('wasd-controls', 'enabled: false');

  anchor = document.createElement('a-entity');
  anchor.setAttribute('mindar-image-target', `targetIndex: ${targetIndex}`);
  scene.append(camera, anchor);
  host.append(scene);
}

function pauseScene() {
  scene?.pause();
  scene?.renderer?.setAnimationLoop(null);
}

function cameraError(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new Error('Camera access was denied. Allow camera access in your browser settings and try again.');
    case 'NotFoundError':
    case 'OverconstrainedError':
      return new Error('No usable camera was found. Connect or enable a camera and try again.');
    case 'NotReadableError':
    case 'AbortError':
      return new Error('Could not start the camera. Close other apps using it and try again.');
    default:
      return new Error('Could not access the camera.');
  }
}

export function createArSession(host, overlayVideo, onState) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let video;
  let stream;
  let tracker;
  let resizeObserver;
  let disposeOverlay;
  let surface;
  let factory;
  let fountain;
  let fountainAttempted = false;
  let tracked = false;
  let playbackState = 'idle';
  let lastFrame;

  const fountainCanRun = () => !signal.aborted && tracked && !document.hidden &&
    playbackState === 'playing' && !overlayVideo.paused && !overlayVideo.ended;

  function suspendFountain() {
    fountain?.setRunning(false);
    lastFrame = undefined;
  }

  function setPlaybackState(state) {
    playbackState = state;
    if (!fountainCanRun()) suspendFountain();
  }

  function setTrackingState(state) {
    tracked = state === 'detected';
    if (!tracked) suspendFountain();
    onState(state);
  }

  function renderFrame(time, frame) {
    if (signal.aborted) return;
    if (fountainCanRun()) {
      if (!fountainAttempted) {
        fountainAttempted = true;
        try {
          const { THREE } = window.AFRAME;
          factory = createEmojiFactory(THREE);
          fountain = createEmojiFountainController(THREE, factory, surface);
          fountain.root.add(new THREE.HemisphereLight(0xfff5e8, 0x7785a8, 0.95));
          const light = new THREE.DirectionalLight(0xfff0e2, 0.95);
          light.position.set(-0.7, 0.8, 1.5);
          fountain.root.add(light, light.target);
          anchor.setObject3D('emoji-fountain', fountain.root);
        } catch (error) {
          fountain?.dispose();
          fountain = undefined;
          factory?.dispose();
          factory = undefined;
          console.warn('Could not initialize the emoji fountain; continuing video playback.', error);
        }
      }
      if (fountain) {
        fountain.setRunning(true);
        if (lastFrame !== undefined) fountain.update((time - lastFrame) / 1000);
        lastFrame = time;
      }
    } else {
      suspendFountain();
    }
    scene.render(time, frame);
  }

  function stop() {
    if (signal.aborted) return;
    lifetime.abort();
    resizeObserver?.disconnect();
    if (fountain) {
      anchor.removeObject3D('emoji-fountain');
      fountain.dispose();
    }
    factory?.dispose();
    fountain = undefined;
    factory = undefined;
    disposeOverlay?.();
    stream?.getTracks().forEach((track) => track.stop());
    if (video) {
      video.pause();
      video.srcObject = null;
      video.remove();
    }
    tracker?.dispose();
    if (anchor?.object3D) anchor.object3D.visible = false;
    pauseScene();
  }

  async function start() {
    if (!window.isSecureContext) throw new Error('Camera access requires HTTPS or desktop localhost.');
    const probe = scene ? null : document.createElement('canvas').getContext('webgl2');
    if (!navigator.mediaDevices?.getUserMedia || !window.ResizeObserver || (!scene && !probe)) {
      probe?.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error('This browser or device does not support the camera and WebGL2 required for AR.');
    }

    probe?.getExtension('WEBGL_lose_context')?.loseContext();

    const [target] = await Promise.all([loadTarget(signal), loadLibraries()]);
    signal.throwIfAborted();
    const { Compiler } = window.MINDAR.IMAGE;
    let marker;
    try {
      [marker] = new Compiler().importData(target.buffer);
      if (!marker?.trackingData?.length || !marker?.matchingData?.length) throw new Error();
    } catch {
      throw new Error('target.mind is invalid or incompatible with MindAR 1.2.5.');
    }
    if (marker.targetImage?.width !== target.width || marker.targetImage?.height !== target.height) {
      throw new Error('target.mind and target.jpg have different dimensions. Use the matching image and compiled target.');
    }

    if (!scene) createScene(host);
    if (!scene.hasLoaded) {
      await waitForEvent(scene, 'loaded', signal, 15000);
    }
    const aspect = target.width / target.height;
    surface = createSimulatedSurface(aspect);
    disposeOverlay = attachVideoOverlay(anchor, overlayVideo, aspect, signal);
    anchor.getObject3D('video-overlay').position.z = surface.videoZ;
    const targetComponent = anchor.components['mindar-image-target'];
    targetComponent.setupMarker([target.width, target.height]);
    anchor.addEventListener('targetFound', () => setTrackingState('detected'), { signal });
    anchor.addEventListener('targetLost', () => setTrackingState('lost'), { signal });

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
    } catch (error) {
      throw cameraError(error);
    }
    if (signal.aborted) {
      stream.getTracks().forEach((track) => track.stop());
      signal.throwIfAborted();
    }

    const tracks = stream.getVideoTracks();
    for (const track of tracks) {
      track.addEventListener('ended', () => onState('error', 'The camera disconnected. Go back and try again.'), { signal });
    }
    if (document.hidden) {
      tracks.forEach((track) => { track.enabled = false; });
      await waitForEvent(document, 'visibilitychange', signal);
      tracks.forEach((track) => { track.enabled = true; });
    }

    video = document.createElement('video');
    video.className = 'ar-camera-feed';
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    host.prepend(video);
    const firstFrame = waitForEvent(video, 'loadeddata', AbortSignal.any([signal, AbortSignal.timeout(15000)]));
    video.srcObject = stream;
    await Promise.all([firstFrame, video.play()]);
    signal.throwIfAborted();

    let projection;
    let lastWidth;
    let lastHeight;
    const fitCamera = () => {
      const { clientWidth: width, clientHeight: height } = host;
      if (!width || !height || !projection || document.hidden) return;

      if (width !== lastWidth || height !== lastHeight) {
        lastWidth = width;
        lastHeight = height;
        scene.resize();
      }
      // Match the vertical field of view to the centered object-fit: cover camera feed.
      const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
      const camera = scene.camera;
      camera.fov = 2 * Math.atan(height / (projection[5] * video.videoHeight * scale)) * 180 / Math.PI;
      camera.aspect = width / height;
      camera.near = projection[14] / (projection[10] - 1);
      camera.far = projection[14] / (projection[10] + 1);
      camera.updateProjectionMatrix();
    };

    function syncCamera() {
      if (document.hidden || !video.videoWidth || !video.videoHeight) return;
      // MindAR uses the element dimensions as well as the controller's intrinsic input size.
      if (!tracker || video.width !== video.videoWidth || video.height !== video.videoHeight) {
        tracker?.dispose();
        anchor.object3D.visible = false;
        if (tracker) setTrackingState('scanning');
        video.width = video.videoWidth;
        video.height = video.videoHeight;
        tracker = createMindarTracker(video, target.buffer, targetIndex, (matrix) => {
          if (!signal.aborted && !document.hidden) targetComponent.updateWorldMatrix(matrix);
        });
        projection = tracker.projection;
        tracker.resume();
      }
      fitCamera();
    }

    function updateVisibility() {
      const visible = !document.hidden;
      tracks.forEach((track) => { track.enabled = visible; });
      if (!visible) {
        tracker?.suspend();
        anchor.object3D.visible = false;
        pauseScene();
        setTrackingState('suspended');
        return;
      }

      scene.play();
      scene.renderer.setAnimationLoop(renderFrame);
      setTrackingState('scanning');
      updateCamera();
      if (signal.aborted) return;
      tracker?.resume();
      if (video.paused) {
        video.play().catch(() => {
          if (!signal.aborted && !document.hidden) {
            onState('error', 'The camera could not resume. Go back and start AR again.');
          }
        });
      }
    }

    function updateCamera() {
      try {
        syncCamera();
      } catch (error) {
        console.error('Could not configure image tracking', error);
        onState('error', 'Image tracking could not start on this device. Go back and try again.');
      }
    }

    resizeObserver = new ResizeObserver(fitCamera);
    resizeObserver.observe(host);
    video.addEventListener('resize', updateCamera, { signal });
    scene.canvas.addEventListener('webglcontextlost', () => {
      onState('error', 'The AR display lost its graphics context. Go back and try again.');
    }, { signal });
    document.addEventListener('visibilitychange', updateVisibility, { signal });
    updateVisibility();
  }

  return { start, stop, setPlaybackState };
}
