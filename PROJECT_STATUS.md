# Project status

## Step 1 completed

- Initialized a vanilla JavaScript Vite project with a responsive landing page and relative URLs for repository-subpath hosting.

## Step 2 completed

- Added the supplied target image and compiled MindAR data, rear-camera startup, target detection and loss, and camera cleanup.
- The user's Step 2 checklist confirmed physical tracking, the temporary green plane, and session cleanup.

## Step 3 implemented

- Replaced the green plane with a video-textured plane on target index 0. The 9:16 video is center-cropped to the 3:4 target.
- Added inline looping playback, pause on target loss or page hide, resume from the saved position, and reset and release on Back.
- Added a Start AR playback attempt, a direct-gesture Tap to Play fallback, Mute/Unmute, and video loading, playing, paused, and error messages.
- Kept A-Frame 1.5.0, MindAR 1.2.5, and the locked Vite 8.4.1 version. The existing assets and dependency files are unchanged.

### Files

- New `src/video-playback.js` owns the single-source video element, mute preference, and playback lifecycle.
- New `src/video-overlay.js` owns the cover crop and the overlay's graphics resources.
- Updated `src/ar-session.js`, `src/main.js`, `index.html`, and `src/styles.css` to integrate the overlay and controls with the existing AR flow.
- Updated `README.md` and this file with architecture, testing, and limitations.

### Verification

- `npm.cmd run build` passed. The built MP4 matches the source file and was served with `video/mp4` and HTTP byte ranges under a repository-style subpath.
- Headless Chrome used a simulated camera feed with the original target image to verify detection, loss and reacquisition. It verified the video texture and crop parameters, playback time, mute state, looping, page visibility handling, Back cleanup, and a clean restart.
- A simulated policy denial exposed Tap to Play. A trusted browser click started the video. A fresh page with an HTTP 404 for the MP4 reported a playback error while scanning stayed available.

### Remaining verification and future work

- Follow the [README desktop and mobile test checklist](README.md#desktop-and-mobile-tests) to verify physical alignment and audible output on desktop, Android Chrome, and iOS Safari. Headless testing verifies media state and timing. Physical output and mobile browser policy behavior remain pending.
- Initial AR startup requires CDN access. Browser policy can require a new playback gesture.
- Multiple sources, random selection, and production hosting remain future work.

## Step 4 implemented

- Added dynamic viewport sizing, edge-to-edge safe-area support, and a compact landscape control layout.
- Paused tracking, rendering and media while hidden, and disabled the current camera track. Foreground playback waits for target reacquisition. Back continues to release the camera stream and media.
- Added a 1600 px rendering cap per canvas dimension and reconfigured tracking only when the camera's intrinsic dimensions change. MindAR keeps its original frame sampling resolution.
- Added an isolated cleanup adapter for the pinned MindAR runtime. It drains frames before teardown and releases detector and tracker resources. Reduced repeated playback UI updates and added clearer target and video network errors.
- Documented the CDN requests, local-only frame processing, proposed encoding, and Android/iOS checklist. The original MP4 and dependency versions remain unchanged.

### Step 4 verification

- `npm.cmd run build` passed with Vite 8.4.1. App JavaScript was 13.61 kB (5.38 kB gzip) and CSS was 2.35 kB (0.94 kB gzip), excluding the lazy CDN libraries and public assets.
- `npm.cmd run preview` served the HTML, scripts, styles and target assets. An MP4 byte-range request returned HTTP 206 and `video/mp4`. Headless Chrome also exercised a repository-style subpath.
- Headless Chrome passed checks for a 320 × 568 viewport and its 568 × 320 landscape counterpart, simulated camera rotation, continued detection, playback and audio state, background suspension, foreground reacquisition, Back and restart. Two sessions plus the intrinsic resize ended with zero live TensorFlow tensors and buffers. The free GPU pool was retained for reuse.
- Simulated camera denial, missing camera, unsupported camera API, insecure context, target HTTP 404 and network rejection, MP4 HTTP 404, video decode error, and autoplay rejection showed the corresponding states. A trusted click exercised Tap to Play.
- Network capture in the simulated walkthrough showed only GET requests to the app host and the two script hosts. Camera frame processing stays in the browser.

### Deployment and remaining tests

- The relative production build is ready for HTTPS static hosting. Confirm byte-range behavior on the deployed host and run the physical Android Chrome and iOS Safari checklist in [README.md](README.md#physical-device-checklist-for-step-4).
- Measure initial load and playback buffering on real mobile networks. Evaluate the proposed 720 × 1280 delivery encode before replacing or publishing a smaller media asset.
- The user's Step 3 report recorded all 15 functionality tests as passing. Step 4 verification used desktop Chromium automation. Physical mobile compatibility for this revision remains pending.
