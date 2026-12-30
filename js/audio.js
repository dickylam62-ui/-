// =========================================================================
// 2. Web Audio API Sound Synthesizer, Toast Banner & FPS Calibration
// =========================================================================
let audioCtx = null;
const soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function playTone(freq, durationMs, type = 'sine', gainVal = 0.12) {
  if (!soundEnabled) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + durationMs / 1000);
  } catch (e) {}
}

function showToast(msg) {
  clearTimeout(showToast.timer);
  const el = document.getElementById('toastBanner');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  showToast.timer = setTimeout(() => el.classList.add('hidden'), 3400);
}

function updateFPSBadge() {
  const badge = document.getElementById('fpsBadge');
  if (!badge) return;
  badge.textContent = fpsUsingDefault
    ? t('header.fpsBadgeDefault', { fps: measuredFPS, ms: frameIntervalMs })
    : t('header.fpsBadge', { fps: measuredFPS, ms: frameIntervalMs });
}

(function calibrateFPS() {
  let frames = 0;
  let startT = performance.now();
  let calibrated = false;
  function step(now) {
    frames++;
    if (now - startT < 1000) {
      requestAnimationFrame(step);
    } else {
      calibrated = true;
      fpsUsingDefault = false;
      measuredFPS = Math.max(30, Math.round((frames * 1000) / (now - startT)));
      frameIntervalMs = +(1000 / measuredFPS).toFixed(2);
      updateFPSBadge();
    }
  }
  requestAnimationFrame(step);
  setTimeout(() => {
    if (!calibrated) {
      fpsUsingDefault = true;
      updateFPSBadge();
    }
  }, 2000);
})();
