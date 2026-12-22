(() => {
  "use strict";

  // 1. NEVER-RESETTING VISITOR COUNTER (localStorage, no database)
  const VISIT_KEY = "pumpstreams_visits_v1";
  const visitEl = document.getElementById("visitCount");
  try {
    const prev = parseInt(localStorage.getItem(VISIT_KEY) || "0", 10);
    const next = (Number.isFinite(prev) && prev > 0 ? prev : 0) + 1;
    localStorage.setItem(VISIT_KEY, String(next));
    if (visitEl) visitEl.textContent = next.toLocaleString();
  } catch {
    if (visitEl) visitEl.textContent = "1";
  }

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

  // 3. WEB AUDIO API PUMPING SYNTH & DRUM MACHINE + 60FPS VISUALIZER
  const GROOVES = {
    acid: {
      name: "ACID BASSLINE · 128 BPM",
      bpm: 128,
      bass: [55, 55, 0, 55, 65.41, 0, 73.42, 55, 55, 0, 82.41, 73.42, 65.41, 0, 55, 49],
      arp:  [220, 0, 261.63, 329.63, 0, 293.66, 261.63, 0, 220, 329.63, 0, 392, 329.63, 0, 293.66, 261.63],
      wave: "sawtooth",
      cutoff: 1300
    },
    rave: {
      name: "RAVE SYNTH · 136 BPM",
      bpm: 136,
      bass: [61.74, 0, 61.74, 61.74, 73.42, 0, 82.41, 0, 61.74, 0, 92.5, 82.41, 73.42, 61.74, 0, 55],
      arp:  [246.94, 293.66, 369.99, 493.88, 369.99, 293.66, 440, 369.99, 246.94, 369.99, 493.88, 587.33, 493.88, 369.99, 329.63, 293.66],
      wave: "sawtooth",
      cutoff: 1850
    },
    electro: {
      name: "INDIE ELECTRO · 122 BPM",
      bpm: 122,
      bass: [49, 0, 49, 0, 65.41, 0, 73.42, 65.41, 55, 0, 55, 0, 73.42, 0, 65.41, 55],
      arp:  [196, 246.94, 293.66, 0, 329.63, 293.66, 246.94, 0, 220, 261.63, 329.63, 0, 392, 329.63, 293.66, 246.94],
      wave: "square",
      cutoff: 1050
    }
  };

  let audioCtx = null;
  let masterGain = null;
  let analyser = null;
  let freqData = null;
  let isPlaying = false;
  let isMuted = false;
  let currentGrooveKey = "acid";
  let stepIndex = 0;
  let stepTimer = null;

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
  const deckVolume = document.getElementById("deckVolume");
  const deckMuteBtn = document.getElementById("deckMuteBtn");
  const stepLeds = Array.from(document.querySelectorAll("#stepLeds span"));

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      const vol = deckVolume ? Number(deckVolume.value) / 100 : 0.72;
      masterGain.gain.value = isMuted ? 0 : vol * 0.45;
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return true;
  }

  function triggerKick(time) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.12);
    g.gain.setValueAtTime(0.95, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  function triggerHat(time, accent) {
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.05);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6800;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(accent ? 0.22 : 0.1, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + (accent ? 0.065 : 0.035));
    noise.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    noise.start(time);
  }

  function triggerClap(time) {
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.12);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.32, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    noise.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    noise.start(time);
  }

  function triggerSynth(time, freq, duration, type, cutoff, gainLevel) {
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.Q.value = 5.5;
    filter.frequency.setValueAtTime(cutoff * 1.6, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.35), time + duration);
    g.gain.setValueAtTime(gainLevel, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function runStep() {
    if (!isPlaying || !audioCtx) return;
    const groove = GROOVES[currentGrooveKey];
    const now = audioCtx.currentTime;
    const s = stepIndex % 16;
    if (s % 4 === 0) triggerKick(now);
    if (s === 4 || s === 12) triggerClap(now);
    if (s % 2 === 1) triggerHat(now, s % 4 === 2);
    const bassNote = groove.bass[s];
    if (bassNote > 0) triggerSynth(now, bassNote, 0.16, groove.wave, groove.cutoff, 0.36);
    const arpNote = groove.arp[s];
    if (arpNote > 0) triggerSynth(now, arpNote, 0.13, "triangle", 2800, 0.16);
    const ledIdx = Math.floor(s / 2);
    stepLeds.forEach((led, i) => {
      led.classList.toggle("lit", i === ledIdx && s % 4 !== 0);
      led.classList.toggle("lit-accent", i === ledIdx && s % 4 === 0);
    });
    stepIndex = (stepIndex + 1) % 16;
  }

  function syncAudioUI() {
    if (deckPlayBtn) {
      deckPlayBtn.classList.toggle("playing", isPlaying);
      deckPlayBtn.setAttribute("aria-pressed", String(isPlaying));
    }
    if (deckPlayIcon) deckPlayIcon.textContent = isPlaying ? "⏸" : "▶";
    if (deckPlayLabel) deckPlayLabel.textContent = isPlaying ? "PAUSE DECK" : "PLAY DECK";
    if (heroPlayIcon) heroPlayIcon.textContent = isPlaying ? "⏸" : "▶";
    if (heroPlayText) heroPlayText.textContent = isPlaying ? "PAUSE BEAT" : "DROP THE BEAT";
    if (navAudioBtn) {
      navAudioBtn.classList.toggle("playing", isPlaying);
      navAudioBtn.setAttribute("aria-pressed", String(isPlaying));
    }
    if (navAudioLabel) navAudioLabel.textContent = isPlaying ? "PUMPING" : "PUMP AUDIO";
    if (deckStatusBadge) deckStatusBadge.classList.toggle("active", isPlaying);
    if (deckStatusText) deckStatusText.textContent = isPlaying ? "LIVE PUMPING" : "DECK READY";
    const groove = GROOVES[currentGrooveKey];
    if (deckBpmReadout) deckBpmReadout.textContent = groove.bpm + " BPM";
    if (deckGrooveTitle) deckGrooveTitle.textContent = groove.name;
  }

  function startDeck() {
    if (!ensureAudio()) {
      showToast("Web Audio unavailable in this browser.");
      return;
    }
    clearInterval(stepTimer);
    isPlaying = true;
    const groove = GROOVES[currentGrooveKey];
    const stepMs = (60 / groove.bpm / 4) * 1000;
    runStep();
    stepTimer = setInterval(runStep, stepMs);
    syncAudioUI();
  }

  function stopDeck() {
    isPlaying = false;
    clearInterval(stepTimer);
    stepLeds.forEach(led => led.classList.remove("lit", "lit-accent"));
    document.documentElement.style.setProperty("--beat-energy", "0");
    syncAudioUI();
  }

  function toggleDeck() {
    if (isPlaying) stopDeck();
    else startDeck();
  }

  [deckPlayBtn, heroPlayBtn, navAudioBtn].forEach(btn => {
    if (btn) btn.addEventListener("click", toggleDeck);
  });

  document.querySelectorAll(".groove-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.groove;
      if (!GROOVES[key]) return;
      currentGrooveKey = key;
      document.querySelectorAll(".groove-btn").forEach(b => b.classList.toggle("active", b === btn));
      syncAudioUI();
      if (isPlaying) startDeck();
    });
  });

  if (deckVolume) {
    deckVolume.addEventListener("input", () => {
      if (masterGain && !isMuted) {
        masterGain.gain.value = (Number(deckVolume.value) / 100) * 0.45;
      }
    });
  }

  if (deckMuteBtn) {
    deckMuteBtn.addEventListener("click", () => {
      isMuted = !isMuted;
      deckMuteBtn.textContent = isMuted ? "🔇" : "🔊";
      deckMuteBtn.setAttribute("aria-pressed", String(isMuted));
      if (masterGain) {
        const vol = deckVolume ? Number(deckVolume.value) / 100 : 0.72;
        masterGain.gain.value = isMuted ? 0 : vol * 0.45;
      }
    });
  }

  function playTrackPreview(notes) {
    if (!ensureAudio()) return;
    const now = audioCtx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      triggerSynth(t, freq, 0.18, "sawtooth", 1900, 0.25);
      if (idx % 2 === 0) triggerKick(t);
    });
  }

  // 60fps Canvas Visualizer
  const vizCanvas = document.getElementById("visualizerCanvas");
  const vizCtx = vizCanvas ? vizCanvas.getContext("2d") : null;
  let animPhase = 0;

  function drawVisualizer() {
    requestAnimationFrame(drawVisualizer);
    if (!vizCtx || !vizCanvas) return;
    const W = vizCanvas.width;
    const H = vizCanvas.height;
    animPhase += isPlaying ? 0.09 : 0.025;
    vizCtx.fillStyle = "rgba(6, 6, 12, 0.34)";
    vizCtx.fillRect(0, 0, W, H);
    const bars = 36;
    const barW = (W - 44) / bars;
    let energySum = 0;
    if (isPlaying && analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
    }
    for (let i = 0; i < bars; i++) {
      let norm;
      if (isPlaying && freqData) {
        const idx = Math.min(freqData.length - 1, Math.floor((i / bars) * (freqData.length * 0.75)));
        norm = freqData[idx] / 255;
      } else {
        norm = 0.14 + 0.18 * Math.abs(Math.sin(animPhase + i * 0.28)) * (0.6 + 0.4 * Math.cos(animPhase * 0.5 - i * 0.12));
      }
      if (i < 8) energySum += norm;
      const bh = Math.max(8, norm * (H - 58));
      const x = 22 + i * barW;
      const y = H - 16 - bh;
      const t = i / (bars - 1);
      const grad = vizCtx.createLinearGradient(x, y, x, H - 16);
      if (t < 0.38) {
        grad.addColorStop(0, "#C8FF00");
        grad.addColorStop(1, "rgba(200, 255, 0, 0.18)");
      } else if (t < 0.72) {
        grad.addColorStop(0, "#FF2A85");
        grad.addColorStop(1, "rgba(255, 42, 133, 0.18)");
      } else {
        grad.addColorStop(0, "#8B3DFF");
        grad.addColorStop(1, "rgba(139, 61, 255, 0.18)");
      }
      vizCtx.fillStyle = grad;
      vizCtx.beginPath();
      vizCtx.roundRect(x + 2, y, Math.max(4, barW - 5), bh, [5, 5, 0, 0]);
      vizCtx.fill();
      vizCtx.fillStyle = "#FFFFFF";
      vizCtx.fillRect(x + 2, y - 3, Math.max(4, barW - 5), 2);
    }
    if (isPlaying) {
      const bassEnergy = Math.min(1, energySum / 6);
      document.documentElement.style.setProperty("--beat-energy", bassEnergy.toFixed(3));
    }
  }
  drawVisualizer();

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
