// ============================================================================
// KINGDOMS OF WAR — Procedural Web Audio Synthesizer (No External Files Needed)
// ============================================================================

KOW.Audio = (function () {
  let ctx = null;
  let muted = false;
  let masterVol = 0.45;
  let masterGain = null;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = masterVol;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type, vol) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, now);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(vol || 0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  function noise(dur, filterFreq, vol) {
    const c = ensure();
    if (!c) return;
    const bufLen = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = filterFreq || 1200;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.2, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(masterGain);
    src.start();
  }

  return {
    unlock: ensure,
    setMuted(m) { muted = !!m; },
    isMuted() { return muted; },
    setVolume(v) {
      masterVol = Math.max(0, Math.min(1, v));
      if (masterGain) masterGain.gain.value = masterVol;
    },
    swordSwing() { noise(0.14, 1800, 0.16); tone(320, 140, 0.12, 'sawtooth', 0.06); },
    swordHit() { noise(0.1, 2400, 0.26); tone(950, 260, 0.11, 'square', 0.12); },
    shieldBlock() { tone(520, 180, 0.18, 'triangle', 0.28); noise(0.12, 900, 0.22); },
    bowShoot() { tone(240, 520, 0.09, 'triangle', 0.18); noise(0.09, 2800, 0.12); },
    arrowHit() { tone(420, 120, 0.08, 'sine', 0.16); },
    spearThrust() { noise(0.16, 1500, 0.2); tone(260, 90, 0.13, 'sawtooth', 0.09); },
    catapultFire() { tone(110, 42, 0.35, 'sawtooth', 0.32); noise(0.28, 320, 0.28); },
    gateCreak() { tone(95, 72, 0.45, 'sawtooth', 0.14); noise(0.4, 240, 0.12); },
    build() { tone(280, 190, 0.1, 'square', 0.16); setTimeout(() => tone(360, 240, 0.1, 'square', 0.16), 90); },
    horn() {
      tone(196, 196, 0.55, 'sawtooth', 0.16);
      tone(294, 294, 0.55, 'triangle', 0.16);
      setTimeout(() => { tone(294, 294, 0.65, 'sawtooth', 0.14); tone(392, 392, 0.65, 'triangle', 0.14); }, 320);
    },
    hoof() { noise(0.05, 480, 0.1); },
    uiClick() { tone(560, 420, 0.06, 'sine', 0.1); },
    victory() {
      [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone(f, f, 0.35, 'triangle', 0.18), i * 110));
    },
  };
})();
