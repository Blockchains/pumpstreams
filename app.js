(() => {
  "use strict";

  // 1. NEVER-RESETTING SHARED VISITOR COUNTER (Abacus, same as billboardslots.com)
  const VISIT_MAX_KEY = "pumpstreams_visit_max";
  const VISIT_COUNTED_KEY = "pumpstreams_visit_counted";
  const VISIT_TIMEOUT_MS = 3500;
  const visitEl = document.getElementById("visitCount");

  function readStoredCount(k) {
    try { const n = Number(localStorage.getItem(k)); return Number.isFinite(n) && n > 0 ? n : 0; } catch { return 0; }
  }
  function writeStoredCount(k, n) {
    try { localStorage.setItem(k, String(n)); } catch { /* storage unavailable */ }
  }

  async function fetchAbacus(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), VISIT_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      if (!res.ok) throw new Error("counter unavailable");
      const value = (await res.json()).value;
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("counter unavailable");
      return value;
    } finally {
      clearTimeout(timer);
    }
  }

  (async () => {
    let counted = false;
    try { counted = sessionStorage.getItem(VISIT_COUNTED_KEY) === "1"; } catch { /* storage unavailable */ }
    const action = counted ? "get" : "hit";
    let value = null;
    try {
      value = await fetchAbacus("https://abacus.jasoncameron.dev/" + action + "/pumpstreams.com/homepage");
    } catch {
      // Offline fallback: last known shared count (never lower than what this browser has seen)
      value = readStoredCount(VISIT_MAX_KEY);
    }
    if (!counted) { try { sessionStorage.setItem(VISIT_COUNTED_KEY, "1"); } catch { /* storage unavailable */ } }
    const shown = Math.max(value || 0, readStoredCount(VISIT_MAX_KEY));
    if (shown > 0) {
      writeStoredCount(VISIT_MAX_KEY, shown);
      if (visitEl) visitEl.textContent = shown.toLocaleString();
    }
  })();

  // 2. TOAST HELPER
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  // 3. PUMP UP THE MUSIC ANTHEM + WEB AUDIO SYNTH + POP-AUTOPLAY + 3-LAYER VISUALIZER
  const TRACKS_META = {
    anthem: {
      title: "PUMP UP THE MUSIC",
      deckTitle: "PUMP UP THE MUSIC · OFFICIAL ANTHEM",
      sub: "Official Anthem",
      chip: "128 BPM · MP3",
      bpm: 128,
      type: "mp3"
    },
    acid: {
      title: "ACID BASSLINE",
      deckTitle: "ACID BASSLINE · 128 BPM",
      sub: "Web Audio Synth",
      chip: "128 BPM · SYNTH",
      bpm: 128,
      type: "synth",
      bass: [55, 55, 0, 55, 65.41, 0, 73.42, 55, 55, 0, 82.41, 73.42, 65.41, 0, 55, 49],
      arp:  [220, 0, 261.63, 329.63, 0, 293.66, 261.63, 0, 220, 329.63, 0, 392, 329.63, 0, 293.66, 261.63],
      wave: "sawtooth",
      cutoff: 1300
    },
    rave: {
      title: "RAVE SYNTH",
      deckTitle: "RAVE SYNTH · 136 BPM",
      sub: "Web Audio Synth",
      chip: "136 BPM · SYNTH",
      bpm: 136,
      type: "synth",
      bass: [61.74, 0, 61.74, 61.74, 73.42, 0, 82.41, 0, 61.74, 0, 92.5, 82.41, 73.42, 61.74, 0, 55],
      arp:  [246.94, 293.66, 369.99, 493.88, 369.99, 293.66, 440, 369.99, 246.94, 369.99, 493.88, 587.33, 493.88, 369.99, 329.63, 293.66],
      wave: "sawtooth",
      cutoff: 1850
    },
    electro: {
      title: "INDIE ELECTRO",
      deckTitle: "INDIE ELECTRO · 122 BPM",
      sub: "Web Audio Synth",
      chip: "122 BPM · SYNTH",
      bpm: 122,
      type: "synth",
      bass: [49, 0, 49, 0, 65.41, 0, 73.42, 65.41, 55, 0, 55, 0, 73.42, 0, 65.41, 55],
      arp:  [196, 246.94, 293.66, 0, 329.63, 293.66, 246.94, 0, 220, 261.63, 329.63, 0, 392, 329.63, 293.66, 246.94],
      wave: "square",
      cutoff: 1050
    }
  };

  const anthemAudio = document.getElementById("anthemAudio");
  const deckPlayBtn = document.getElementById("deckPlayBtn");
  const deckPlayIcon = document.getElementById("deckPlayIcon");
  const deckPlayLabel = document.getElementById("deckPlayLabel");
  const heroPlayBtn = document.getElementById("heroPlayBtn");
  const heroPlayIcon = document.getElementById("heroPlayIcon");
  const heroPlayText = document.getElementById("heroPlayText");
  const navAudioBtn = document.getElementById("navAudioBtn");
  const navAudioLabel = document.getElementById("navAudioLabel");
  const deckStatusBadge = document.getElementById("deckStatusBadge");
  const deckStatusText = document.getElementById("deckStatusText");
  const deckBpmReadout = document.getElementById("deckBpmReadout");
  const deckGrooveTitle = document.getElementById("deckGrooveTitle");
  const deckModeChip = document.getElementById("deckModeChip");
  const deckVolume = document.getElementById("deckVolume");
  const deckMuteBtn = document.getElementById("deckMuteBtn");
  const stepLeds = Array.from(document.querySelectorAll("#stepLeds span"));

  // Sticky Music Bar elements
  const musicBar = document.getElementById("musicBar");
  const unlockSoundPill = document.getElementById("unlockSoundPill");
  const barPlayBtn = document.getElementById("barPlayBtn");
  const barPlayIcon = document.getElementById("barPlayIcon");
  const barTrackTitle = document.getElementById("barTrackTitle");
  const barBpmPill = document.getElementById("barBpmPill");
  const barTrackSub = document.getElementById("barTrackSub");
  const barTimeReadout = document.getElementById("barTimeReadout");
  const barWaveWrap = document.getElementById("barWaveWrap");
  const barWaveCanvas = document.getElementById("barWaveCanvas");
  const barWaveCtx = barWaveCanvas ? barWaveCanvas.getContext("2d") : null;
  const barEqCanvas = document.getElementById("barEqCanvas");
  const barEqCtx = barEqCanvas ? barEqCanvas.getContext("2d") : null;
  const barMuteBtn = document.getElementById("barMuteBtn");
  const barVolume = document.getElementById("barVolume");

  let audioCtx = null;
  let synthGain = null;
  let mediaGain = null;
  let mediaSourceNode = null;
  let analyser = null;
  let freqData = null;
  let timeData = null;

  let currentTrackKey = "anthem";
  let isPlaying = false;
  let waitingForUnlock = false;
  let userExplicitlyPaused = false;
  let isMuted = false;
  let masterVol = 0.80;
  let stepIndex = 0;
  let stepTimer = null;
  let shockwaveEnergy = 0;

  function applyVolume() {
    const v = isMuted ? 0 : masterVol;
    if (anthemAudio) {
      anthemAudio.muted = isMuted;
      anthemAudio.volume = Math.max(0, Math.min(1, v));
    }
    if (mediaGain) mediaGain.gain.value = v;
    if (synthGain) synthGain.gain.value = v * 0.48;
    const pct = Math.round(masterVol * 100);
    if (deckVolume && Number(deckVolume.value) !== pct) deckVolume.value = String(pct);
    if (barVolume && Number(barVolume.value) !== pct) barVolume.value = String(pct);
    const icon = isMuted ? "🔇" : "🔊";
    if (deckMuteBtn) {
      deckMuteBtn.textContent = icon;
      deckMuteBtn.setAttribute("aria-pressed", String(isMuted));
    }
    if (barMuteBtn) {
      barMuteBtn.textContent = icon;
      barMuteBtn.setAttribute("aria-pressed", String(isMuted));
    }
  }

  function ensureAudioGraph() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audioCtx = new AC();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      timeData = new Uint8Array(analyser.fftSize);

      synthGain = audioCtx.createGain();
      mediaGain = audioCtx.createGain();
      synthGain.connect(analyser);
      mediaGain.connect(analyser);
      analyser.connect(audioCtx.destination);
      applyVolume();
    }
    if (anthemAudio && !mediaSourceNode && audioCtx) {
      try {
        mediaSourceNode = audioCtx.createMediaElementSource(anthemAudio);
        mediaSourceNode.connect(mediaGain);
      } catch {
        // Fallback: audio element plays directly if MediaElementSource cannot attach
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return true;
  }

  function triggerKick(time) {
    if (!audioCtx || !synthGain) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    g.gain.setValueAtTime(0.95, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(g);
    g.connect(synthGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  function triggerClap(time) {
    if (!audioCtx || !synthGain) return;
    const len = Math.floor(audioCtx.sampleRate * 0.12);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 1.1;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.45, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(synthGain);
    src.start(time);
  }

  function triggerHat(time, open) {
    if (!audioCtx || !synthGain) return;
    const dur = open ? 0.14 : 0.045;
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7200;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(open ? 0.2 : 0.13, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(synthGain);
    src.start(time);
  }

  function triggerSynth(time, freq, duration, wave, cutoff, gainLevel) {
    if (!audioCtx || !synthGain) return;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.Q.value = 5.5;
    filter.frequency.setValueAtTime(cutoff * 1.6, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.35), time + duration);
    g.gain.setValueAtTime(gainLevel, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(filter);
    filter.connect(g);
    g.connect(synthGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function runSynthStep() {
    if (!isPlaying || !audioCtx || currentTrackKey === "anthem") return;
    const groove = TRACKS_META[currentTrackKey];
    if (!groove || groove.type !== "synth") return;
    const now = audioCtx.currentTime;
    const s = stepIndex % 16;
    if (s % 4 === 0) triggerKick(now);
    if (s === 4 || s === 12) triggerClap(now);
    if (s % 2 === 1) triggerHat(now, s % 4 === 2);
    const bassNote = groove.bass[s];
    if (bassNote > 0) triggerSynth(now, bassNote, 0.16, groove.wave, groove.cutoff, 0.36);
    const arpNote = groove.arp[s];
    if (arpNote > 0) triggerSynth(now, arpNote, 0.13, "triangle", 2800, 0.16);
    stepIndex = (stepIndex + 1) % 16;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  }

  function syncAudioUI() {
    const meta = TRACKS_META[currentTrackKey] || TRACKS_META.anthem;
    const activePlay = isPlaying;

    if (deckPlayBtn) {
      deckPlayBtn.classList.toggle("playing", activePlay);
      deckPlayBtn.setAttribute("aria-pressed", String(activePlay));
    }
    if (deckPlayIcon) deckPlayIcon.textContent = activePlay ? "⏸" : "▶";
    if (deckPlayLabel) deckPlayLabel.textContent = activePlay ? "PAUSE ANTHEM" : "PLAY ANTHEM";
    if (heroPlayIcon) heroPlayIcon.textContent = activePlay ? "⏸" : "▶";
    if (heroPlayText) heroPlayText.textContent = activePlay ? "PAUSE ANTHEM" : "PUMP UP THE MUSIC";
    if (navAudioBtn) {
      navAudioBtn.classList.toggle("playing", activePlay);
      navAudioBtn.setAttribute("aria-pressed", String(activePlay));
    }
    if (navAudioLabel) navAudioLabel.textContent = activePlay ? "LIVE" : "PUMP";
    if (deckStatusBadge) deckStatusBadge.classList.toggle("active", activePlay || waitingForUnlock);
    if (deckStatusText) {
      deckStatusText.textContent = activePlay
        ? "LIVE PUMPING"
        : (waitingForUnlock ? "PULSE READY · TAP SOUND" : "DECK PAUSED");
    }
    if (deckBpmReadout) deckBpmReadout.textContent = meta.bpm + " BPM";
    if (deckGrooveTitle) deckGrooveTitle.textContent = meta.deckTitle;
    if (deckModeChip) deckModeChip.textContent = meta.chip;

    // Sticky Music Bar UI
    if (barPlayBtn) {
      barPlayBtn.classList.toggle("playing", activePlay);
      barPlayBtn.setAttribute("aria-pressed", String(activePlay));
    }
    if (barPlayIcon) barPlayIcon.textContent = activePlay ? "⏸" : "▶";
    if (barTrackTitle) barTrackTitle.textContent = meta.title;
    if (barBpmPill) barBpmPill.textContent = meta.bpm + " BPM";
    if (barTrackSub) barTrackSub.textContent = meta.sub;
    if (unlockSoundPill) unlockSoundPill.hidden = !waitingForUnlock;

    document.querySelectorAll(".groove-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.groove === currentTrackKey);
    });
    document.querySelectorAll(".bar-chip").forEach(b => {
      b.classList.toggle("active", b.dataset.groove === currentTrackKey);
    });
  }

  let isMutedAutoplay = false;

  function removeUnlockListeners() {
    window.removeEventListener("touchend", handleGlobalUnlock, true);
    window.removeEventListener("click", handleGlobalUnlock, true);
    window.removeEventListener("pointerup", handleGlobalUnlock, true);
    window.removeEventListener("keydown", handleGlobalUnlock, true);
  }

  function unlockWithSound() {
    if (!anthemAudio || userExplicitlyPaused) return;
    isMuted = false;
    ensureAudioGraph();
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    anthemAudio.muted = false;
    anthemAudio.volume = Math.max(0, Math.min(1, masterVol));
    if (mediaGain) mediaGain.gain.value = masterVol;
    if (synthGain) synthGain.gain.value = masterVol * 0.48;
    const p = anthemAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (!anthemAudio.muted && !anthemAudio.paused) {
          isPlaying = true;
          isMutedAutoplay = false;
          waitingForUnlock = false;
          removeUnlockListeners();
          applyVolume();
          syncAudioUI();
        }
      }).catch(() => {
        // Keep unlock listeners armed until a qualifying user gesture succeeds
      });
    } else if (!anthemAudio.muted && !anthemAudio.paused) {
      isPlaying = true;
      isMutedAutoplay = false;
      waitingForUnlock = false;
      removeUnlockListeners();
      applyVolume();
      syncAudioUI();
    }
  }

  function handleGlobalUnlock(e) {
    if (!waitingForUnlock || userExplicitlyPaused) {
      removeUnlockListeners();
      return;
    }
    if (e && e.target && e.target.closest && e.target.closest("#deckPlayBtn, #heroPlayBtn, #navAudioBtn, #barPlayBtn, #deckMuteBtn, #barMuteBtn")) {
      return;
    }
    unlockWithSound();
  }

  function armGlobalUnlock() {
    waitingForUnlock = true;
    syncAudioUI();
    window.addEventListener("touchend", handleGlobalUnlock, { capture: true, passive: true });
    window.addEventListener("click", handleGlobalUnlock, { capture: true, passive: true });
    window.addEventListener("pointerup", handleGlobalUnlock, { capture: true, passive: true });
    window.addEventListener("keydown", handleGlobalUnlock, { capture: true });
  }

  function startPlayback(isAutoAttempt) {
    userExplicitlyPaused = false;
    clearInterval(stepTimer);
    stepTimer = null;

    if (currentTrackKey === "anthem") {
      if (!anthemAudio) return;
      ensureAudioGraph();
      if (!isAutoAttempt) isMuted = false;
      anthemAudio.muted = isMuted;
      anthemAudio.volume = isMuted ? 0 : Math.max(0, Math.min(1, masterVol));
      if (mediaGain) mediaGain.gain.value = isMuted ? 0 : masterVol;
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      const playPromise = anthemAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(() => {
          if (!anthemAudio.muted && !anthemAudio.paused) {
            isPlaying = true;
            isMutedAutoplay = false;
            waitingForUnlock = false;
            removeUnlockListeners();
            applyVolume();
            syncAudioUI();
          }
        }).catch(() => {
          if (isAutoAttempt) {
            isMutedAutoplay = true;
            anthemAudio.muted = true;
            const mp = anthemAudio.play();
            if (mp && typeof mp.then === "function") {
              mp.then(() => {
                isPlaying = false;
                armGlobalUnlock();
              }).catch(() => {
                isPlaying = false;
                armGlobalUnlock();
              });
            } else {
              isPlaying = false;
              armGlobalUnlock();
            }
          } else {
            isPlaying = false;
            syncAudioUI();
          }
        });
      } else {
        isPlaying = !anthemAudio.paused && !anthemAudio.muted;
        isMutedAutoplay = false;
        waitingForUnlock = false;
        removeUnlockListeners();
        syncAudioUI();
      }
    } else {
      if (anthemAudio && !anthemAudio.paused) anthemAudio.pause();
      if (!ensureAudioGraph()) {
        showToast("Web Audio unavailable in this browser.");
        return;
      }
      isPlaying = true;
      waitingForUnlock = false;
      removeUnlockListeners();
      const groove = TRACKS_META[currentTrackKey];
      const stepMs = (60 / groove.bpm / 4) * 1000;
      runSynthStep();
      stepTimer = setInterval(runSynthStep, stepMs);
      syncAudioUI();
    }
  }

  function stopPlayback() {
    userExplicitlyPaused = true;
    waitingForUnlock = false;
    removeUnlockListeners();
    isPlaying = false;
    clearInterval(stepTimer);
    stepTimer = null;
    if (anthemAudio && !anthemAudio.paused) anthemAudio.pause();
    syncAudioUI();
  }

  function togglePlayback() {
    if (waitingForUnlock || isMutedAutoplay) {
      unlockWithSound();
      return;
    }
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback(false);
    }
  }

  function selectTrack(key) {
    if (!TRACKS_META[key]) return;
    currentTrackKey = key;
    syncAudioUI();
    startPlayback(false);
  }

  [deckPlayBtn, heroPlayBtn, navAudioBtn, barPlayBtn].forEach(btn => {
    if (btn) btn.addEventListener("click", togglePlayback);
  });

  if (unlockSoundPill) {
    unlockSoundPill.addEventListener("click", (e) => {
      e.stopPropagation();
      waitingForUnlock = false;
      removeUnlockListeners();
      startPlayback(false);
    });
  }

  document.querySelectorAll(".groove-btn, .bar-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      selectTrack(btn.dataset.groove);
    });
  });

  [deckVolume, barVolume].forEach(slider => {
    if (!slider) return;
    slider.addEventListener("input", () => {
      masterVol = Number(slider.value) / 100;
      if (masterVol > 0 && isMuted) isMuted = false;
      applyVolume();
    });
  });

  [deckMuteBtn, barMuteBtn].forEach(btn => {
    if (!btn) return;
    btn.addEventListener("click", () => {
      if (waitingForUnlock || isMutedAutoplay) {
        unlockWithSound();
        return;
      }
      isMuted = !isMuted;
      applyVolume();
    });
  });

  function playTrackPreview(notes) {
    if (!ensureAudioGraph()) return;
    const now = audioCtx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      triggerSynth(t, freq, 0.18, "sawtooth", 1900, 0.25);
      if (idx % 2 === 0) triggerKick(t);
    });
  }

  // Interactive Shockwave Trigger (fired on ⚡ PUMP +1)
  const ripples = [];
  function spawnRipple(x, y, color, maxR) {
    ripples.push({ x, y, r: 6, maxR: maxR || 110, alpha: 0.95, color: color || "#C8FF00" });
    if (ripples.length > 26) ripples.shift();
  }

  function triggerShockwave() {
    shockwaveEnergy = 1.0;
    if (musicBar) {
      musicBar.classList.remove("shockwave");
      void musicBar.offsetWidth;
      musicBar.classList.add("shockwave");
    }
    if (vizCanvas) {
      spawnRipple(vizCanvas.width * 0.5, vizCanvas.height * 0.5, "#C8FF00", vizCanvas.width * 0.45);
      spawnRipple(vizCanvas.width * 0.5, vizCanvas.height * 0.5, "#FF2A85", vizCanvas.width * 0.32);
    }
  }

  // Pre-generate 64 deterministic club waveform bar heights for the Sticky Music Bar progress wave
  const BAR_WAVE_COUNT = 64;
  const barWaveProfile = Array.from({ length: BAR_WAVE_COUNT }, (_, i) => {
    const p = i / (BAR_WAVE_COUNT - 1);
    const dropBoost = p >= 0.48 && p <= 0.88 ? 1.25 : 0.88;
    const base = 0.28 + 0.55 * Math.abs(Math.sin(i * 0.55 + 0.4)) * (0.65 + 0.35 * Math.cos(i * 1.15));
    return Math.min(1, base * dropBoost);
  });

  // Hero Visualizer Canvas Interaction (Hover Ripples + Click/Drag Scrub)
  const vizCanvas = document.getElementById("visualizerCanvas");
  const vizCtx = vizCanvas ? vizCanvas.getContext("2d") : null;
  let vizHoverX = -1;
  let vizHoverY = -1;
  let vizPointerDown = false;
  let lastRippleMs = 0;

  function scrubAnthemToRatio(ratio) {
    const clamped = Math.max(0, Math.min(0.998, ratio));
    if (currentTrackKey === "anthem" && anthemAudio) {
      const dur = Number.isFinite(anthemAudio.duration) && anthemAudio.duration > 0 ? anthemAudio.duration : 30;
      anthemAudio.currentTime = clamped * dur;
      if (!isPlaying) startPlayback(false);
    } else {
      // In synth mode, clicking spawns an interactive neon synth accent
      if (!isPlaying) startPlayback(false);
      else if (audioCtx) {
        const freq = 220 * Math.pow(2, clamped * 1.5);
        triggerSynth(audioCtx.currentTime, freq, 0.16, "sawtooth", 2600, 0.22);
      }
    }
  }

  if (vizCanvas) {
    const getCanvasCoords = (e) => {
      const rect = vizCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * vizCanvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * vizCanvas.height;
      return { x, y, ratio: (e.clientX - rect.left) / rect.width };
    };

    vizCanvas.addEventListener("pointermove", (e) => {
      const pt = getCanvasCoords(e);
      vizHoverX = pt.x;
      vizHoverY = pt.y;
      const now = performance.now();
      if (now - lastRippleMs > 48) {
        lastRippleMs = now;
        const col = pt.ratio < 0.38 ? "#C8FF00" : (pt.ratio < 0.72 ? "#FF2A85" : "#8B3DFF");
        spawnRipple(pt.x, pt.y, col, 64);
      }
      if (vizPointerDown) scrubAnthemToRatio(pt.ratio);
    });

    vizCanvas.addEventListener("pointerdown", (e) => {
      vizPointerDown = true;
      const pt = getCanvasCoords(e);
      vizHoverX = pt.x;
      vizHoverY = pt.y;
      spawnRipple(pt.x, pt.y, "#C8FF00", 120);
      scrubAnthemToRatio(pt.ratio);
    });

    window.addEventListener("pointerup", () => {
      vizPointerDown = false;
    });

    vizCanvas.addEventListener("pointerleave", () => {
      vizHoverX = -1;
      vizHoverY = -1;
    });
  }

  // Sticky Music Bar Waveform Scrubbing
  let barWaveDragging = false;
  function handleBarWavePointer(e) {
    if (!barWaveWrap) return;
    const rect = barWaveWrap.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    scrubAnthemToRatio(ratio);
  }
  if (barWaveWrap) {
    barWaveWrap.addEventListener("pointerdown", (e) => {
      barWaveDragging = true;
      handleBarWavePointer(e);
    });
    window.addEventListener("pointermove", (e) => {
      if (barWaveDragging) handleBarWavePointer(e);
    });
    window.addEventListener("pointerup", () => {
      barWaveDragging = false;
    });
  }

  // 60fps Master Visualizer Loop (Hero Soundwave + EQ Spectrum + Sticky Bar 16-bar EQ + Animated Waveform Progress)
  const HERO_BARS = 48;
  const peakCaps = new Float32Array(HERO_BARS);
  const startTimeMs = performance.now();

  function drawAllVisualizers(nowMs) {
    requestAnimationFrame(drawAllVisualizers);

    const meta = TRACKS_META[currentTrackKey] || TRACKS_META.anthem;
    const elapsedSec = (nowMs - startTimeMs) / 1000;
    const beatsPerSec = meta.bpm / 60;
    const beatPos = elapsedSec * beatsPerSec;
    const beatFrac = beatPos % 1;
    // Punchy 128 BPM kick envelope (peaks sharply on every beat!)
    const synthKick = Math.pow(Math.max(0, 1 - beatFrac * 2.3), 2.1);

    // Decay shockwave
    shockwaveEnergy *= 0.91;

    // Check if live FFT audio is actively flowing
    let hasLiveFft = false;
    if (isPlaying && analyser && freqData && timeData && audioCtx && audioCtx.state === "running") {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += freqData[i];
      hasLiveFft = sum > 10;
    }

    // Compute normalized spectrum array (48 bins) + bass energy
    const spec = new Float32Array(HERO_BARS);
    let bassAccum = 0;
    for (let i = 0; i < HERO_BARS; i++) {
      let val;
      if (hasLiveFft) {
        const idx = Math.min(freqData.length - 1, Math.floor((i / HERO_BARS) * (freqData.length * 0.82)));
        val = freqData[idx] / 255;
      } else {
        // Locked 128 BPM neon pulse from millisecond 0 (subtle if explicitly paused, pumping if autoplay-ready/live)
        const amp = userExplicitlyPaused ? 0.24 : 0.88;
        const lowWeight = Math.max(0.25, 1 - (i / HERO_BARS) * 0.65);
        const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2 + i * 0.36) * Math.cos(elapsedSec * 2.1 - i * 0.14);
        val = Math.min(1, (0.14 + synthKick * 0.62 * lowWeight + wave * 0.32) * amp);
      }
      val = Math.min(1, val + shockwaveEnergy * 0.38);
      spec[i] = val;
      if (i < 8) bassAccum += val;
    }

    const bassEnergy = Math.min(1, (bassAccum / 8) * 1.15 + shockwaveEnergy * 0.45);
    document.documentElement.style.setProperty("--beat-energy", bassEnergy.toFixed(3));

    // Animate Step LEDs in sync with BPM
    if (!userExplicitlyPaused) {
      const ledIdx = Math.floor(beatPos * 2) % 8;
      const onDownbeat = Math.floor(beatPos * 2) % 2 === 0;
      stepLeds.forEach((led, i) => {
        led.classList.toggle("lit", i === ledIdx && !onDownbeat);
        led.classList.toggle("lit-accent", i === ledIdx && onDownbeat);
      });
    } else {
      stepLeds.forEach(led => led.classList.remove("lit", "lit-accent"));
    }

    // --- LAYER 1: HERO DUAL-LAYER SOUNDWAVE & NEON EQ SPECTRUM CANVAS ---
    if (vizCtx && vizCanvas) {
      const W = vizCanvas.width;
      const H = vizCanvas.height;
      vizCtx.fillStyle = "rgba(6, 6, 12, 0.36)";
      vizCtx.fillRect(0, 0, W, H);

      // Pulsing radial bass ring behind center
      const ringR = 36 + bassEnergy * 74;
      const ringGrad = vizCtx.createRadialGradient(W * 0.5, H * 0.52, 6, W * 0.5, H * 0.52, ringR * 1.5);
      ringGrad.addColorStop(0, "rgba(200, 255, 0, " + (0.06 + bassEnergy * 0.16).toFixed(3) + ")");
      ringGrad.addColorStop(0.55, "rgba(255, 42, 133, " + (0.05 + bassEnergy * 0.14).toFixed(3) + ")");
      ringGrad.addColorStop(1, "rgba(6, 6, 12, 0)");
      vizCtx.fillStyle = ringGrad;
      vizCtx.fillRect(0, 0, W, H);

      vizCtx.beginPath();
      vizCtx.arc(W * 0.5, H * 0.52, ringR, 0, Math.PI * 2);
      vizCtx.strokeStyle = "rgba(200, 255, 0, " + (0.14 + bassEnergy * 0.32).toFixed(3) + ")";
      vizCtx.lineWidth = 1.5 + bassEnergy * 2;
      vizCtx.stroke();

      // 48 Neon Spectrum Bars with hover boost & peak-hold caps
      const padX = 18;
      const barStep = (W - padX * 2) / HERO_BARS;
      const barW = Math.max(4, barStep - 3);
      for (let i = 0; i < HERO_BARS; i++) {
        const x = padX + i * barStep;
        let boost = 0;
        if (vizHoverX >= 0) {
          const dist = Math.abs(vizHoverX - (x + barW * 0.5));
          if (dist < 46) boost = (1 - dist / 46) * 0.28;
        }
        const norm = Math.min(1, spec[i] + boost);
        if (norm > peakCaps[i]) peakCaps[i] = norm;
        else peakCaps[i] = Math.max(norm, peakCaps[i] - 0.012);

        const bh = Math.max(6, norm * (H - 64));
        const y = H - 22 - bh;
        const t = i / (HERO_BARS - 1);
        const grad = vizCtx.createLinearGradient(x, y, x, H - 22);
        if (t < 0.36) {
          grad.addColorStop(0, "#C8FF00");
          grad.addColorStop(1, "rgba(200, 255, 0, 0.12)");
        } else if (t < 0.7) {
          grad.addColorStop(0, "#FF2A85");
          grad.addColorStop(1, "rgba(255, 42, 133, 0.12)");
        } else {
          grad.addColorStop(0, "#8B3DFF");
          grad.addColorStop(1, "rgba(139, 61, 255, 0.14)");
        }
        vizCtx.fillStyle = grad;
        vizCtx.beginPath();
        if (vizCtx.roundRect) vizCtx.roundRect(x, y, barW, bh, [4, 4, 0, 0]);
        else vizCtx.rect(x, y, barW, bh);
        vizCtx.fill();

        // Peak-hold cap
        const capY = H - 22 - Math.max(6, peakCaps[i] * (H - 64)) - 4;
        vizCtx.fillStyle = boost > 0.1 ? "#C8FF00" : "rgba(255, 255, 255, 0.9)";
        vizCtx.fillRect(x, capY, barW, 2.2);
      }

      // Mirrored Glowing Neon Waveform Ribbon across center
      const midY = H * 0.44;
      const samples = 96;
      vizCtx.save();
      vizCtx.lineWidth = 2.4;
      vizCtx.shadowBlur = 14;
      vizCtx.shadowColor = "#C8FF00";
      const waveGrad = vizCtx.createLinearGradient(0, 0, W, 0);
      waveGrad.addColorStop(0, "#C8FF00");
      waveGrad.addColorStop(0.5, "#FF2A85");
      waveGrad.addColorStop(1, "#8B3DFF");
      vizCtx.strokeStyle = waveGrad;
      vizCtx.beginPath();
      for (let i = 0; i < samples; i++) {
        const px = (i / (samples - 1)) * W;
        let v;
        if (hasLiveFft) {
          const ti = Math.floor((i / samples) * timeData.length);
          v = (timeData[ti] - 128) / 128;
        } else {
          const amp = (userExplicitlyPaused ? 0.15 : 0.45) + bassEnergy * 0.42;
          v = (Math.sin(i * 0.28 + elapsedSec * 9.5) * 0.55 + Math.sin(i * 0.62 - elapsedSec * 14) * 0.35) * amp;
        }
        const py = midY + v * (32 + bassEnergy * 24);
        if (i === 0) vizCtx.moveTo(px, py);
        else vizCtx.lineTo(px, py);
      }
      vizCtx.stroke();

      // Subtle mirrored echo ribbon
      vizCtx.globalAlpha = 0.36;
      vizCtx.lineWidth = 1.4;
      vizCtx.shadowColor = "#FF2A85";
      vizCtx.beginPath();
      for (let i = 0; i < samples; i++) {
        const px = (i / (samples - 1)) * W;
        let v;
        if (hasLiveFft) {
          const ti = Math.floor((i / samples) * timeData.length);
          v = -((timeData[ti] - 128) / 128);
        } else {
          const amp = (userExplicitlyPaused ? 0.12 : 0.38) + bassEnergy * 0.35;
          v = -(Math.sin(i * 0.28 + elapsedSec * 9.5) * 0.5 + Math.cos(i * 0.5 - elapsedSec * 11) * 0.3) * amp;
        }
        const py = midY + v * (24 + bassEnergy * 20);
        if (i === 0) vizCtx.moveTo(px, py);
        else vizCtx.lineTo(px, py);
      }
      vizCtx.stroke();
      vizCtx.restore();

      // Interactive Neon Ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.2;
        rp.alpha *= 0.92;
        if (rp.alpha < 0.03 || rp.r > rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        vizCtx.save();
        vizCtx.globalAlpha = rp.alpha;
        vizCtx.strokeStyle = rp.color;
        vizCtx.lineWidth = 2;
        vizCtx.beginPath();
        vizCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        vizCtx.stroke();
        vizCtx.restore();
      }

      // Playhead line for Anthem MP3
      if (currentTrackKey === "anthem" && anthemAudio) {
        const dur = Number.isFinite(anthemAudio.duration) && anthemAudio.duration > 0 ? anthemAudio.duration : 30;
        const prog = Math.max(0, Math.min(1, anthemAudio.currentTime / dur));
        const px = padX + prog * (W - padX * 2);
        vizCtx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        vizCtx.lineWidth = 1.5;
        vizCtx.beginPath();
        vizCtx.moveTo(px, 32);
        vizCtx.lineTo(px, H - 22);
        vizCtx.stroke();
      }

      // Hover scrub laser line
      if (vizHoverX >= 0) {
        vizCtx.strokeStyle = "rgba(200, 255, 0, 0.65)";
        vizCtx.lineWidth = 1;
        vizCtx.setLineDash([4, 4]);
        vizCtx.beginPath();
        vizCtx.moveTo(vizHoverX, 30);
        vizCtx.lineTo(vizHoverX, H - 22);
        vizCtx.stroke();
        vizCtx.setLineDash([]);
      }
    }

    // --- LAYER 2: STICKY MUSIC BAR 16-BAR MINI NEON EQUALIZER ---
    if (barEqCtx && barEqCanvas) {
      const EW = barEqCanvas.width;
      const EH = barEqCanvas.height;
      barEqCtx.clearRect(0, 0, EW, EH);
      const eqBars = 16;
      const step = EW / eqBars;
      for (let i = 0; i < eqBars; i++) {
        const sIdx = Math.min(HERO_BARS - 1, Math.floor((i / eqBars) * HERO_BARS));
        const h = Math.max(3, spec[sIdx] * (EH - 2));
        const t = i / (eqBars - 1);
        barEqCtx.fillStyle = t < 0.4 ? "#C8FF00" : (t < 0.75 ? "#FF2A85" : "#8B3DFF");
        barEqCtx.fillRect(i * step + 1, EH - h, Math.max(2, step - 2), h);
      }
    }

    // --- LAYER 3: STICKY MUSIC BAR ANIMATED WAVEFORM PROGRESS BAR ---
    if (barWaveCtx && barWaveCanvas) {
      const WW = barWaveCanvas.width;
      const WH = barWaveCanvas.height;
      barWaveCtx.clearRect(0, 0, WW, WH);

      let progress = 0;
      if (currentTrackKey === "anthem" && anthemAudio) {
        const dur = Number.isFinite(anthemAudio.duration) && anthemAudio.duration > 0 ? anthemAudio.duration : 30;
        progress = Math.max(0, Math.min(1, anthemAudio.currentTime / dur));
        if (barTimeReadout) {
          barTimeReadout.textContent = formatTime(anthemAudio.currentTime) + " / " + formatTime(dur);
        }
      } else {
        progress = (elapsedSec * 0.12) % 1;
        if (barTimeReadout) {
          barTimeReadout.textContent = "LIVE · " + meta.bpm + " BPM";
        }
      }

      const step = WW / BAR_WAVE_COUNT;
      const bw = Math.max(2, step - 2);
      for (let i = 0; i < BAR_WAVE_COUNT; i++) {
        const p = i / (BAR_WAVE_COUNT - 1);
        const sIdx = Math.min(HERO_BARS - 1, Math.floor(p * HERO_BARS));
        const liveBounce = 0.72 + spec[sIdx] * 0.45;
        const h = Math.max(4, Math.min(WH - 4, barWaveProfile[i] * liveBounce * (WH - 6)));
        const y = (WH - h) * 0.5;
        const played = p <= progress;
        if (played) {
          barWaveCtx.fillStyle = p < 0.55 ? "#C8FF00" : "#FF2A85";
        } else {
          barWaveCtx.fillStyle = "rgba(164, 168, 194, 0.28)";
        }
        barWaveCtx.fillRect(i * step + 1, y, bw, h);
      }

      // Playhead glow cursor
      const cx = progress * WW;
      barWaveCtx.fillStyle = "#FFFFFF";
      barWaveCtx.fillRect(Math.max(0, Math.min(WW - 2, cx - 1)), 2, 2, WH - 4);
    }
  }

  // Initialize volume, UI, 60fps visualizer, and attempt pop-autoplay on load + pageshow!
  applyVolume();
  syncAudioUI();
  requestAnimationFrame(drawAllVisualizers);
  startPlayback(true);
  ["load", "pageshow"].forEach(evt => {
    window.addEventListener(evt, () => {
      if (!isPlaying && !userExplicitlyPaused && currentTrackKey === "anthem") {
        startPlayback(true);
      }
    });
  });

  // 4. 7-DAY PUMP WEEK LIVE COUNTDOWN
  const CYCLE_MS = 7 * 24 * 60 * 60 * 1000;
  const cdDays = document.getElementById("cdDays");
  const cdHours = document.getElementById("cdHours");
  const cdMins = document.getElementById("cdMins");
  const cdSecs = document.getElementById("cdSecs");
  function updateCountdown() {
    const rem = CYCLE_MS - (Date.now() % CYCLE_MS);
    const d = Math.floor(rem / 86400000);
    const h = Math.floor((rem % 86400000) / 3600000);
    const m = Math.floor((rem % 3600000) / 60000);
    const s = Math.floor((rem % 60000) / 1000);
    if (cdDays) cdDays.textContent = String(d).padStart(2, "0");
    if (cdHours) cdHours.textContent = String(h).padStart(2, "0");
    if (cdMins) cdMins.textContent = String(m).padStart(2, "0");
    if (cdSecs) cdSecs.textContent = String(s).padStart(2, "0");
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // 5. INTERACTIVE PUMP WEEK LEADERBOARD
  const LB_STORAGE_KEY = "pumpstreams_leaderboard_v1";
  const DEFAULT_TRACKS = [
    { id: "neonpulse", title: "Neon Pulse", artist: "Vex & The Static", ticker: "$NEONPULSE", chant: "FEEL THE PULSE · SEND IT TO #1", votes: 4820, crowd: 1940, targetStreams: 100000, streams: 84200, riff: [220, 261.63, 329.63, 440, 392, 329.63] },
    { id: "subbass", title: "Subbass Cathedral", artist: "Kora Lin", ticker: "$SUBBASS", chant: "DROP THE FLOOR · PUMP THE SUB", votes: 4310, crowd: 1620, targetStreams: 100000, streams: 73500, riff: [146.83, 174.61, 220, 293.66, 261.63, 220] },
    { id: "staticlove", title: "Static Love", artist: "Motel 99", ticker: "$STATICLOVE", chant: "LOUD ON REPEAT · INDIE TAKES THE CHART", votes: 3890, crowd: 1410, targetStreams: 80000, streams: 54400, riff: [196, 246.94, 293.66, 392, 329.63, 293.66] },
    { id: "nightdrive", title: "Nightdrive 09", artist: "Echo Syndicate", ticker: "$NIGHTDRIVE", chant: "502K ENERGY · ALL GAS NO LABELS", votes: 3250, crowd: 1185, targetStreams: 80000, streams: 46800, riff: [164.81, 196, 246.94, 329.63, 293.66, 246.94] }
  ];

  function loadTracks() {
    try {
      const raw = localStorage.getItem(LB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_TRACKS.map(t => Object.assign({}, t));
  }

  function saveTracks(list) {
    try { localStorage.setItem(LB_STORAGE_KEY, JSON.stringify(list)); } catch {}
  }

  let tracks = loadTracks();
  const lbContainer = document.getElementById("leaderboardList");

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
    showToast(label || "Copied to clipboard!");
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(label || "Copied to clipboard!"),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function renderLeaderboard(flashId) {
    if (!lbContainer) return;
    tracks.sort((a, b) => b.votes - a.votes);
    lbContainer.innerHTML = "";
    tracks.forEach((track, idx) => {
      const pct = Math.min(100, Math.round((track.streams / track.targetStreams) * 100));
      const row = document.createElement("article");
      row.className = "lb-row" + (idx === 0 ? " rank-1" : "") + (track.id === flashId ? " flash" : "");
      row.dataset.id = track.id;
      row.innerHTML =
        "<div class=\"lb-rank\">#" + (idx + 1) + "</div>" +
        "<div class=\"lb-meta\">" +
          "<div class=\"lb-title-line\"><span class=\"lb-track\"></span><span class=\"lb-ticker\"></span></div>" +
          "<div class=\"lb-artist\"></div>" +
          "<div class=\"lb-chant\"></div>" +
        "</div>" +
        "<div class=\"lb-progress-wrap\">" +
          "<div class=\"lb-stats-row\"><span class=\"lb-crowd\">" + track.votes.toLocaleString() + " votes · " + track.crowd.toLocaleString() + " crowd</span><span class=\"lb-target\">" + pct + "% of " + (track.targetStreams / 1000).toFixed(0) + "K target</span></div>" +
          "<div class=\"lb-bar\"><div class=\"lb-bar-fill\" style=\"width:" + pct + "%\"></div></div>" +
        "</div>" +
        "<div class=\"lb-actions\">" +
          "<button type=\"button\" class=\"btn btn-outline btn-sm\" data-action=\"preview\">▶ Beat</button>" +
          "<button type=\"button\" class=\"btn btn-ghost btn-sm\" data-action=\"chant\">Copy Chant</button>" +
          "<button type=\"button\" class=\"btn btn-pump btn-sm\" data-action=\"pump\">⚡ PUMP +1</button>" +
        "</div>";
      row.querySelector(".lb-track").textContent = track.title;
      row.querySelector(".lb-ticker").textContent = track.ticker;
      row.querySelector(".lb-artist").textContent = track.artist;
      row.querySelector(".lb-chant").textContent = "“" + track.chant + "”";
      row.querySelector("[data-action=preview]").addEventListener("click", () => {
        playTrackPreview(track.riff || [220, 261.63, 329.63, 440, 392, 329.63]);
        showToast("Previewing " + track.ticker + " riff!");
      });
      row.querySelector("[data-action=chant]").addEventListener("click", () => {
        copyText(track.ticker + " — " + track.chant + " | pumpstreams.com", "Chant copied: " + track.ticker);
      });
      row.querySelector("[data-action=pump]").addEventListener("click", () => {
        track.votes += 1;
        track.crowd += 1;
        track.streams = Math.min(track.targetStreams, track.streams + 250);
        saveTracks(tracks);
        renderLeaderboard(track.id);
        triggerShockwave();
        showToast("Pumped " + track.ticker + "! (" + track.votes.toLocaleString() + " votes)");
      });
      lbContainer.appendChild(row);
    });
  }
  renderLeaderboard();

  // 6. PICK YOUR ROLE INTERACTIVE TABS
  const rolePanel = document.getElementById("rolePanel");
  const ROLE_DATA = {
    pumper: {
      title: "PUMPER — Stream it. Share it. Spread it.",
      body: "Turn a great indie track into a 7-day movement. Grab the day-one meme kit, drop the one-line chant across feeds, and push the stream counter past the Pump Week target.",
      ctaLabel: "JUMP TO LEADERBOARD",
      ctaHref: "#leaderboard",
      extraHtml: "<div class=\"role-sim-box\"><label>QUICK PUMP SHARE</label><p style=\"font-size:13.5px;color:#A4A8C2;margin:0 0 12px;\">Copy the PumpStreams chant and share it with your crew.</p><button type=\"button\" class=\"btn btn-primary btn-sm\" id=\"pumperShareBtn\">COPY REBELLION CHANT</button></div>"
    },
    selector: {
      title: "SELECTOR — Hold the coin. Vote it in.",
      body: "Every nominated track has a fixed 1,000,000,000 community coin. Voting weight is capped per wallet so the crowd — not a single whale — decides which artist the fund backs.",
      ctaLabel: "READ TOKEN SPEC",
      ctaHref: "#coin-spec",
      extraHtml: "<div class=\"role-sim-box\"><label for=\"capSimInput\">CAPPED-WEIGHT VOTE SIMULATOR (PER WALLET)</label><input type=\"number\" id=\"capSimInput\" min=\"1\" step=\"any\" placeholder=\"Enter coin balance, e.g. 2500000\"><div class=\"sim-result\" id=\"capSimResult\">Enter a balance to preview your capped square-root vote power (max 1.00% cap per wallet).</div></div>"
    },
    scout: {
      title: "SCOUT — Find the artist nobody else has.",
      body: "Spot the track before the labels do. Nominate an indie release, spin up its $TRACKNAME coin concept and day-one meme card, and earn public Scout Badges when it takes off.",
      ctaLabel: "OPEN SCOUT STUDIO",
      ctaHref: "#studio",
      extraHtml: "<div class=\"role-sim-box\"><label>SCOUT BADGE CREDIT</label><p style=\"font-size:13.5px;color:#A4A8C2;margin:0;\">First scout to nominate a winning Pump Week track receives permanent on-site credit and Season Finale voting status.</p></div>"
    },
    artist: {
      title: "ARTIST — Get a stage you could not buy.",
      body: "Win Pump Week and the catalogue-royalty fund backs your visuals, remixes, live shows, and playlist pitches — with transparent on-chain spend proof and artist conflict-of-interest disclosure.",
      ctaLabel: "SEE WHAT THE FUND BACKS",
      ctaHref: "#coin-spec",
      extraHtml: "<div class=\"role-sim-box\"><label>CAMPAIGN BUDGET COVERAGE</label><p style=\"font-size:13.5px;color:#A4A8C2;margin:0;\">Visuals · Remixes · Production · Live Shows · Playlist Pitches — all spend, votes and results published publicly.</p></div>"
    }
  };

  function renderRole(roleKey) {
    const r = ROLE_DATA[roleKey] || ROLE_DATA.pumper;
    if (!rolePanel) return;
    rolePanel.innerHTML =
      "<div class=\"role-panel-grid\">" +
        "<div><h3>" + r.title + "</h3><p>" + r.body + "</p><a href=\"" + r.ctaHref + "\" class=\"btn btn-outline btn-sm\">" + r.ctaLabel + " →</a></div>" +
        "<div>" + r.extraHtml + "</div>" +
      "</div>";
    const shareBtn = document.getElementById("pumperShareBtn");
    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        copyText("PUMP UP THE MUSIC. FANS CHOOSE. INDIE WINS. — https://pumpstreams.com", "Rebellion chant copied!");
      });
    }
    const capInput = document.getElementById("capSimInput");
    const capResult = document.getElementById("capSimResult");
    if (capInput && capResult) {
      capInput.addEventListener("input", () => {
        const val = parseFloat(capInput.value);
        if (!Number.isFinite(val) || val <= 0) {
          capResult.textContent = "Enter a balance to preview your capped square-root vote power (max 1.00% cap per wallet).";
          return;
        }
        const supply = 1000000000;
        const maxPerWallet = supply * 0.01;
        const effective = Math.min(val, maxPerWallet);
        const weight = Math.round(Math.sqrt(effective));
        const capped = val > maxPerWallet;
        capResult.innerHTML = "Effective balance: <strong>" + effective.toLocaleString() + "</strong> · Vote power: <strong>" + weight.toLocaleString() + " pts</strong>" + (capped ? " (wallet cap applied)" : "");
      });
    }
  }

  document.querySelectorAll(".role-card").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.role;
      document.querySelectorAll(".role-card").forEach(b => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderRole(key);
    });
  });
  renderRole("pumper");

  // 7. SCOUT NOMINATION & HTML5 CANVAS PNG MEME CARD STUDIO
  const trackTitleInput = document.getElementById("trackTitleInput");
  const artistNameInput = document.getElementById("artistNameInput");
  const chantInput = document.getElementById("chantInput");
  const studioTickerBadge = document.getElementById("studioTickerBadge");
  const studioForm = document.getElementById("studioForm");
  const studioStatus = document.getElementById("studioStatus");
  const downloadMemeBtn = document.getElementById("downloadMemeBtn");
  const copyStudioChantBtn = document.getElementById("copyStudioChantBtn");
  const memeCanvas = document.getElementById("memeCanvas");
  const memeCtx = memeCanvas ? memeCanvas.getContext("2d") : null;

  const PALETTES = {
    lime:    { primary: "#C8FF00", secondary: "#FF2A85", glow: "rgba(200, 255, 0, 0.25)" },
    magenta: { primary: "#FF2A85", secondary: "#C8FF00", glow: "rgba(255, 42, 133, 0.28)" },
    violet:  { primary: "#A96BFF", secondary: "#C8FF00", glow: "rgba(139, 61, 255, 0.3)" }
  };
  let activePalette = "lime";

  function makeTicker(title) {
    const clean = (title || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return "$TRACKNAME";
    return "$" + clean.slice(0, 10);
  }

  function getStudioValues() {
    const rawTitle = trackTitleInput ? trackTitleInput.value.trim() : "";
    const rawArtist = artistNameInput ? artistNameInput.value.trim() : "";
    const rawChant = chantInput ? chantInput.value.trim() : "";
    const title = rawTitle || "MIDNIGHT SIREN";
    const artist = rawArtist || "LUNA & THE WIRES";
    const ticker = makeTicker(rawTitle);
    const chant = rawChant || ("PUMP " + ticker + " · FANS CHOOSE. INDIE WINS.");
    return { rawTitle, rawArtist, rawChant, title, artist, ticker, chant };
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(/\s+/);
    let line = "";
    let lines = [];
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines = lines.slice(0, maxLines);
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
    return lines.length;
  }

  function drawMemeCard() {
    if (!memeCtx || !memeCanvas) return;
    const vals = getStudioValues();
    if (studioTickerBadge) studioTickerBadge.textContent = vals.ticker;
    const pal = PALETTES[activePalette] || PALETTES.lime;
    const W = memeCanvas.width;
    const H = memeCanvas.height;
    memeCtx.fillStyle = "#07070D";
    memeCtx.fillRect(0, 0, W, H);
    const g1 = memeCtx.createRadialGradient(140, 140, 20, 140, 140, 420);
    g1.addColorStop(0, pal.glow);
    g1.addColorStop(1, "rgba(7,7,13,0)");
    memeCtx.fillStyle = g1;
    memeCtx.fillRect(0, 0, W, H);
    const g2 = memeCtx.createRadialGradient(W - 120, H - 120, 20, W - 120, H - 120, 400);
    g2.addColorStop(0, "rgba(255, 42, 133, 0.22)");
    g2.addColorStop(1, "rgba(7,7,13,0)");
    memeCtx.fillStyle = g2;
    memeCtx.fillRect(0, 0, W, H);
    memeCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    memeCtx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      memeCtx.beginPath(); memeCtx.moveTo(x, 0); memeCtx.lineTo(x, H); memeCtx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      memeCtx.beginPath(); memeCtx.moveTo(0, y); memeCtx.lineTo(W, y); memeCtx.stroke();
    }
    memeCtx.strokeStyle = pal.primary;
    memeCtx.lineWidth = 4;
    memeCtx.beginPath();
    memeCtx.roundRect(24, 24, W - 48, H - 48, 28);
    memeCtx.stroke();
    memeCtx.fillStyle = "rgba(255, 255, 255, 0.08)";
    memeCtx.beginPath();
    memeCtx.roundRect(52, 54, 250, 42, 21);
    memeCtx.fill();
    memeCtx.fillStyle = pal.primary;
    memeCtx.font = "700 17px \"JetBrains Mono\", monospace";
    memeCtx.fillText("PUMPSTREAMS.COM", 74, 81);
    memeCtx.fillStyle = pal.secondary;
    memeCtx.textAlign = "right";
    memeCtx.fillText("SUPPLY: 1,000,000,000", W - 54, 81);
    memeCtx.textAlign = "left";
    memeCtx.fillStyle = pal.primary;
    memeCtx.font = "800 66px \"Syne\", sans-serif";
    memeCtx.fillText(vals.ticker, 52, 186);
    const barCount = 30;
    const startX = 52;
    const barW = (W - 104) / barCount;
    const baseY = 392;
    let seed = 0;
    for (let i = 0; i < vals.ticker.length; i++) seed += vals.ticker.charCodeAt(i);
    for (let i = 0; i < barCount; i++) {
      const amp = 0.22 + 0.78 * Math.abs(Math.sin(i * 0.42 + seed * 0.13));
      const bh = Math.round(145 * amp);
      memeCtx.fillStyle = i % 3 === 0 ? pal.secondary : pal.primary;
      memeCtx.beginPath();
      memeCtx.roundRect(startX + i * barW, baseY - bh, Math.max(6, barW - 6), bh, 4);
      memeCtx.fill();
    }
    memeCtx.fillStyle = "#FFFFFF";
    memeCtx.font = "800 42px \"Space Grotesk\", sans-serif";
    wrapCanvasText(memeCtx, vals.title.toUpperCase(), 52, 466, W - 104, 48, 2);
    memeCtx.fillStyle = "#B9BED8";
    memeCtx.font = "600 24px \"Space Grotesk\", sans-serif";
    memeCtx.fillText("BY " + vals.artist.toUpperCase(), 52, 548);
    memeCtx.fillStyle = "rgba(255, 255, 255, 0.06)";
    memeCtx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    memeCtx.lineWidth = 2;
    memeCtx.beginPath();
    memeCtx.roundRect(52, 578, W - 104, 92, 16);
    memeCtx.fill();
    memeCtx.stroke();
    memeCtx.fillStyle = pal.primary;
    memeCtx.font = "700 20px \"JetBrains Mono\", monospace";
    wrapCanvasText(memeCtx, "“" + vals.chant.toUpperCase() + "”", 72, 616, W - 144, 28, 2);
  }

  [trackTitleInput, artistNameInput, chantInput].forEach(inp => {
    if (inp) inp.addEventListener("input", drawMemeCard);
  });

  document.querySelectorAll(".palette-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      activePalette = btn.dataset.palette || "lime";
      document.querySelectorAll(".palette-btn").forEach(b => b.classList.toggle("active", b === btn));
      drawMemeCard();
    });
  });

  if (downloadMemeBtn && memeCanvas) {
    downloadMemeBtn.addEventListener("click", () => {
      const vals = getStudioValues();
      const link = document.createElement("a");
      link.download = vals.ticker.replace("$", "").toLowerCase() + "-pumpstreams-meme-card.png";
      link.href = memeCanvas.toDataURL("image/png");
      link.click();
      showToast("Downloaded " + vals.ticker + " PNG Meme Card!");
    });
  }

  if (copyStudioChantBtn) {
    copyStudioChantBtn.addEventListener("click", () => {
      const vals = getStudioValues();
      copyText(vals.ticker + " — " + vals.chant + " | pumpstreams.com", "Copied " + vals.ticker + " chant!");
    });
  }

  if (studioForm) {
    studioForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const vals = getStudioValues();
      if (!vals.rawTitle || !vals.rawArtist) {
        if (studioStatus) studioStatus.textContent = "Enter both a Track Title and Indie Artist to nominate.";
        showToast("Enter Track Title & Indie Artist first.");
        return;
      }
      const newTrack = {
        id: "scout-" + Date.now(),
        title: vals.rawTitle,
        artist: vals.rawArtist,
        ticker: vals.ticker,
        chant: vals.chant,
        votes: 3500,
        crowd: 1200,
        targetStreams: 80000,
        streams: 24000,
        riff: [220, 293.66, 329.63, 440, 392, 329.63]
      };
      tracks.push(newTrack);
      saveTracks(tracks);
      renderLeaderboard(newTrack.id);
      if (studioStatus) {
        studioStatus.textContent = "Nominated " + vals.ticker + " (" + vals.rawTitle + ") to the Pump Week Leaderboard!";
      }
      showToast(vals.ticker + " added to Pump Week Leaderboard!");
      const lbSec = document.getElementById("leaderboard");
      if (lbSec) lbSec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  drawMemeCard();
})();
