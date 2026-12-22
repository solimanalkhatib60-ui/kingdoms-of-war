// ============================================================================
// KINGDOMS OF WAR — Main Game Engine Loop, Renderer, Input & Autosave
// ============================================================================

KOW.Game = (function () {
  let scene, camera, renderer;
  let graphicsQuality = 'medium';
  let running = false;
  let lastTime = 0;
  let hudAccum = 0;
  let perfFrames = 0, perfAccum = 0, lowFpsStreak = 0;
  const keys = {};
  const input = { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, sprint: false, jump: false, block: false };

  function detectAutoQuality() {
    try {
      const raw = localStorage.getItem(KOW.CONFIG.SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.graphics && KOW.GRAPHICS_PRESETS[d.graphics]) return d.graphics;
      }
    } catch (_) {}
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (mem <= 2 || (isMobile && (cores <= 4 || mem <= 3))) return 'low';
    if (isMobile || cores <= 4 || mem <= 4) return 'medium';
    if (cores >= 8 && mem >= 8) return 'high';
    return 'medium';
  }

  function syncGraphicsDropdown(q) {
    const gSel = document.getElementById('setting-graphics');
    if (gSel && gSel.value !== q) gSel.value = q;
  }

  function init() {
    graphicsQuality = detectAutoQuality();
    const preset = KOW.GRAPHICS_PRESETS[graphicsQuality];
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, preset.viewDist);

    const canvas = document.getElementById('game-canvas');
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: preset.antialias,
      precision: graphicsQuality === 'low' ? 'mediump' : 'highp',
      powerPreference: graphicsQuality === 'low' ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.autoUpdate = !!preset.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
    }
    if (THREE.sRGBEncoding !== undefined) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    function setLoadProgress(pct, label) {
      const bar = document.getElementById('loading-bar');
      const st = document.getElementById('loading-status');
      const pt = document.getElementById('loading-pct');
      if (bar) bar.style.width = `${pct}%`;
      if (st) st.textContent = label;
      if (pt) pt.textContent = `${pct}% • ${graphicsQuality.toUpperCase()} MODE`;
    }

    const stages = [
      { pct: 20, label: 'جاري تحميل التضاريس والسماء والطقس...', fn: () => KOW.World.init(scene, preset) },
      { pct: 40, label: 'جاري بناء القلاع الـ 10 المستقلة...', fn: () => KOW.Castle.init(scene) },
      { pct: 58, label: 'جاري تجهيز القرى والمزارع والمدنيين...', fn: () => { if (KOW.Territories) KOW.Territories.init(scene); } },
      { pct: 74, label: 'جاري تجهيز الملك ونظام القتال...', fn: () => { KOW.Combat.init(scene); KOW.Player.init(scene, camera); } },
      { pct: 88, label: 'جاري تجهيز الجيوش والذكاء الاصطناعي...', fn: () => { KOW.Army.init(scene); if (KOW.AIKingdoms) KOW.AIKingdoms.init(); KOW.Multiplayer.init(scene); } },
      { pct: 100, label: 'جاهز للعب! ⚔️', fn: () => { loadLocalSave(); bindInputs(); KOW.UI.setupTouchControls(input); } },
    ];

    function runStage(idx) {
      if (idx >= stages.length) {
        setTimeout(() => {
          const ls = document.getElementById('loading-screen');
          if (ls) ls.style.display = 'none';
        }, 180);
        lastTime = performance.now();
        requestAnimationFrame(loop);
        return;
      }
      const st = stages[idx];
      setLoadProgress(st.pct, st.label);
      setTimeout(() => {
        try { st.fn(); } catch (err) { console.error('Load stage error:', err); }
        runStage(idx + 1);
      }, 24);
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Wire UI menu buttons
    const wire = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    wire('btn-play-start', startGame);
    wire('btn-open-build', () => KOW.UI.openModal('modal-build'));
    wire('btn-open-army', () => KOW.UI.openModal('modal-army'));
    wire('btn-open-commands', () => KOW.UI.openModal('modal-commands'));
    wire('btn-open-map', () => KOW.UI.openModal('modal-map'));
    wire('btn-open-medical', () => KOW.UI.openModal('modal-medical'));
    wire('btn-deploy-camp', () => {
      if (!KOW.Economy.spend(KOW.CONFIG.CAMP_COST)) {
        KOW.UI.toast('Need 40 Wood & 40 Gold to deploy a Military Camp.', 'warn');
        return;
      }
      const pp = KOW.Player.getPosition();
      KOW.Castle.deployMilitaryCamp(pp.x, pp.z, 'player', 'You');
      KOW.UI.toast('⛺ Military Camp established! You can rally & recruit here.', 'good');
    });
    wire('btn-open-missions', () => KOW.UI.openModal('modal-missions'));
    wire('btn-open-diplomacy', () => KOW.UI.openModal('modal-diplomacy'));
    wire('btn-open-leaderboard', () => KOW.UI.openModal('modal-leaderboard'));
    wire('btn-open-mp', () => KOW.UI.openModal('modal-mp'));
    wire('btn-open-settings', () => KOW.UI.openModal('modal-settings'));
    wire('btn-save-now', () => { saveLocal(); KOW.UI.toast('Kingdom saved locally!', 'good'); });

    document.querySelectorAll('.modal-close').forEach((b) => {
      b.onclick = () => KOW.UI.closeModal();
    });

    // Multiplayer join form
    wire('btn-mp-connect', () => {
      const name = document.getElementById('mp-username').value;
      const room = document.getElementById('mp-room').value;
      const pass = document.getElementById('mp-password').value;
      KOW.Multiplayer.connect(name, room, pass);
      KOW.UI.closeModal();
    });

    // Chat send
    wire('btn-chat-send', () => {
      const inp = document.getElementById('chat-input');
      if (inp && inp.value.trim()) {
        KOW.Multiplayer.sendChat(inp.value.trim());
        inp.value = '';
      }
    });

    // Settings controls
    const aiSel = document.getElementById('setting-ai-diff');
    if (aiSel) aiSel.onchange = (e) => KOW.AIKingdoms && KOW.AIKingdoms.setDifficulty(e.target.value);
    const gSel = document.getElementById('setting-graphics');
    if (gSel) { gSel.value = graphicsQuality; gSel.onchange = (e) => setGraphicsQuality(e.target.value); }
    const wSel = document.getElementById('setting-weather');
    if (wSel) wSel.onchange = (e) => { KOW.World.setWeather(e.target.value); KOW.UI.toast(`Weather: ${e.target.value}`); };
    const tSel = document.getElementById('setting-time');
    if (tSel) tSel.onchange = (e) => KOW.World.setTimeOfDay(parseFloat(e.target.value));
    const mChk = document.getElementById('setting-mute');
    if (mChk) mChk.onchange = (e) => KOW.Audio.setMuted(e.target.checked);
    const fsBtn = document.getElementById('btn-toggle-fullscreen');
    const updateFsLabel = () => {
      if (!fsBtn) return;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      fsBtn.textContent = isFs ? '✕ Exit Fullscreen (خروج من ملء الشاشة)' : '⛶ Fullscreen (ملء الشاشة)';
    };
    if (fsBtn) fsBtn.onclick = toggleFullscreen;
    document.addEventListener('fullscreenchange', () => { updateFsLabel(); if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); } });
    document.addEventListener('webkitfullscreenchange', updateFsLabel);
    updateFsLabel();

    setInterval(saveLocal, KOW.CONFIG.AUTOSAVE_MS);
    runStage(0);
  }

  function toggleFullscreen() {
    try {
      const el = document.documentElement;
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (!isFs) {
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else if (KOW.UI) KOW.UI.toast('Fullscreen not supported in this browser view.', 'warn');
      } else {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (_) {
      if (KOW.UI) KOW.UI.toast('Unable to toggle fullscreen here.', 'warn');
    }
  }

  function startGame() {
    const mm = document.getElementById('main-menu');
    if (mm) mm.style.display = 'none';
    const ls = document.getElementById('loading-screen');
    if (ls) ls.style.display = 'none';
    running = true;
    try { if (KOW.Audio) KOW.Audio.unlock(); } catch (_) {}
    if (KOW.UI) KOW.UI.toast('Welcome to Royal Valoria! Press C to command your army.', 'good');
  }

  function setGraphicsQuality(q) {
    if (!KOW.GRAPHICS_PRESETS[q]) return;
    graphicsQuality = q;
    const preset = KOW.GRAPHICS_PRESETS[q];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.autoUpdate = !!preset.shadows;
    if (preset.shadows) renderer.shadowMap.needsUpdate = true;
    camera.far = preset.viewDist;
    camera.updateProjectionMatrix();
    syncGraphicsDropdown(q);
    KOW.World.applyPreset(preset);
    KOW.UI.toast(`Graphics preset: ${preset.label}`);
  }

  function interact() {
    const pp = KOW.Player.getPosition();
    // 1. Check nearby gate
    const near = KOW.Castle.findNearestCastle(pp.x, pp.z);
    if (near.castle && near.dist < 34) {
      const gwp = KOW.Castle.worldPosOfBuilding(near.castle, near.castle.buildings[0]);
      if (Math.hypot(pp.x - gwp.x, pp.z - gwp.z) < 9.5) {
        const opened = KOW.Castle.toggleGate(near.castle);
        KOW.UI.toast(`${near.castle.name} Gate ${opened ? 'opened' : 'closed'}.`);
        return;
      }
    }
    // 2. Check nearby siege engine
    const siegeMsg = KOW.Army.fireNearestSiege(pp.x, pp.z);
    if (siegeMsg) {
      KOW.UI.toast(siegeMsg, 'good');
      return;
    }
    // 3. No free wood from empty ground — use Axe [4] on real trees!
    KOW.UI.toast('Equip Axe [4] and hit a tree to chop wood!', 'info');
  }

  function bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      keys[e.code] = true;
      if (e.code === 'Space') input.jump = true;
      if (e.code === 'Digit1') KOW.Player.setWeapon('sword');
      if (e.code === 'Digit2') KOW.Player.setWeapon('bow');
      if (e.code === 'Digit3') KOW.Player.setWeapon('spear');
      if (e.code === 'Digit4') KOW.Player.setWeapon('axe');
      if (e.code === 'KeyF') KOW.Player.triggerAttack();
      if (e.code === 'KeyR') KOW.Player.triggerDodge();
      if (e.code === 'KeyH') KOW.UI.toast(KOW.Player.toggleMount() ? 'Mounted warhorse!' : 'Dismounted.');
      if (e.code === 'KeyE') interact();
      if (e.code === 'KeyC') KOW.UI.openModal('modal-commands');
      if (e.code === 'KeyB') KOW.UI.openModal('modal-build');
      if (e.code === 'KeyK') KOW.UI.openModal('modal-army');
      if (e.code === 'KeyM') KOW.UI.openModal('modal-map');
      if (e.code === 'Escape') KOW.UI.closeModal();
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    // Mouse look drag on canvas
    const canvas = document.getElementById('game-canvas');
    let dragging = false, lx = 0, ly = 0;
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { dragging = true; lx = e.clientX; ly = e.clientY; }
      if (e.button === 2) input.block = true;
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      input.lookDX += e.clientX - lx;
      input.lookDY += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) dragging = false;
      if (e.button === 2) input.block = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('dblclick', () => KOW.Player.triggerAttack());
  }

  function saveLocal() {
    try {
      const payload = {
        economy: KOW.Economy.serialize(),
        territories: KOW.Territories ? KOW.Territories.serialize() : {},
        player: {
          x: KOW.Player.state.x, z: KOW.Player.state.z,
          kills: KOW.Player.state.kills, level: KOW.Player.state.level,
        },
        graphics: graphicsQuality,
      };
      localStorage.setItem(KOW.CONFIG.SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadLocalSave() {
    try {
      const raw = localStorage.getItem(KOW.CONFIG.SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.economy) KOW.Economy.hydrate(d.economy);
      if (d.territories && KOW.Territories) KOW.Territories.hydrate(d.territories);
      if (d.player) {
        KOW.Player.state.kills = d.player.kills || 0;
        KOW.Player.state.level = d.player.level || 1;
      }
    } catch (_) {}
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Keyboard movement polling (merges cleanly with touch joystick)
    const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const frameInput = {
      moveX: kx !== 0 ? kx : input.moveX,
      moveY: ky !== 0 ? ky : input.moveY,
      lookDX: input.lookDX,
      lookDY: input.lookDY,
      sprint: !!keys.ShiftLeft || !!keys.ShiftRight || input.sprint,
      jump: input.jump,
      block: !!keys.KeyQ || input.block,
    };
    input.lookDX = 0; input.lookDY = 0; input.jump = false;

    if (running) {
      KOW.Player.update(dt, frameInput);
      KOW.Army.update(dt);
      if (KOW.AIKingdoms) KOW.AIKingdoms.update(dt);
      KOW.Combat.update(dt);
      KOW.Economy.update(dt);
      KOW.Multiplayer.update(dt);
    } else {
      // Gentle scenic orbit on main menu
      const t = now * 0.00022;
      camera.position.set(Math.sin(t) * 65, 28, 75 + Math.cos(t) * 45);
      camera.lookAt(0, 8, 90);
    }

    KOW.Castle.update(dt);
    if (KOW.Territories) KOW.Territories.update(dt);
    KOW.World.update(dt, KOW.Player.getPosition());
    renderer.render(scene, camera);

    hudAccum += dt;
    if (hudAccum >= 0.15) {
      hudAccum = 0;
      KOW.UI.updateHUD();
    }
    // Adaptive performance guard (smooth FPS on Android tablets / Galaxy Tab A8)
    if (running) {
      perfFrames++; perfAccum += dt;
      if (perfFrames >= 60) {
        const avgFps = perfFrames / Math.max(0.01, perfAccum);
        perfFrames = 0; perfAccum = 0;
        if (avgFps < 24 && graphicsQuality !== 'low') {
          lowFpsStreak++;
          if (lowFpsStreak >= 2) {
            lowFpsStreak = 0;
            const nextQ = graphicsQuality === 'ultra' ? 'high' : graphicsQuality === 'high' ? 'medium' : 'low';
            setGraphicsQuality(nextQ);
            if (KOW.UI) KOW.UI.toast(`Auto-Performance: switched graphics to ${nextQ.toUpperCase()} (${Math.round(avgFps)} FPS)`, 'info');
          }
        } else {
          lowFpsStreak = 0;
        }
      }
    }
  }

  window.addEventListener('DOMContentLoaded', init);

  return {
    startGame,
    interact,
    setGraphicsQuality,
    detectAutoQuality,
    getGraphicsQuality() { return graphicsQuality; },
    saveLocal,
    toggleFullscreen,
  };
})();
