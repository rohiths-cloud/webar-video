# WebAR Video

Point your camera at the supplied image to play a looping video on the target. The video pauses when the target leaves view or the page is hidden, and resumes from the saved position when the target is visible again.

## Setup and production build

Use Node.js 22.12+ on a supported release line. In Windows PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:5173 on the development computer. To build and preview the production output:

```powershell
npm.cmd run build
npm.cmd run preview
```

The static build is in `dist/`. Vite's relative base and the app's base-relative asset URLs support hosting under a repository subpath.

## Phase 1.1 emoji fountain

Lay the printed target **flat on a table, image side up**. Start AR and aim at the image. The fountain emits from just beyond the top and side edges while the video plays. An invisible target-relative rectangle acts as the table. This design supersedes the physical-plane investigation and avoids a second tracking pipeline. The existing MindAR session supplies the only pose and camera stream.

The anchor's local XY plane is the image, centered at the origin. One unit is the target width, and the target height is its image height divided by its width. Positive Z points out of the print and gravity acts along negative Z. The default surface is four times the target's width and height at Z = 0. The video sits 0.001 target widths above it. Settings in `src/emoji/config.js` control surface dimensions and offset, video lift, spawn rate, size, lifetime, launch velocity, gravity, friction, bounce, spin, fade, particle cap, and contact shadows. Spatial settings use target widths and seconds.

Defaults are **4 emojis per second**, **25 slots**, a **5-second lifetime**, **0.45 restitution**, and **6–12% of target width** for diameter. Gravity is 2.5 target widths/s² and normal launch speed is 0.72–1.05 target widths/s. The fixed 120 Hz simulation resolves radius-aware contact within the bounded rectangle. Particles beyond the edges can fall and expire. Short contacts settle into damped sliding and rolling. The fountain freezes and hides on target loss, buffering, pause, or tab hide, and resumes only while tracking and playback are active. Looping keeps the same pool. Back releases the pool and session graphics resources.

The 12 enabled, equally weighted models are **Heart Eyes**, **Crying Face**, **Healing Heart**, **White Heart**, **Holding Back Tears**, **Pleading Face**, **Heart Hands**, **Smiling Face with Hearts**, **Pink Heart**, **Red Heart**, **Two Hearts**, and **Growing Heart**. The factory builds indexed meshes from spherical primitives, inflated heart geometry, and rounded curves. It batches each model by material and shares the cached buffers and palette across the 25 slots. An opacity palette lets each particle fade independently. Optional contact shadows use one instanced draw call and no shadow maps.

The simulated rectangle follows the image if the paper moves or tilts. Results look most natural with a flat, stationary print and enough table around it. The effect has no physical table-edge measurement or camera-scene occlusion. Tilting the print also tilts apparent gravity. Check particle contrast, restart behavior, and performance on physical Android and iOS devices before deployment.

### Emoji development preview

Run `npm.cmd run dev` and open `http://localhost:5173/dev/emoji/`. Select any model to see its name, identifier, rotating mesh, and rendering cost. **Pause motion** holds the view. **Fountain simulation** runs the production physics against a visible development surface and a stand-in video panel. Tune spawn rate, gravity, restitution, lifetime, and the particle cap in the preview. The public build excludes the preview and its controls.

### Local verification

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run preview -- --base /webar-video/
```

Open `http://localhost:4173/webar-video/` for manual production-style verification. The browser suite uses installed Chrome, Edge, or Chromium and a simulated camera. Set `CHROME_PATH` if the executable is in a different location. For phone tests, serve the built output over a trusted HTTPS origin and follow the [Phase 1.1 checklist](PROJECT_STATUS.md#phase-11-simulated-table-implementation). Publish only after approval using the existing GitHub Pages workflow.

## Assets

| Path | Format |
| --- | --- |
| `public/assets/images/target.jpg` | JPEG, 1200 × 1600 pixels |
| `public/assets/targets/target.mind` | MindAR format version 2, one target at index 0 |
| `public/assets/videos/video01.mp4` | MP4, 1080 × 1920, about 19.37 seconds, with H.264 video and an MPEG-4 audio track |

The plane fills the 3:4 target. The 9:16 video keeps its full width and center 75% of its height, cropping 12.5% from both the top and bottom.

## Implementation

- `src/ar-session.js` owns the camera and MindAR session. Start AR validates the target, prefers a rear-facing camera, and attaches the overlay to the existing image anchor at index 0. A-Frame 1.5.0 and MindAR 1.2.5 load from pinned HTTPS URLs. Vite 8.4.1 is the locked development dependency. [MindAR installation guide](https://hiukim.github.io/mind-ar-js-doc/installation/)
- `src/video-playback.js` creates one inline, metadata-preloaded, looping video per session. The controller accepts one source URL so future session setup can choose a source without changing playback logic. It handles target visibility, page visibility, media events, and play requests that settle after the target is lost or the session ends.
- `src/video-overlay.js` maps the video onto the target with a Three.js video texture from A-Frame's existing renderer. The anchor supplies the position, orientation, and scale. The overlay disposes of its texture, geometry, and material on session close.
- `src/main.js`, `index.html`, and `src/styles.css` connect tracking and playback states to the scanning guide, status, Tap to Play, and Mute/Unmute controls. A playback error leaves scanning and Back available.

## Playback and audio

Start AR attempts playback directly within the user gesture and immediately pauses it. On the first detection, the video starts at zero with sound if the browser permits it. Subsequent detections resume from the previous position. The clip loops automatically. Back and page exit pause and reset the video, release its source, and stop tracking and the camera. A new session starts at zero with sound enabled.

Browsers can require a new gesture after Start AR. If the play request is rejected by policy, **Tap to Play** calls playback directly from a user gesture. **Mute** and **Unmute** change the sound preference for the current session. [Chrome autoplay policy](https://developer.chrome.com/blog/autoplay/) · [WebKit video policies](https://webkit.org/blog/6784/new-video-policies-for-ios/)

## Desktop and mobile tests

1. On desktop, open the localhost dev or preview URL in a browser with camera and WebGL2 support. On mobile, serve `dist/` from an HTTPS static host, then open its full URL in Android Chrome or iOS Safari. Plain LAN HTTP generally cannot request camera access. For GitHub Pages, enable **Enforce HTTPS**. [GitHub Pages HTTPS setup](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
2. Select **Start AR**, grant camera access, and confirm the scanning guide appears. Show `target.jpg` on a second screen or print it.
3. Confirm the guide disappears and the video fills the target without stretching. Move and rotate the target and change its distance from the camera. On mobile, rotate the phone and confirm the overlay remains aligned.
4. Confirm sound or use **Tap to Play** if prompted. Test **Mute** and **Unmute**. Move the target out of view and confirm both video and sound stop. Show it again to confirm playback resumes from the same position, then wait for it to loop.
5. Switch apps or tabs while the video plays. Confirm audio stops in the background. Return with the target in view and confirm scanning reacquires it before playback resumes or prompts for a tap.
6. Select **Back**, confirm the camera indicator turns off, then start again and confirm the video begins at zero.

## Known limitations

- Initial AR startup requires access to both script hosts. Browser and OS media policies may require another tap after an interruption.
- A camera permission dialog can remain open after Back until the browser resolves it.
- Step 4 physical Android Chrome and iOS Safari checks are listed below.
- The app is live on GitHub Pages. See [deployment instructions](#github-pages-deployment) and [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Mobile compatibility and performance

Use Android Chrome or iOS Safari in a top-level tab with WebGL2 and camera access. Mobile camera access requires a trusted HTTPS origin. Localhost is suitable for desktop development. The app requests the rear camera with an ideal constraint and uses inline video. If the browser blocks audio autoplay, use the Tap to Play control. [Camera security and constraints](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [WebKit safe areas](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)

- The AR view follows the dynamic viewport. Controls respect all four safe-area insets and stay side by side with the status in short landscape layouts. Rotation and resizes refit the camera projection. A change to the camera's intrinsic dimensions rebuilds the tracker at the new input size.
- Switching apps or hiding the tab pauses the overlay, stops tracking and rendering, and disables the current camera track. Returning reenables that track and starts scanning. Playback waits for reacquisition and continues from its saved position. Back or page exit fully stops the camera and releases media.
- A-Frame's transparent overlay canvas is capped at 1600 px per dimension. The cap applies to rendering. MindAR still samples the camera at its supplied resolution. The texture uses the single existing video and generates no mipmaps.
- The pinned MindAR cleanup drains the current frame and releases its worker, cached tensors, and input buffer. A-Frame keeps one paused scene for reuse. Recheck the cleanup against MindAR internals when upgrading versions.
- The landing page loads only the app bundle and styles. Start AR loads the two libraries in order while the target files load in parallel. The video uses a metadata preload hint and can buffer once playback is requested. Browser and network conditions determine the amount prefetched.

### Video recommendation

The original 1080 × 1920, 19.37-second clip is **41.1 MB** (39.2 MiB), about **17 Mb/s** overall. For a mobile delivery copy, start with a **720 × 1280 H.264 MP4 at 30 fps**, target **2–3 Mb/s** video and **96–128 kb/s AAC** audio, and put the MP4 metadata at the front for progressive playback. That gives roughly **5–8 MB** for this clip. Compare audio quality, decoded rendering, and the cropped image on phones before adopting the copy. The supplied video is unchanged.

### Privacy and network requests

Camera frames are passed to the browser-local MindAR controller and worker. The camera request disables microphone capture. The app has no camera recording, uploads, analytics, or backend.

The page requests its JavaScript, CSS, target JPEG, compiled target and MP4 from the app host. Start AR loads A-Frame 1.5.0 from `aframe.io` and MindAR 1.2.5 from `cdn.jsdelivr.net`. The browser sends ordinary script download requests to those hosts. In the automated walkthrough, the network log showed GET requests to those hosts and the app host.

### Deployment readiness

The production build and Vite preview passed. Relative URLs were exercised under a repository-style subpath. The build can be deployed to an HTTPS static host such as GitHub Pages. Verify the deployed path, `video/mp4` response type, and byte-range support on the selected host, then complete the physical-device checklist. Step 5 deployed the site and verified those server responses.

### Physical-device checklist for Step 4

Run the checklist on Android Chrome and iOS Safari and record device, OS, browser version, and the HTTPS URL.

- In a fresh tab, allow access and confirm rear-camera selection. Reset permissions and verify the denial message.
- On a notched phone, rotate between portrait and both landscape directions during scanning and playback. Check button reachability, guide placement, inline video, and overlay alignment while moving the target.
- Try with fresh site permissions and browser audio settings. If prompted, use Tap to Play. Verify Mute/Unmute and that losing the target pauses audio.
- Switch apps, lock and unlock the screen, then return with the target out of view. Confirm playback remains paused until reacquisition. Repeat Back and Start AR several times and check camera shutdown on Back.
- Repeat a cold load on a slower connection. Check the loading status, video start time, playback stalls, and the error message when the connection is interrupted.

### Step 4 verification and limitations

Desktop Chromium automation used mobile-sized viewports and a simulated camera with the supplied target. It exercised rotation, intrinsic camera size changes, background and foreground behavior, playback and cleanup, autoplay denial, and camera, target, network and video error paths. It measured zero live TensorFlow tensors and data buffers after two sessions and a camera-size change. TensorFlow retained a reusable free GPU pool. Physical Android and iOS behavior, safe areas on real devices, and throughput under a real mobile connection remain to be verified.

## GitHub Pages deployment

**Live application** [WebAR Video](https://rohiths-cloud.github.io/webar-video/). The latest app deployment passed both GitHub Actions jobs. [Deployment run](https://github.com/rohiths-cloud/webar-video/actions/runs/47396750405)

The published image, MindAR target, and MP4 match the source assets. The live site served the MP4 as `video/mp4` and supported byte-range requests. Headless Chrome verified tracking and playback using a simulated camera. The Android Chrome and iOS Safari device checks remain pending.

The workflow in `.github/workflows/deploy.yml` is a manual **Actions** run from `main`. It uses Node.js 26 LTS and `npm ci`, builds with Vite, checks the required output paths on Linux, and uploads `dist/` to GitHub Pages. A separate job deploys the artifact with GitHub's Pages permissions and exposes the resulting URL. Vite uses `base: './'`, and the app resolves the target, image, and MP4 relative to that base. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

### Publish after approval

The verified address for the configured `origin` is `https://rohiths-cloud.github.io/webar-video/`. Publishing makes the app and all three custom assets available to site visitors. Review and approve them for public access before pushing or running the workflow.

1. Review the changes and run these commands from `main` after approval.

   ```powershell
   git status --short --branch
   git remote -v
   git add .gitignore .github/workflows/deploy.yml README.md PROJECT_STATUS.md
   git commit -m "Prepare GitHub Pages deployment"
   git push origin main
   ```

   If the branch is protected, push an approved feature branch and merge through the repository's pull request process.

2. In the GitHub repository, open **Settings → Pages**. Under **Build and deployment**, choose **GitHub Actions** as the source. Enable **Enforce HTTPS** when available. [Configure a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Configure HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
3. In **Actions → Deploy WebAR to GitHub Pages**, choose **Run workflow** and select `main`. Wait for both jobs to succeed, then open the URL reported by the deployment job. Future releases use the same manual run.
4. At the deployed HTTPS URL, verify the landing page, image, MindAR target, both external scripts, and MP4. Check for console errors and confirm the MP4 responds with `video/mp4` and HTTP `206` for a byte-range request. Run the [physical-device checklist](#physical-device-checklist-for-step-4) on Android Chrome and iOS Safari.

### Repository and asset checks

The MP4 is the largest tracked file at 39.2 MiB. It is below GitHub's 50 MiB Git warning and 100 MiB blocking thresholds. The GitHub web uploader has a 25 MiB limit, so use Git for changes to this asset. All three originals are tracked at their exact case-sensitive paths and copied to `dist/assets/`. Keep generated output, dependencies, local environment files, credentials, and temporary files out of commits. [GitHub file limits](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)

Local verification covered the production build, HTTP preview and MP4 byte ranges, and the `/webar-video/` path in headless Chrome with a simulated camera. The live deployment was verified as described above.
