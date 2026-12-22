// ============================================================================
// KINGDOMS OF WAR — Open World Territory Conquest, Villages & Living Civilians
// 16 distinct conquerable territories across the 1800x1800 continent alongside
// all 10 castles. Features 3D villages (cottages, farms, fences, wells, paths),
// living civilians that work/walk/flee/shelter inside cottage doors (never
// vanishing abruptly), village guards for real non-graphic capture battles,
// dynamic flag & ring colors for all 10 independent kingdoms, and AI expansion.
// ============================================================================

KOW.Territories = (function () {
  let scene = null;
  let guardsSpawned = false;
  let _matCache = {};
  let _geoCache = {};
  let lodFrame = 0;

  function getMat(key, factory) {
    if (!_matCache[key]) _matCache[key] = factory();
    return _matCache[key];
  }

  function getGeo(key, factory) {
    if (!_geoCache[key]) _geoCache[key] = factory();
    return _geoCache[key];
  }

  function disposeCaches() {
    for (const k in _matCache) { if (_matCache[k] && _matCache[k].dispose) _matCache[k].dispose(); }
    for (const k in _geoCache) { if (_geoCache[k] && _geoCache[k].dispose) _geoCache[k].dispose(); }
    _matCache = {};
    _geoCache = {};
  }

  function getLodDistances() {
    const q = (KOW.Game && KOW.Game.getGraphicsQuality) ? KOW.Game.getGraphicsQuality() : 'medium';
    if (q === 'low')   return { anim: 55,  stream: 190 };
    if (q === 'high')  return { anim: 100, stream: 330 };
    if (q === 'ultra') return { anim: 125, stream: 420 };
    return { anim: 75, stream: 250 };
  }

  const DEFINITIONS = [
    { id: 't_crossroads',  name: "King's Crossroads",  type: 'trade',    x: 0,    z: 0,    r: 68, pop: 180, income: { gold: 4 },                  desc: 'Central stone crossroads connecting all great realms.' },
    { id: 't_golden_farm', name: 'Golden Wheatfields', type: 'farm',     x: -140, z: 240,  r: 72, pop: 240, income: { food: 10, gold: 2 },        desc: 'Fertile southern farmland feeding nearby armies.' },
    { id: 't_east_farm',   name: 'Sunlit Orchards',    type: 'farm',     x: 160,  z: 220,  r: 68, pop: 210, income: { food: 8, gold: 2 },         desc: 'Lush grain terraces & orchards along the royal road.' },
    { id: 't_whisper_wd',  name: 'Whispering Woods',   type: 'forest',   x: -190, z: 75,   r: 76, pop: 90,  income: { wood: 9, food: 8 },         desc: 'Dense ancient timber forest rich in construction wood.' },
    { id: 't_pine_fl',     name: 'Emerald Pines',      type: 'forest',   x: 205,  z: -155, r: 78, pop: 85,  income: { wood: 10 },                 desc: 'Tall pine woodland ideal for siege engines and arrows.' },
    { id: 't_iron_ridge',  name: 'Iron Ridge Mines',   type: 'mine',     x: -165, z: -265, r: 70, pop: 130, income: { iron: 5, stone: 6, gold: 3 }, desc: 'Deep iron and granite veins carved into the northern ridge.' },
    { id: 't_silver_vein', name: 'Silvervein Quarry',  type: 'mine',     x: 175,  z: -310, r: 68, pop: 145, income: { stone: 7, gold: 4, iron: 3 }, desc: 'High-value silver & stone quarry fueling castle upgrades.' },
    { id: 't_oak_vlg',     name: 'Oakhaven Village',   type: 'village',  x: 120,  z: 105,  r: 62, pop: 320, income: { gold: 4, food: 12 },        desc: 'Bustling merchant village generating steady taxes.' },
    { id: 't_mill_vlg',    name: 'Millbrook Hamlet',   type: 'village',  x: -440, z: -30,  r: 64, pop: 270, income: { gold: 3, food: 5 },         desc: 'Peaceful riverside settlement along the western border.' },
    { id: 't_river_val',   name: 'Azure River Valley', type: 'river',    x: -115, z: -15,  r: 70, pop: 150, income: { food: 6, gold: 3 },         desc: 'Strategic river crossing with fertile valley banks.' },
    { id: 't_east_coast',  name: 'Amber Coastline',    type: 'coast',    x: 470,  z: -60,  r: 78, pop: 260, income: { gold: 5, food: 6 },         desc: 'Coastal fishing & maritime trade port.' },
    { id: 't_west_bay',    name: 'Silver Bay Harbor',  type: 'coast',    x: -475, z: 260,  r: 76, pop: 230, income: { gold: 4, food: 6 },         desc: 'Sheltered western bay welcoming merchant vessels.' },
    { id: 't_north_pass',  name: 'Frostwind Pass',     type: 'mountain', x: -165, z: -475, r: 74, pop: 60,  income: { stone: 8, iron: 4 },        desc: 'Commanding highland pass overlooking the northern plains.' },
    { id: 't_east_plains', name: 'Starfall Plains',    type: 'plains',   x: 455,  z: 275,  r: 82, pop: 140, income: { food: 5, gold: 3 },         desc: 'Wide open grasslands perfect for cavalry maneuvers.' },
    { id: 't_west_plains', name: 'Verdant Meadows',    type: 'plains',   x: -455, z: -310, r: 80, pop: 135, income: { food: 6, wood: 14 },        desc: 'Rolling meadowland claimed by roaming border patrols.' },
    { id: 't_south_trade', name: 'Southwatch Market',  type: 'trade',    x: 0,    z: 425,  r: 72, pop: 290, income: { gold: 6 },                  desc: 'Major southern caravan hub yielding rich trade tolls.' },
  ];

  // Initial defenders mapped to real nearby AI factions so capture battles work
  // seamlessly with combat & diplomacy without consuming player army cap (50/50).
  const INITIAL_GUARD_FACTION = {
    t_oak_vlg: 'ironhold',
    t_mill_vlg: 'riverwatch',
    t_golden_farm: 'sunspire',
    t_east_farm: 'verdant',
    t_crossroads: 'goldhaven',
    t_south_trade: 'falcon',
  };

  const TUNIC_COLORS = [0x8b5e3c, 0x4f6d7a, 0x6b705c, 0xb08968, 0x9c6644, 0x5c677d, 0x7f5539, 0x6c757d];
  const territories = [];
  const villagers = [];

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

  // ── 3D Medieval Cottage Builder (with explicit door coordinates) ──
  function createCottage(parentGroup, worldX, worldZ, rotY, roofHex) {
    const g = new THREE.Group();
    const gy = KOW.World.getHeight(worldX, worldZ);
    g.position.set(worldX, gy, worldZ);
    g.rotation.y = rotY;

    const wallMat = getMat('vlg_wall', () => new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.9 }));
    const timberMat = getMat('vlg_timber', () => new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 }));
    const doorMat = getMat('vlg_door', () => new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.9 }));
    const winMat = getMat('vlg_win', () => new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0x92400e, emissiveIntensity: 0.35, roughness: 0.5 }));
    const roofMat = getMat(`vlg_roof_${roofHex}`, () => new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.85 }));

    // Stone foundation
    const base = new THREE.Mesh(
      getGeo('vlg_base', () => new THREE.BoxGeometry(5.6, 0.7, 4.4)),
      getMat('vlg_stone', () => new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.95 }))
    );
    base.position.y = 0.25;
    g.add(base);

    // Main plaster house body
    const body = new THREE.Mesh(getGeo('vlg_body', () => new THREE.BoxGeometry(5.2, 3.0, 4.0)), wallMat);
    body.position.y = 1.95;
    g.add(body);

    // Pitched gable roof
    const roof = new THREE.Mesh(getGeo('vlg_roof', () => new THREE.ConeGeometry(4.1, 2.3, 4)), roofMat);
    roof.position.y = 4.55;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.05, 1.0, 0.85);
    g.add(roof);

    // Front wooden door (+Z face)
    const door = new THREE.Mesh(getGeo('vlg_door', () => new THREE.BoxGeometry(1.1, 1.9, 0.14)), doorMat);
    door.position.set(0, 1.25, 2.02);
    g.add(door);

    // Side timber beams & warm windows
    const winL = new THREE.Mesh(getGeo('vlg_win', () => new THREE.BoxGeometry(0.7, 0.7, 0.12)), winMat);
    winL.position.set(-1.45, 2.1, 2.02);
    g.add(winL);
    const winR = new THREE.Mesh(getGeo('vlg_win', () => new THREE.BoxGeometry(0.7, 0.7, 0.12)), winMat);
    winR.position.set(1.45, 2.1, 2.02);
    g.add(winR);

    const beam = new THREE.Mesh(getGeo('vlg_beam', () => new THREE.BoxGeometry(5.32, 0.2, 4.12)), timberMat);
    beam.position.y = 3.45;
    g.add(beam);

    parentGroup.add(g);

    // Door entry point in world space (slightly in front of +Z door)
    const doorLocalZ = 2.6;
    const doorX = worldX + Math.sin(rotY) * doorLocalZ;
    const doorZ = worldZ + Math.cos(rotY) * doorLocalZ;
    return { x: worldX, z: worldZ, doorX, doorZ, group: g };
  }

  // ── 3D Farm Plot & Wooden Fence ──
  function createFarmPlot(parentGroup, worldX, worldZ, rotY) {
    const g = new THREE.Group();
    const gy = KOW.World.getHeight(worldX, worldZ);
    g.position.set(worldX, gy, worldZ);
    g.rotation.y = rotY;

    const soil = new THREE.Mesh(
      getGeo('vlg_soil', () => new THREE.BoxGeometry(7.2, 0.18, 5.2)),
      getMat('vlg_soil', () => new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.98 }))
    );
    soil.position.y = 0.08;
    g.add(soil);

    const wheatMat = getMat('vlg_wheat', () => new THREE.MeshStandardMaterial({ color: 0xd4a33b, roughness: 0.9 }));
    for (let i = -2; i <= 2; i++) {
      const row = new THREE.Mesh(getGeo('vlg_wheat_row', () => new THREE.BoxGeometry(6.4, 0.52, 0.42)), wheatMat);
      row.position.set(0, 0.36, i * 0.95);
      g.add(row);
    }

    const fenceMat = getMat('vlg_fence', () => new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.95 }));
    const railN = new THREE.Mesh(getGeo('vlg_rail', () => new THREE.BoxGeometry(7.4, 0.16, 0.16)), fenceMat);
    railN.position.set(0, 0.72, -2.6);
    g.add(railN);
    const railS = railN.clone();
    railS.position.z = 2.6;
    g.add(railS);

    parentGroup.add(g);
    return { x: worldX, z: worldZ };
  }

  // ── Stone Village Well & Radiating Dirt Paths ──
  function createVillageCenterProps(t) {
    const gy = KOW.World.getHeight(t.x, t.z);
    const g = new THREE.Group();
    g.position.set(t.x, gy, t.z);

    // Stone well off-center from the flag pole
    const wellStone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.9, 10),
      getMat('vlg_stone', () => new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.95 }))
    );
    wellStone.position.set(5.2, 0.45, 3.0);
    g.add(wellStone);

    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 10),
      getMat('vlg_water', () => new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.2 }))
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(5.2, 0.88, 3.0);
    g.add(water);

    t.settlementGroup.add(g);
  }

  function createPathStrip(parentGroup, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = KOW.World.getHeight(mx, mz);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, len),
      getMat('vlg_path', () => new THREE.MeshStandardMaterial({ color: 0xa89274, roughness: 0.98, side: THREE.DoubleSide }))
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -Math.atan2(dx, dz);
    strip.position.set(mx, my + 0.14, mz);
    parentGroup.add(strip);
  }

  // ── Ambient Living Villager Builder (Non-combatant, strictly non-graphic) ──
  function createVillager(territory, idx) {
    const tunicHex = TUNIC_COLORS[idx % TUNIC_COLORS.length];
    const tunicMat = getMat(`civ_tunic_${tunicHex}`, () => new THREE.MeshStandardMaterial({ color: tunicHex, roughness: 0.85 }));
    const skinMat = getMat('civ_skin', () => new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.8 }));
    const pantsMat = getMat('civ_pants', () => new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.9 }));

    const g = new THREE.Group();

    const torso = new THREE.Mesh(getGeo('civ_torso', () => new THREE.BoxGeometry(0.56, 0.72, 0.34)), tunicMat);
    torso.position.y = 1.05;
    g.add(torso);

    const head = new THREE.Mesh(getGeo('civ_head', () => new THREE.BoxGeometry(0.38, 0.38, 0.38)), skinMat);
    head.position.y = 1.66;
    g.add(head);

    const legGeo = getGeo('civ_leg', () => new THREE.BoxGeometry(0.2, 0.68, 0.22));
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.15, 0.34, 0);
    g.add(legL);
    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.15, 0.34, 0);
    g.add(legR);

    const armGeo = getGeo('civ_arm', () => new THREE.BoxGeometry(0.17, 0.62, 0.18));
    const armL = new THREE.Mesh(armGeo, tunicMat);
    armL.position.set(-0.39, 1.05, 0);
    g.add(armL);
    const armR = new THREE.Mesh(armGeo, tunicMat);
    armR.position.set(0.39, 1.05, 0);
    g.add(armR);

    const homeHouse = territory.houses.length ? territory.houses[idx % territory.houses.length] : null;
    const angle = (idx / Math.max(1, 5)) * Math.PI * 2;
    const startX = homeHouse ? homeHouse.doorX : territory.x + Math.cos(angle) * 14;
    const startZ = homeHouse ? homeHouse.doorZ : territory.z + Math.sin(angle) * 14;
    const sy = KOW.World.getHeight(startX, startZ);
    g.position.set(startX, sy, startZ);
    territory.settlementGroup.add(g);

    const v = {
      territory,
      group: g,
      legL, legR, armL, armR,
      x: startX,
      z: startZ,
      targetX: territory.x + Math.cos(angle) * 10,
      targetZ: territory.z + Math.sin(angle) * 10,
      homeHouse,
      preferShelter: (idx % 2 === 0) && !!homeHouse,
      state: 'walk', // 'walk' | 'work' | 'flee' | 'shelter'
      waitTimer: Math.random() * 2.5,
      shelterTimer: 0,
      phase: Math.random() * Math.PI * 2,
      speed: 2.3 + (idx % 3) * 0.25,
    };
    villagers.push(v);
    return v;
  }

  function populateSettlement(t) {
    t.houses = [];
    t.farms = [];
    t.settlementGroup = new THREE.Group();
    scene.add(t.settlementGroup);
    if (t.type !== 'village' && t.type !== 'farm' && t.type !== 'trade') return;

    const roofPalette = [0x8b4513, 0x7c2d12, 0x475569, 0x6b4f35];
    const houseCount = t.type === 'village' ? 4 : (t.type === 'trade' ? 3 : 2);
    const farmCount = t.type === 'farm' ? 3 : (t.type === 'village' ? 1 : 0);

    for (let i = 0; i < houseCount; i++) {
      const ang = (i / houseCount) * Math.PI * 2 + 0.45;
      const dist = t.type === 'village' ? 21 : 20;
      const hx = t.x + Math.cos(ang) * dist;
      const hz = t.z + Math.sin(ang) * dist;
      // Face door back toward the village center
      const rotY = Math.atan2(t.x - hx, t.z - hz);
      const house = createCottage(t.settlementGroup, hx, hz, rotY, roofPalette[i % roofPalette.length]);
      t.houses.push(house);
      createPathStrip(t.settlementGroup, t.x, t.z, house.doorX, house.doorZ);
    }

    for (let i = 0; i < farmCount; i++) {
      const ang = (i / Math.max(1, farmCount)) * Math.PI * 2 + 1.25;
      const dist = t.type === 'farm' ? 26 : 29;
      const fx = t.x + Math.cos(ang) * dist;
      const fz = t.z + Math.sin(ang) * dist;
      const rotY = ang + Math.PI / 2;
      const farm = createFarmPlot(t.settlementGroup, fx, fz, rotY);
      t.farms.push(farm);
    }

    if (t.type === 'village' || t.type === 'trade') {
      createVillageCenterProps(t);
    }

    const civCount = t.type === 'village' ? 6 : (t.type === 'trade' ? 5 : 4);
    for (let i = 0; i < civCount; i++) {
      createVillager(t, i);
    }
  }

  function spawnVillageGuardsOnce() {
    if (guardsSpawned || !KOW.Army || !KOW.Army.spawnSoldier) return;
    guardsSpawned = true;
    for (const t of territories) {
      const guardFac = (t.owner && t.owner !== 'neutral' && t.owner !== 'player')
        ? t.owner
        : INITIAL_GUARD_FACTION[t.id];
      if (!guardFac) continue;
      if (t.owner === 'neutral') {
        t.owner = guardFac;
        const col = factionColor(guardFac);
        if (t.flagMat) t.flagMat.color.setHex(col);
        if (t.ringMat) t.ringMat.color.setHex(col);
      }
      const guardCount = t.type === 'village' ? 3 : 2;
      for (let i = 0; i < guardCount; i++) {
        const ang = (i / guardCount) * Math.PI * 2;
        const gx = t.x + Math.cos(ang) * 9.5;
        const gz = t.z + Math.sin(ang) * 9.5;
        KOW.Army.spawnSoldier('spearman', guardFac, gx, gz);
      }
    }
  }

  function init(threeScene) {
    scene = threeScene;
    territories.length = 0;
    villagers.length = 0;
    guardsSpawned = false;
    disposeCaches();

    DEFINITIONS.forEach((def) => {
      const y = KOW.World.getHeight(def.x, def.z);
      const group = new THREE.Group();
      group.position.set(def.x, y, def.z);

      // Visible 3D Ownership Banner Pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 9.5, 6),
        getMat('terr_pole', () => new THREE.MeshStandardMaterial({ color: 0x3b2d1f, roughness: 0.9 }))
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
      const t = {
        ...def,
        owner: 'neutral',
        captureProgress: 0, // 0..100 toward capturingBy
        capturingBy: null,
        group,
        flagMat,
        ringMat,
        houses: [],
        farms: [],
      };
      territories.push(t);
      populateSettlement(t);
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
        const paid = KOW.Economy && KOW.Economy.claimRewardOnce(`terr_cap:${t.id}`, { gold: 30 }, 'territory');
        KOW.UI.toast(paid ? `🗺️ Territory Captured: ${t.name}! (+30 Gold bonus)` : `🗺️ Territory Reclaimed: ${t.name}!`, 'good');
      } else {
        KOW.UI.toast(`${factionLabel(newOwner)} claimed ${t.name}!`, 'info');
      }
    }
  }

  function pickVillagerDestination(v) {
    const t = v.territory;
    if (t.farms.length && Math.random() < 0.4) {
      const f = t.farms[Math.floor(Math.random() * t.farms.length)];
      v.targetX = f.x + (Math.random() - 0.5) * 4;
      v.targetZ = f.z + (Math.random() - 0.5) * 3;
    } else if (t.houses.length && Math.random() < 0.45) {
      const h = t.houses[Math.floor(Math.random() * t.houses.length)];
      v.targetX = h.doorX + (Math.random() - 0.5) * 2;
      v.targetZ = h.doorZ + (Math.random() - 0.5) * 2;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rad = 6 + Math.random() * 14;
      v.targetX = t.x + Math.cos(ang) * rad;
      v.targetZ = t.z + Math.sin(ang) * rad;
    }
  }

  function findNearestThreat(x, z, territoryOwner, radius, pp, soldiers) {
    let tx = 0, tz = 0, bestD = radius, found = false;
    // Player is considered a threat if inside the danger radius and village is not player-owned
    const dP = Math.hypot(pp.x - x, pp.z - z);
    if (dP < bestD && territoryOwner !== 'player') {
      bestD = dP; tx = pp.x; tz = pp.z; found = true;
    }
    if (soldiers) {
      for (let i = 0; i < soldiers.length; i++) {
        const s = soldiers[i];
        if (!s.active || s.state === 'defeated') continue;
        if (s.faction === territoryOwner) continue;
        const dS = Math.hypot(s.x - x, s.z - z);
        if (dS < bestD) {
          bestD = dS; tx = s.x; tz = s.z; found = true;
        }
      }
    }
    return found ? { x: tx, z: tz, dist: bestD } : null;
  }

  function updateVillagers(dt, pp, soldiers, lod) {
    for (let i = 0; i < villagers.length; i++) {
      const v = villagers[i];
      const t = v.territory;
      const dPlayerTerr = Math.hypot(pp.x - t.x, pp.z - t.z);
      // Tier 3: outside stream radius -> culled with parent settlementGroup (0 AI/GPU cost)
      if (dPlayerTerr > lod.stream) continue;
      // Tier 2: distant silhouette -> lightweight throttled simulation (every 4th frame)
      const isFullSim = dPlayerTerr <= lod.anim;
      if (!isFullSim && ((lodFrame + i) & 3) !== 0) continue;
      const effDt = isFullSim ? dt : dt * 4;

      const threat = findNearestThreat(v.x, v.z, t.owner, 18, pp, soldiers);

      if (v.state === 'shelter') {
        v.group.visible = false;
        const dangerNear = findNearestThreat(v.x, v.z, t.owner, 24, pp, soldiers);
        if (!dangerNear) {
          v.shelterTimer += effDt;
          if (v.shelterTimer >= 6.0) {
            v.state = 'walk';
            v.shelterTimer = 0;
            v.group.visible = true;
            if (v.homeHouse) {
              v.x = v.homeHouse.doorX;
              v.z = v.homeHouse.doorZ;
            }
            pickVillagerDestination(v);
          }
        } else {
          v.shelterTimer = 0;
        }
        continue;
      }

      v.group.visible = true;

      if (threat) {
        v.state = 'flee';
        if (v.preferShelter && v.homeHouse) {
          // Run physically to the nearest cottage door and shelter inside
          v.targetX = v.homeHouse.doorX;
          v.targetZ = v.homeHouse.doorZ;
          const dDoor = Math.hypot(v.targetX - v.x, v.targetZ - v.z);
          if (dDoor < 1.35) {
            v.state = 'shelter';
            v.shelterTimer = 0;
            v.group.visible = false;
            continue;
          }
        } else {
          // Flee outward away from the danger point (never vanishing abruptly!)
          const ax = v.x - threat.x;
          const az = v.z - threat.z;
          const len = Math.hypot(ax, az) || 1;
          v.targetX = v.x + (ax / len) * 14;
          v.targetZ = v.z + (az / len) * 14;
        }
      } else if (v.state === 'flee') {
        v.state = 'walk';
        pickVillagerDestination(v);
      }

      if (v.state === 'work') {
        v.waitTimer -= effDt;
        v.phase += dt * 4.2;
        v.armL.rotation.x = Math.sin(v.phase) * 0.45 - 0.35;
        v.armR.rotation.x = -Math.sin(v.phase) * 0.45 - 0.35;
        v.legL.rotation.x = 0;
        v.legR.rotation.x = 0;
        if (v.waitTimer <= 0) {
          v.state = 'walk';
          pickVillagerDestination(v);
        }
        continue;
      }

      // Move toward target (walk or flee)
      const dx = v.targetX - v.x;
      const dz = v.targetZ - v.z;
      const dist = Math.hypot(dx, dz);
      const moveSpd = v.state === 'flee' ? v.speed * 2.15 : v.speed;

      if (dist > 0.6) {
        const step = Math.min(dist, moveSpd * effDt);
        v.x += (dx / dist) * step;
        v.z += (dz / dist) * step;
        const gy = KOW.World.getHeight(v.x, v.z);
        v.group.position.set(v.x, gy, v.z);
        v.group.rotation.y = Math.atan2(dx, dz);

        // Limb swing animation only in Tier 1 (full sim near player)
        if (isFullSim) {
          v.phase += effDt * (v.state === 'flee' ? 14 : 7.5);
          const amp = v.state === 'flee' ? 0.78 : 0.45;
          v.legL.rotation.x = Math.sin(v.phase) * amp;
          v.legR.rotation.x = -Math.sin(v.phase) * amp;
          v.armL.rotation.x = -Math.sin(v.phase) * amp;
          v.armR.rotation.x = Math.sin(v.phase) * amp;
        }
      } else {
        if (v.state === 'walk') {
          v.state = 'work';
          v.waitTimer = 1.8 + Math.random() * 2.6;
        } else {
          pickVillagerDestination(v);
        }
      }
    }
  }

  function update(dt) {
    lodFrame++;
    if (!guardsSpawned) spawnVillageGuardsOnce();

    const pp = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 208 };
    const soldiers = KOW.Army ? KOW.Army.getSoldiers() : null;
    const lod = getLodDistances();
    const tNow = performance.now() * 0.002;

    for (const t of territories) {
      const dTerr = Math.hypot(pp.x - t.x, pp.z - t.z);
      // Smart Region Streaming: hide far settlements & skip flag animation
      if (t.settlementGroup) {
        const shouldShow = dTerr <= lod.stream;
        if (t.settlementGroup.visible !== shouldShow) t.settlementGroup.visible = shouldShow;
      }
      if (dTerr <= lod.stream + 90) {
        const f = t.group && t.group.getObjectByName('terr_flag');
        if (f) f.rotation.y = Math.sin(tNow * 2.1 + t.x) * 0.2;
      }

      // Dynamic counts for ALL 10 independent kingdoms
      const counts = {};
      if (Math.hypot(pp.x - t.x, pp.z - t.z) < 22) counts.player = (counts.player || 0) + 2;
      if (soldiers) {
        for (let i = 0; i < soldiers.length; i++) {
          const s = soldiers[i];
          if (!s.active || s.state === 'defeated') continue;
          if (Math.hypot(s.x - t.x, s.z - t.z) < 22) {
            counts[s.faction] = (counts[s.faction] || 0) + 1;
          }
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

    updateVillagers(dt, pp, soldiers, lod);
    // Territory income is collected once per 10s cycle inside KOW.Economy.update() (zero double-counting)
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
    getVillagers() { return villagers; },
    getLodDistances,
    disposeCaches,
  };
})();
