import './styles.css';
import { createArSession } from './ar-session.js';
import { createVideoPlayback } from './video-playback.js';

const videoSource = new URL(`${import.meta.env.BASE_URL}assets/videos/video01.mp4`, document.baseURI);
const landing = document.querySelector('.landing');
const arView = document.querySelector('#ar-view');
const host = document.querySelector('#ar-stage');
const startButton = document.querySelector('#start-ar');
const backButton = document.querySelector('#back-ar');
const playButton = document.querySelector('#play-video');
const muteButton = document.querySelector('#mute-video');
const status = document.querySelector('#ar-status');
const guide = document.querySelector('#scan-guide');

const messages = {
  loading: 'Loading AR…',
  suspended: 'AR paused while the page is in the background.',
  scanning: 'Scanning. Center the target inside the guide.',
  detected: 'Target detected.',
  lost: 'Target lost. Point the camera at the target again.',
  error: 'Could not start AR. Go back and try again.',
};
const playbackMessages = {
  loading: 'Video loading…',
  playing: 'Video playing.',
  paused: 'Video paused.',
  tap: 'Tap to play the video.',
};

let session;
let startupPending = false;
let arState = 'home';
let arMessage;
let mediaState = { state: 'idle', muted: false };

function render() {
  const home = arState === 'home';
  const detected = arState === 'detected';
  const { state, message, muted } = mediaState;
  landing.hidden = !home;
  arView.hidden = home;
  guide.hidden = arState !== 'scanning' && arState !== 'lost';
  playButton.hidden = !detected || state !== 'tap';
  muteButton.hidden = !detected || state === 'error';
  const muteLabel = muted ? 'Unmute' : 'Mute';
  if (muteButton.textContent !== muteLabel) muteButton.textContent = muteLabel;
  arView.dataset.state = arState;
  arView.dataset.playback = state;

  const trackingStatus = arMessage ?? messages[arState] ?? '';
  let text = trackingStatus;
  if (state === 'error' && (detected || arState === 'scanning' || arState === 'lost')) {
    text = `${trackingStatus} Playback error. ${message}`;
  } else if ((detected || (arState === 'lost' && state === 'paused')) && playbackMessages[state]) {
    text = `${trackingStatus} ${playbackMessages[state]}`;
  }
  if (status.textContent !== text) status.textContent = text;
}

function showState(state, message) {
  arState = state;
  arMessage = message;
  render();
}

startButton.addEventListener('click', async () => {
  if (session || startupPending) return;

  mediaState = { state: 'idle', muted: false };
  showState('loading');
  backButton.focus();
  const playback = createVideoPlayback(videoSource, host, (next) => {
    if (session !== current) return;
    mediaState = next;
    ar.setPlaybackState(next.state);
    render();
  });
  const ar = createArSession(host, playback.video, (state, message) => {
    if (session !== current) return;
    if (state === 'error') current.stop();
    showState(state, message);
    playback.setTracked(state === 'detected');
  });
  const current = {
    playback,
    stop() {
      ar.stop();
      playback.dispose();
    },
  };
  session = current;
  startupPending = true;

  try {
    if (window.isSecureContext) playback.prime();
    await ar.start();
  } catch (error) {
    if (session === current) {
      current.stop();
      console.error('AR initialization failed', error);
      showState('error', error.name === 'TimeoutError'
        ? 'AR took too long to initialize. Go back and try again.'
        : error.message);
    }
  } finally {
    startupPending = false;
    startButton.disabled = false;
    if (!session && document.activeElement === document.body) startButton.focus();
  }
});

function goHome() {
  session?.stop();
  session = undefined;
  mediaState = { state: 'idle', muted: false };
  showState('home');
  // A browser permission prompt may still be pending after Back.
  startButton.disabled = startupPending;
  if (!startupPending) startButton.focus();
}

playButton.addEventListener('click', () => session?.playback.play());
muteButton.addEventListener('click', () => session?.playback.toggleMute());
backButton.addEventListener('click', goHome);
window.addEventListener('pagehide', goHome);
