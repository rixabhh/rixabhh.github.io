const toggle = document.querySelector<HTMLButtonElement>('[data-sound-toggle]');
const storageKey = 'portfolio-sound';
let enabled = false;
let audio: AudioContext | undefined;
let sample: AudioBuffer | undefined;

function updateToggle() {
  toggle?.setAttribute('aria-pressed', String(enabled));
  if (toggle) toggle.title = enabled ? 'Mute sound effects' : 'Enable sound effects';
}

async function playWoodClick() {
  if (!enabled) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
    if (!enabled) return;

    if (!sample) {
      sample = audio.createBuffer(1, Math.round(audio.sampleRate * 0.085), audio.sampleRate);
      const waveform = sample.getChannelData(0);
      for (let i = 0; i < waveform.length; i += 1) {
        const t = i / audio.sampleRate;
        const body = Math.sin(t * Math.PI * 2 * 560) * Math.exp(-65 * t);
        const grain = (Math.random() * 2 - 1) * Math.exp(-240 * t);
        const knock = Math.sin(t * Math.PI * 2 * 1360) * Math.exp(-130 * t);
        waveform[i] = (body * 0.08 + grain * 0.025 + knock * 0.035) * Math.min(1, t * 1800);
      }
    }

    const source = audio.createBufferSource();
    source.buffer = sample;
    source.connect(audio.destination);
    source.addEventListener('ended', () => source.disconnect(), { once: true });
    source.start();
  } catch {
    // The interface still works if the browser blocks audio.
  }
}

if (toggle && typeof AudioContext === 'function') {
  try {
    enabled = localStorage.getItem(storageKey) === 'on';
  } catch {
    // Storage may be disabled.
  }
  updateToggle();
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try {
      localStorage.setItem(storageKey, enabled ? 'on' : 'off');
    } catch {
      // Keep the current page preference.
    }
    updateToggle();
    void playWoodClick();
  });

  window.addEventListener('storage', (event) => {
    if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return;
    enabled = event.newValue === 'on';
    updateToggle();
  });

  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-interaction-sound]')) {
      void playWoodClick();
    }
  });
}
