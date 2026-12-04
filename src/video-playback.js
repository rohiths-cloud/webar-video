export function createVideoPlayback(source, host, onChange) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const video = document.createElement('video');
  video.className = 'ar-overlay-source';
  video.setAttribute('aria-hidden', 'true');
  video.playsInline = true;
  video.preload = 'metadata';
  video.loop = true;

  let tracked = false;
  let state = 'idle';
  let message;
  let attempt = 0;
  let reportedMute = video.muted;

  function report(next, detail) {
    if (state === next && message === detail && reportedMute === video.muted) return;
    state = next;
    message = detail;
    reportedMute = video.muted;
    onChange({ state, message, muted: video.muted });
  }

  function canPlay() {
    return !signal.aborted && tracked && !document.hidden && state !== 'error';
  }

  function pause() {
    attempt++;
    video.pause();
    if (state !== 'idle' && state !== 'error') report('paused');
  }

  function fail(detail) {
    attempt++;
    video.pause();
    report('error', detail);
  }

  async function play() {
    if (!canPlay()) return;
    const requested = ++attempt;
    report('loading');
    try {
      await video.play();
      if (requested === attempt && canPlay()) report('playing');
    } catch (error) {
      if (requested !== attempt || !canPlay()) return;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        report('tap');
      } else {
        fail('The video could not be played. Check that the MP4 is available and supported.');
      }
    }
  }

  function prime() {
    // Call play inside Start AR's gesture, then cancel before any frame or audio can play.
    // A later play() can still require a gesture, so every attempt handles rejection.
    if (document.hidden) return;
    const priming = video.play();
    video.pause();
    priming?.catch(() => {});
  }

  function setTracked(visible) {
    if (tracked === visible || signal.aborted) return;
    tracked = visible;
    if (canPlay()) void play();
    else pause();
  }

  function toggleMute() {
    if (signal.aborted || state === 'error') return;
    video.muted = !video.muted;
    report(state, message);
    // In particular, keep unmuting and its play request in the same user gesture.
    if (canPlay() && (!video.muted || video.paused)) void play();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (canPlay()) void play();
  }, { signal });

  video.addEventListener('play', () => {
    if (!canPlay()) video.pause();
  }, { signal });
  video.addEventListener('waiting', () => {
    if (canPlay() && !video.paused) report('loading');
  }, { signal });
  video.addEventListener('playing', () => {
    if (canPlay() && !video.paused) report('playing');
  }, { signal });
  video.addEventListener('pause', () => {
    if (canPlay() && video.paused && state === 'playing') report('tap');
  }, { signal });
  video.addEventListener('error', () => {
    const code = video.error?.code;
    if (code === 2) {
      fail('The video download was interrupted. Check your connection and restart AR.');
      return;
    }
    fail(code === 3
      ? 'The browser could not decode the video.'
      : 'The video is missing, could not load, or uses an unsupported format.');
  }, { signal });

  video.src = source;
  host.append(video);

  function dispose() {
    if (signal.aborted) return;
    lifetime.abort();
    attempt++;
    video.pause();
    if (video.readyState > 0) video.currentTime = 0;
    video.removeAttribute('src');
    video.load();
    video.remove();
  }

  return { video, prime, play, setTracked, toggleMute, dispose };
}
