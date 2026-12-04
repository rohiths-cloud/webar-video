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

## Step 5 deployed

- Added `.github/workflows/deploy.yml` with a manual `main` trigger, Node.js 26 LTS, lockfile-based dependency installation, Linux checks for required build files, and separate GitHub Pages upload and deploy jobs.
- Expanded `.gitignore` for local credentials, temporary files, and build and test output. No tracked dependency directories, generated build files, or obvious credentials were found in the local audit.
- Confirmed the configured Git remote is `https://github.com/rohiths-cloud/webar-video.git`. The working tree was clean at inspection and `main` matched the local `origin/main` reference.
- Actionlint 1.7.12 reported zero workflow lint errors. Automated local verification passed with Vite 8.4.1 on Node.js 26.13.0. Vite preview returned HTTP 200 for HTML, bundled code, and target assets, and HTTP 206 with `video/mp4` for a byte-range request. All three output assets matched the originals byte-for-byte.
- Headless Chrome exercised the production build at `/webar-video/` with a simulated camera. Image tracking, playback, and both HTTPS CDN requests passed. The source contains no HTTP runtime URLs.
- The largest Git blob in local history is the 39.2 MiB MP4. It fits GitHub's regular Git file limits. The assets, Vite config, and AR source are unchanged.

- Deployed commit `a1a7175` from `main` to [the live HTTPS site](https://rohiths-cloud.github.io/webar-video/). Both the build and deploy jobs succeeded. [GitHub Actions run](https://github.com/rohiths-cloud/webar-video/actions/runs/47396750405)
- Live responses served the bundled JS and CSS, favicon, both HTTPS dependencies and all three custom assets. The published target image, MindAR target and MP4 matched their local originals by SHA-256. The MP4 returned HTTP 206 with `video/mp4` for a byte-range request.
- The first live browser test found a missing domain-root favicon. Added a project-relative icon and redeployed. The final headless Chrome run found no HTTP or console errors during the tested flow. It exercised the original target and clip with a simulated camera, including playback authorization, target loss and reacquisition, backgrounding, looping and camera release.
- Physical-device verification at the live HTTPS site remains pending for Android Chrome and iOS Safari.

## Phase 1.1 emoji development preview

Historical prototype. The current factory and preview use the [target-relative simulation](#phase-11-simulated-table-implementation).

- The starting checkout contained the Step 5 video app. No feasibility report or earlier emoji fountain implementation was present in its files, local branches, or stash. A shared, calibrated coordinate space for MindAR and real-world planes remains unverified. The emoji code is isolated under `dev/emoji/`.
- Implemented Heart Eyes, Crying Face, Healing Heart, White Heart, Holding Back Tears, Pleading Face, Heart Hands, Smiling Face with Hearts, Pink Heart, Red Heart, Two Hearts and Growing Heart as indexed procedural meshes. All 12 are enabled at equal weight.
- Uses Three.js r158 from the pinned A-Frame 1.5.0 runtime, 36 indexed geometry buffers totaling about 624 KiB of index, position and normal arrays, and shared materials with cached opacity levels. Individual models use 880–4,546 triangles and 1–6 draws. No dependencies or shadow passes were added.
- The fountain preallocates 30 slots, advances on a 120 Hz fixed step, and typically reaches 20 live particles at default cadence and lifetime. The simulated floor and video stand-in exist only in the development preview. Production camera, tracking, playback, assets and deployment files were left untouched.
- Headless Chrome verified the approved registry and weighted filtering, nonzero 3D bounds, geometry and material identity sharing, slot reuse, bounce, fade, frame-rate-independent motion and the particle cap. Front and three-quarter screenshots were reviewed. The production build passed and contains no preview files.
- Face expressions are front-facing, the hands use simplified fingers, and the fading materials use discrete opacity steps. White Heart contrast and rendering performance on physical mobile devices still need testing.
- Before integrating AR collision, verify real plane poses and the image anchor can share a calibrated metric frame on supported phones. Validate transform stability, drift, plane updates and tracking recovery with physical surfaces. Keep video playback available on devices that lack that support.

## Phase 1.1 real-world surface feasibility

**Superseded.** The approved Phase 1.1 implementation uses the invisible target-relative simulated table described below. This section preserves the earlier investigation.

**Decision:** Keep the Phase 1 video experience in production. Actual plane polygons are available through WebXR on supported Android devices. A reliable web session with both the supplied image target and real planes has yet to be demonstrated on a physical device. Current evidence does not support an iOS Safari release with feature parity. The investigation is local on `feature/ar-emoji-fountain`.

### Finalized behavior

Use actual detected tables and other physical planes. Emit procedural 3D emojis continuously from behind the tracked video while it plays. Emojis fall under gravity and bounce within the boundaries of the detected surface. Keep the existing controls, playback behavior, assets, and mobile video experience. The approved collection is Heart Eyes, Crying Face, Healing Heart, White Heart, Holding Back Tears, Pleading Face, Heart Hands, Smiling Face with Hearts, Pink Heart, Red Heart, Two Hearts, and Growing Heart. The earlier development gallery was pre-existing local work and is outside this investigation. Phase 2 random video selection is on hold.

### Current app and platform findings

- Vite serves the GitHub Pages app. A-Frame 1.5.0 supplies the Three.js renderer. `src/ar-session.js` requests a rear-facing `getUserMedia` stream, passes its video to MindAR 1.2.5 via `src/mindar-tracker.js`, and updates target index 0 from `target.mind`. `src/video-overlay.js` attaches the video texture. `src/video-playback.js` and `src/main.js` handle inline looping video, audio, autoplay fallback, target and page visibility, and cleanup.
- Chrome 147 shipped WebXR Plane Detection. On an ARCore-certified Android phone with Google Play Services for AR, negotiate `immersive-ar` and require `plane-detection`. Read `XRFrame.detectedPlanes`, each plane's `polygon`, and its `planeSpace` pose. Polygons are runtime estimates and can change, merge or disappear. Orientation helps select horizontal candidates. Semantic table labels are optional. [Chrome 147 release notes](https://developer.chrome.com/release-notes/147) · [ARCore device support](https://developers.google.com/ar/devices) · [Plane Detection specification](https://immersive-web.github.io/plane-detection/)
- WebXR Hit Test can request intersections with planes and produce a reticle pose. A hit does not supply the plane's polygon, identity, lifecycle, or a reliable table classification. A successful hit-test session alone cannot meet the collision requirement. [Hit Test specification](https://immersive-web.github.io/hit-test/)
- WebKit describes immersive AR on iOS as prototype work. Stock iPhone/iPad Safari has no documented shipping path for this combination of immersive AR, plane polygons and image tracking. Apple's native ARKit can detect images and planes within one world-tracking session. Safari on visionOS is a separate platform. [WebKit platform notes](https://results.webkit.org/commit?id=313648%40main&repository_id=webkit) · [ARKit world tracking](https://developer.apple.com/documentation/arkit/arworldtrackingconfiguration)

### Camera ownership and metric registration

The existing MindAR path needs fresh frames from an HTML video. Immersive WebXR gets its camera and tracking data through the XR runtime and does not expose that background as a MediaStream. Starting both APIs does not guarantee a usable stream, uninterrupted frame delivery, or synchronized camera poses. Two overlapping detections would show concurrent activity on that device. They would still leave camera calibration and pose registration open. The optional WebXR raw camera API exposes an opaque, frame-scoped GPU texture. A bridge would need to feed that image to a tracker, preserve the frame's pose and timestamp, handle orientation and crop, and measure conversion or readback cost. The probe only checks whether the texture is present. [WebXR Raw Camera Access](https://immersive-web.github.io/raw-camera-access/)

MindAR's image transform is camera-relative and scaled from target image coordinates. The printed target's measured width is required to recover physical scale, along with verified camera intrinsics, axes, crop, and any camera-to-XR-view offset. For an adapter, compose the XR world-from-view pose at image capture time, the view-from-camera alignment, and the metric camera-from-image pose. Map each plane using its plane-space pose in that same local XR reference space. Measure errors at multiple distances and angles and handle reference-space resets and temporary pose loss before enabling collisions. In a native WebXR image-plus-plane session, both poses already resolve to the same reference space in one frame. Chromium still gates `image-tracking` as experimental. The native mode probes the original JPEG and measured width through Chromium's current API. [Chromium feature definitions](https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/platform/runtime_enabled_features.json5) · [WebXR Marker Tracking draft](https://immersive-web.github.io/image-tracking/)

### Architecture choices

| Approach | Compatibility and implementation cost |
| --- | --- |
| One WebXR session with native image and plane tracking | Best Android experiment. No SDK subscription. Moderate adapter work if the same-frame probe succeeds. Experimental image support blocks a dependable public baseline and stock iOS Safari remains unsupported. |
| One WebXR session with raw camera access and an adapted image tracker | Android devices that grant the required features. High engineering and mobile-performance cost for calibrated frame ingestion, synchronized poses and data conversion. No new SDK subscription. |
| Native ARCore and ARKit, directly or through a cross-platform native layer | Strongest route if actual planes are mandatory on both mobile OSes. Single tracking session per device can provide image and plane anchors. Highest development, device QA, and distribution cost. Requires an app installation or native entry point. [ARCore configuration](https://developers.google.com/ar/reference/c/group/ar-config) · [ARKit world tracking](https://developer.apple.com/documentation/arkit/arworldtrackingconfiguration) |
| Licensed WebAR SDK | Possible browser route only if the vendor can demonstrate concurrent tracking of this image and measured table polygons on both OSes. Integration and recurring licensing costs depend on the SDK. Image tracking plus instant world placement alone is insufficient. [Zapworks instant world tracking](https://docs.zap.works/studio/getting-started/instant-world-tracking/) · [Blippar licensing](https://docs.blippar.com/webar-sdk/more-information/pricing) |

Recommended next decision after physical testing: evaluate the single-session Android path while retaining the deployed mobile baseline. If actual plane collision is required on both mobile OSes, evaluate native delivery or a vendor proof against the same acceptance tests before approving any migration.

### Run the isolated probe

1. Run `npm.cmd run dev` and open `http://localhost:5173/dev/surfaces/` on desktop. For an Android phone connected through ADB, run `adb reverse tcp:5173 tcp:5173` and open the same loopback URL on the phone. For other phones, use a trusted HTTPS endpoint that forwards to the Vite development server, in a top-level tab. The production build excludes the probe.
2. On Android Chrome 147+ with Google Play Services for AR, choose **Require plane boundaries**. Scan a textured tabletop and move slowly around it. Cyan loops show positioned, runtime-detected polygons. The yellow ring is a hit-test pose. Try **Hit-test only** and confirm that no cyan boundary appears.
3. Start **MindAR** separately, acquire the printed target, then start **Require plane boundaries** without stopping MindAR. Cover and uncover the image during the XR session. Check fresh video frame counts, camera track state, new detections, and the overlap summary. Any apparent success still requires pose calibration. Stop both paths and repeat.
4. Stop MindAR, measure the physical width of the printed image excluding margins, and enter it in centimeters. Start the experimental native image-plus-plane mode. Record any session rejection, whether a magenta rectangle follows the marker, and whether the same-frame count advances while both the table and image are in view. The optional camera texture check reports availability only.
5. Repeat on another ARCore device and on stock iPhone Safari. Record device, OS, browser, AR service version, feature outcomes, and behavior after exit or interruption. Use a ruler to check metric alignment and drift. Compare the table boundary and marker pose from several distances and angles. Confirm recovery after both targets and planes leave view.

### Verification

- `npm.cmd run build` passed with Vite 8.4.1. The production HTML and bundles exclude the surface probe. The camera, playback, app UI, configuration, deployment workflow and source assets match `main`. The built JPEG, MindAR data and MP4 matched the source SHA-256 hashes.
- Headless Chrome exercised the probe's unsupported-device state. Mocked XR sessions verified required feature rejection, cyan polygon and yellow reticle handling, native same-frame counters, and session teardown. This verifies application behavior around XR data. Device camera ownership, physical plane quality, and simultaneous tracking remain pending.
- The production build passed a local Chrome walkthrough using the supplied target in a simulated camera feed. Scanning, target detection, the Tap to Play fallback, playback, looping, mute/unmute, target loss and pause, background suspension, foreground reacquisition, and Back/camera cleanup passed. The MP4 returned HTTP 206 with the requested bytes and `video/mp4`.

## Phase 1.1 simulated table implementation

- The user reported all 10 Phase 1 final mobile tests passed. Phase 2 random video selection remains on hold. Work is local on `feature/ar-emoji-fountain`.
- The approved simulated collision surface supersedes real-world plane detection. It reuses the MindAR image pose and camera stream, with no new production controls or dependencies. Place the print face up and flat on a table.
- The surface and fountain follow the image anchor. Its local XY plane is centered on the target, unit width is the printed target width, and local +Z is the normal. The invisible rectangle spans 4× target width and 4× target height by default. The video is lifted 0.001 target widths. Surface size and offset are configurable.
- The reusable factory generates all 12 approved models listed in the previous Phase 1.1 requirements. Their shared indexed buffers and materials are assigned to preallocated slots. Cached material variants fade each slot independently. Contact shadows use one instanced draw and the simulation has no shadow-map pass.
- Defaults are 4 launches/s, 25 slots, a 5-second lifetime, 0.45 restitution, and 6–12% target-width diameter. `src/emoji/config.js` also controls surface dimensions, launch velocities, gravity, friction, spin, damping, and expiry. A bounded 120 Hz fixed step handles radius contact, bounce, resting, edge exit, and recycling.
- The production render loop runs the fountain only while playback is playing and the target is visible. Pausing, buffering, losing the target, or hiding the page freezes particles. The same pool resumes or survives a video loop. Back detaches and disposes the effect.
- `/dev/emoji/` reuses the production factory and physics, adds a visible test surface, and allows tuning spawn rate, gravity, restitution, lifetime, and the cap. Both development tools are excluded from production.
- The model set occupies 36 indexed geometry buffers with 638,592 bytes of vertex and index data. Models use 880–4,546 triangles and 1–6 draw calls each. The headless default simulation reached 20 active particles. These measurements describe geometry and workload, not frame rates on physical phones.

### Local verification

- `npm.cmd test` passed all six physics and alignment checks. `npm.cmd run test:browser` verified all 12 models, weighted and disabled entries, shared geometry and materials, independent fade, fixed-step motion, slot reuse, expiration, the 25-slot cap, and development tuning.
- Chrome exercised the production build at `/webar-video/` with a simulated camera and the original marker. It verified overlay alignment and crop parameters, camera denial, Tap to Play, playback and looping, mute/unmute, buffering, target loss and recovery, page visibility, restart, camera release, and effect-resource disposal. The MP4 responded with HTTP 206 and `video/mp4`. Both development tools were absent from the built output.
- `npm.cmd run build` passed with Vite 8.4.1. Built JavaScript measured 26.43 kB (10.96 kB gzip). The three original assets matched the built copies by SHA-256. The physical-device checks below remain pending for Phase 1.1.

### Physical-device checks and publication

1. On Android Chrome and iOS Safari, place the original printed marker flat on the table. View from several angles, heights, and portrait and landscape orientations. Check that bounces visually land on the tabletop, the video remains readable, and white models and contact shadows remain visible.
2. Cover and uncover the marker, trigger Tap to Play if prompted, test sound and mute, leave the app and return, let the video loop, and use Back and Start AR more than once. Verify the fountain resumes with video and the camera stops on Back.
3. Run several minutes on a representative lower-end phone and check playback smoothness, heat, and battery impact. The surface follows the marker and does not measure physical edges, recognize obstacles, or implement real-world occlusion.
4. After approval, publish using the existing manual GitHub Pages workflow and repeat the release smoke checks at the live repository subpath.
