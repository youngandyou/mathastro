// Satie, Gymnopédie No. 1, bars 1–12. Ambient rendering of the 1895 Paris
// edition (IMSLP #965445), synthesized locally at 36 bpm. No sampled recording.
function createMusic(context) {
  let buffer, source, gain, loading;
  let offset = 0;
  let started = 0;
  let level = 0;

  function update(value) {
    level = value;
    const now = context.currentTime;
    if (!level) {
      if (source) {
        offset = (offset + now - started) % buffer.duration;
        gain.gain.setTargetAtTime(0, now, .035);
        source.stop(now + .22);
        source = null;
      }
      return;
    }
    if (!buffer) {
      if (!loading) {
        loading = fetch(new URL("./knowledge-gymnopedie.mp3?v=2", import.meta.url))
          .then(response => {
            if (!response.ok) throw new Error(response.statusText);
            return response.arrayBuffer();
          })
          .then(bytes => context.decodeAudioData(bytes))
          .then(decoded => {
            buffer = decoded;
            update(level);
          })
          .catch(error => {
            loading = null;
            console.warn("Could not load the knowledge map music", error);
          });
      }
      return;
    }
    const target = level / 100;
    if (source) {
      gain.gain.setTargetAtTime(target, now, .04);
      return;
    }
    gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(target, now, .75);
    gain.connect(context.destination);
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    started = now;
    source.start(now, offset);
  }
  return update;
}

function bindVolume(row, onUpdate, onCommit) {
  const key = "mathastro_tree_music";
  const initial = 40;
  const { label, percent, mute, slider } = row;
  const volumeKey = key + "_volume";
  let enabled = true;
  let volume = initial;
  let volumeBeforeDrag;
  let labels;

  function read() {
    try {
      // The old switch migration wrote only the flag. Explicit music
      // choices always save both the volume and the flag.
      const storedVolume = localStorage.getItem(volumeKey);
      enabled = storedVolume === null || localStorage.getItem(key) !== "off";
      const saved = Number(storedVolume);
      volume = Number.isInteger(saved) && saved > 0 && saved <= 100 ? saved : initial;
    } catch { /* Use in-memory settings when storage is blocked. */ }
  }
  read();

  function sync() {
    const value = enabled ? volume : 0;
    mute.dataset.muted = String(!enabled);
    mute.title = label.textContent + " " + (enabled ? labels.mute : labels.unmute);
    mute.setAttribute("aria-label", mute.title);
    if (slider.valueAsNumber !== value) slider.valueAsNumber = value;
    slider.setAttribute("aria-valuetext", value + "%");
    slider.style.setProperty("--volume", value + "%");
    percent.textContent = value + "%";
    onUpdate(value);
  }

  function save() {
    try {
      localStorage.setItem(volumeKey, String(volume));
      localStorage.setItem(key, enabled ? "on" : "off");
    } catch { /* The controls still work for this visit. */ }
    if (enabled) onCommit();
  }

  mute.addEventListener("click", () => {
    enabled = !enabled;
    sync();
    save();
  });
  slider.addEventListener("input", () => {
    volumeBeforeDrag ??= volume;
    enabled = slider.valueAsNumber > 0;
    volume = enabled ? slider.valueAsNumber : volumeBeforeDrag;
    sync();
  });
  // WebKit may send pointerup without change. Commit just once per gesture.
  function commitVolume() {
    if (volumeBeforeDrag === undefined) return;
    volumeBeforeDrag = undefined;
    save();
  }
  slider.addEventListener("pointerup", commitVolume);
  slider.addEventListener("change", commitVolume);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === volumeKey || event.key === null) {
      read();
      sync();
    }
  });
  return (translations, name) => {
    labels = translations;
    label.textContent = name;
    sync();
  };
}

export function installSounds(hero, { controls, toggle, panel, music }) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  let context, updateMusic;
  let musicLevel = 0;
  let launched = false, inView = true;

  function syncMusic() {
    updateMusic?.(launched && inView && !document.hidden ? musicLevel : 0);
  }

  // Create or resume the audio context only on a user gesture.
  function activate() {
    try {
      if (!context) {
        context = new Audio();
        updateMusic = createMusic(context);
      }
      if (context.state !== "running") context.resume().catch(error => {
        console.warn("Could not resume the knowledge map music", error);
      });
      return true;
    } catch {
      controls.hidden = true;
      return false;
    }
  }

  const labelMusic = bindVolume(music, value => {
    musicLevel = value;
    toggle.dataset.muted = String(!musicLevel);
    syncMusic();
  }, () => {
    if (launched && activate()) syncMusic();
  });

  function setExpanded(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  controls.hidden = false;
  toggle.addEventListener("click", () => setExpanded(panel.hidden));
  controls.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      setExpanded(false);
      toggle.focus({ preventScroll: true });
    }
  });
  function dismissOutside(event) {
    if (!panel.hidden && !controls.contains(event.target)) setExpanded(false);
  }
  document.addEventListener("pointerdown", dismissOutside, true);
  document.addEventListener("focusin", dismissOutside);

  hero.querySelector(".knowledge-launch").addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    launched = true;
    if (musicLevel && activate()) syncMusic();
  });

  // Retry on the next gesture if playback was blocked or interrupted.
  // Capture runs before the launch and volume handlers change their state.
  function retryMusic() {
    if (launched && musicLevel && !document.hidden && activate()) syncMusic();
  }
  hero.addEventListener("click", retryMusic, true);
  hero.addEventListener("keydown", retryMusic, true);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncMusic();
    }).observe(hero);
  }
  document.addEventListener("visibilitychange", syncMusic);
  window.addEventListener("pagehide", () => updateMusic?.(0));
  window.addEventListener("pageshow", syncMusic);
  return translations => {
    toggle.title = translations.label;
    toggle.setAttribute("aria-label", translations.label);
    labelMusic(translations, translations.music);
  };
}
