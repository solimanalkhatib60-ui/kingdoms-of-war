// ============================================================================
// KINGDOMS OF WAR — Full Land Ownership & Territory Conquest System
// 16 distinct conquerable territories across the 1800x1800 continent alongside
// all 10 castles. Real 3D flags, capture rings, income, AI expansion & save.
// ============================================================================

KOW.Territories = (function () {
  let scene = null;
  let incomeTimer = 0;

  const DEFINITIONS = [
    { id: 't_crossroads', name: 'King\'s Crossroads',   type: 'trade',    x: 0,    z: 0,    r: 68, pop: 180, income: { gold: 28 },                  desc: 'Central stone crossroads connecting all four great realms.' },
    { id: 't_golden_farm',name: 'Golden Wheatfields',  type: 'farm',     x: -140, z: 240,  r: 72, pop: 240, income: { food: 30, gold: 10 },        desc: 'Fertile southern farmland feeding nearby armies.' },
    { id: 't_east_farm',  name: 'Sunlit Orchards',     type: 'farm',     x: 160,  z: 220,  r: 68, pop: 210, income: { food: 26, gold: 12 },        desc: 'Lush grain terraces & orchards along the royal road.' },
    { id: 't_whisper_wd', name: 'Whispering Woods',    type: 'forest',   x: -190, z: 75,   r: 76, pop: 90,  income: { wood: 28, food: 8 },         desc: 'Dense ancient timber forest rich in construction wood.' },
    { id: 't_pine_fl',    name: 'Emerald Pines',       type: 'forest',   x: 205,  z: -155, r: 78, pop: 85,  income: { wood: 30 },                  desc: 'Tall pine woodland ideal for siege engines and arrows.' },
    { id: 't_iron_ridge', name: 'Iron Ridge Mines',    type: 'mine',     x: -165, z: -265, r: 70, pop: 130, income: { iron: 16, stone: 18, gold: 14 }, desc: 'Deep iron and granite veins carved into the northern ridge.' },
    { id: 't_silver_vein',name: 'Silvervein Quarry',   type: 'mine',     x: 175,  z: -310, r: 68, pop: 145, income: { stone: 22, gold: 22, iron: 10 }, desc: 'High-value silver & stone quarry fueling castle upgrades.' },
    { id: 't_oak_vlg',    name: 'Oakhaven Village',    type: 'village',  x: 120,  z: 105,  r: 62, pop: 320, income: { gold: 24, food: 12 },        desc: 'Bustling merchant village generating steady taxes.' },
    { id: 't_mill_vlg',   name: 'Millbrook Hamlet',    type: 'village',  x: -440, z: -30,  r: 64, pop: 270, income: { gold: 20, food: 16 },        desc: 'Peaceful riverside settlement along the western border.' },
    { id: 't_river_val',  name: 'Azure River Valley',  type: 'river',    x: -115, z: -15,  r: 70, pop: 150, income: { food: 18, gold: 16 },        desc: 'Strategic river crossing with fertile valley banks.' },
    { id: 't_east_coast', name: 'Amber Coastline',     type: 'coast',    x: 470,  z: -60,  r: 78, pop: 260, income: { gold: 32, food: 18 },        desc: 'Coastal fishing & maritime trade port.' },
    { id: 't_west_bay',   name: 'Silver Bay Harbor',   type: 'coast',    x: -475, z: 260,  r: 76, pop: 230, income: { gold: 28, food: 20 },        desc: 'Sheltered western bay welcoming merchant vessels.' },
    { id: 't_north_pass', name: 'Frostwind Pass',      type: 'mountain', x: -165, z: -475, r: 74, pop: 60,  income: { stone: 24, iron: 14 },       desc: 'Commanding highland pass overlooking the northern plains.' },
    { id: 't_east_plains',name: 'Starfall Plains',     type: 'plains',   x: 455,  z: 275,  r: 82, pop: 140, income: { food: 16, gold: 18 },        desc: 'Wide open grasslands perfect for cavalry maneuvers.' },
    { id: 't_west_plains',name: 'Verdant Meadows',     type: 'plains',   x: -455, z: -310, r: 80, pop: 135, income: { food: 18, wood: 14 },        desc: 'Rolling meadowland claimed by roaming border patrols.' },
    { id: 't_south_trade',name: 'Southwatch Market',   type: 'trade',    x: 0,    z: 425,  r: 72, pop: 290, income: { gold: 36 },                  desc: 'Major southern caravan hub yielding rich trade tolls.' },
  ];

  const territories = [];

  function factionColor(fid) {
    if (!fid || fid === 'neutral') return 0x94a3b8;
    const f = KOW.FACTIONS.find((x) => x.id === fid);
    return f ? f.color : 0x94a3b8;
  }

  function factionLabel(fid) {
    if (!fid || fid === 'neutral') return 'Neutral (Unclaimed)';
    const f = KOW.FACTIONS.find((x) => x.id === fid);
    return f ? f.name : fid;
  }

  function init(threeScene) {
    scene = threeScene;
    territories.length = 0;

    DEFINITIONS.forEach((def) => {
      const y = KOW.World.getHeight(def.x, def.z);
      const group = new THREE.Group();
      group.position.set(def.x, y, def.z);

      // Visible 3D Ownership Banner Pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 9.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x3b2d1f, roughness: 0.9 })
      );
      pole.position.y = 4.75;
      group.add(pole);

      const flagMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, side: THREE.DoubleSide, roughness: 0.7 });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), flagMat);
      flag.position.set(1.7, 8.2, 0);
      flag.name = 'terr_flag';
      group.add(flag);

      // Glowing Capture Ring on the ground
      const ringGeo = new THREE.RingGeometry(11.5, 13.0, 32);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.28;
      group.add(ring);

      scene.add(group);
      territories.push({
        ...def,
        owner: 'neutral',
        captureProgress: 0, // 0..100 toward capturingBy
        capturingBy: null,
        group,
        flagMat,
        ringMat,
      });
    });
  }

  function setOwner(t, newOwner, silent = false) {
    if (!t || t.owner === newOwner) return;
    t.owner = newOwner;
    t.captureProgress = 100;
    t.capturingBy = null;
    const col = factionColor(newOwner);
    if (t.flagMat) t.flagMat.color.setHex(col);
    if (t.ringMat) t.ringMat.color.setHex(col);

    if (!silent && KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendTerritoryCapture(t.id, newOwner);
    }
    if (!silent && KOW.UI) {
      if (newOwner === 'player') {
        KOW.Audio && KOW.Audio.victory();
        KOW.Economy && KOW.Economy.addResources({ gold: 250 }, 'battle');
        KOW.UI.toast(`🗺️ Territory Captured: ${t.name}! (+250 Gold bonus)`, 'good');
      } else {
        KOW.UI.toast(`${factionLabel(newOwner)} claimed ${t.name}!`, 'info');
      }
    }
  }

  function update(dt) {
    const pp = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 208 };
    const tNow = performance.now() * 0.002;

    for (const t of territories) {
      const f = t.group && t.group.getObjectByName('terr_flag');
      if (f) f.rotation.y = Math.sin(tNow * 2.1 + t.x) * 0.2;

      // Count player + soldiers inside capture zone (22m)
      const counts = { player: 0, ironhold: 0, sunspire: 0, verdant: 0, frostpeak: 0, goldhaven: 0 };
      if (Math.hypot(pp.x - t.x, pp.z - t.z) < 22) counts.player += 2;
      if (KOW.Army) {
        for (const s of KOW.Army.getSoldiers()) {
          if (!s.active || s.state === 'defeated') continue;
          if (Math.hypot(s.x - t.x, s.z - t.z) < 22) counts[s.faction] = (counts[s.faction] || 0) + 1;
        }
      }

      const defenders = t.owner === 'neutral' ? 0 : (counts[t.owner] || 0);
      let topAtk = null, topCnt = 0;
      for (const [fac, cnt] of Object.entries(counts)) {
        if (fac !== t.owner && cnt > topCnt) { topCnt = cnt; topAtk = fac; }
      }

      if (topAtk && topCnt > defenders) {
        if (t.capturingBy !== topAtk) {
          t.capturingBy = topAtk;
          t.captureProgress = 0;
        }
        t.captureProgress = Math.min(100, t.captureProgress + (topCnt - defenders) * 14 * dt);
        if (t.captureProgress >= 100) setOwner(t, topAtk);
      } else if (!topAtk && t.owner !== 'neutral' && t.captureProgress < 100) {
        t.captureProgress = Math.min(100, t.captureProgress + 10 * dt);
      }
    }

    // Periodic resource income from all player-owned territories -> real Economy & Treasury!
    incomeTimer += dt;
    if (incomeTimer >= 10 && KOW.Economy) {
      incomeTimer = 0;
      const totals = { gold: 0, wood: 0, stone: 0, iron: 0, food: 0 };
      for (const t of territories) {
        if (t.owner !== 'player') continue;
        for (const [k, v] of Object.entries(t.income)) totals[k] = (totals[k] || 0) + v;
      }
      if (totals.gold + totals.wood + totals.stone + totals.iron + totals.food > 0) {
        KOW.Economy.addResources(totals, 'battle');
      }
    }
  }

  function findNearest(x, z) {
    let best = null, bd = Infinity;
    for (const t of territories) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d < bd) { bd = d; best = t; }
    }
    return { territory: best, dist: bd };
  }

  function serialize() {
    const out = {};
    for (const t of territories) out[t.id] = t.owner;
    return out;
  }

  function hydrate(map) {
    if (!map) return;
    for (const t of territories) {
      if (map[t.id]) setOwner(t, map[t.id], true);
    }
  }

  return {
    init, update, territories, setOwner, findNearest,
    factionColor, factionLabel, serialize, hydrate,
    getOwnedCount(fid) { return territories.filter((t) => t.owner === fid).length; },
  };
})();
