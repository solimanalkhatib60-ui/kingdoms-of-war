// // ============================================================================
// KINGDOMS OF WAR — Detailed Castles, 13 Buildings, Conquest & Military Camps
// ============================================================================

KOW.Castle = (function () {
  const castles = [];
  const camps = [];
  let scene = null;
  let lostCastleHistory = new Set();

  function createBanner(colorHex, height) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, height || 7.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2d1f, roughness: 0.9 })
    );
    pole.position.y = (height || 7.5) / 2;
    g.add(pole);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.5, 4, 1),
      new THREE.MeshStandardMaterial({ color: colorHex, side: THREE.DoubleSide, roughness: 0.7 })
    );
    cloth.position.set(1.3, (height || 7.5) - 1.1, 0);
    cloth.name = 'banner_cloth';
    g.add(cloth);
    return g;
  }

  function createCrenellations(width, depth, y, mat) {
    const g = new THREE.Group();
    const merlonW = 1.4;
    const step = 2.6;
    const countX = Math.floor(width / step);
    for (let i = 0; i < countX; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(merlonW, 1.1, 0.9), mat);
      m.position.set(-width / 2 + 1.2 + i * step, y, depth / 2 - 0.45);
      m.castShadow = true;
      g.add(m);
      const m2 = m.clone();
      m2.position.z = -depth / 2 + 0.45;
      g.add(m2);
    }
    return g;
  }

  function buildBuildingMesh(type, factionColor) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x8a857d, roughness: 0.88 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.92 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6f4a2d, roughness: 0.86 });
    const plaster = new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: factionColor, roughness: 0.72 });
    roof.userData.isFactionColored = true;

    if (type === 'wall') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 7.2, 2.4), stone);
      body.position.y = 3.6;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      g.add(createCrenellations(14, 2.4, 7.75, darkStone));
    } else if (type === 'gate') {
      [-5.6, 5.6].forEach((tx) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 11.5, 10), stone);
        tower.position.set(tx, 5.75, 0);
        tower.castShadow = true;
        g.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.2, 10), roof);
        cap.position.set(tx, 13.5, 0);
        cap.castShadow = true;
        g.add(cap);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.0, 3.0), darkStone);
      lintel.position.set(0, 8.6, 0);
      lintel.castShadow = true;
      g.add(lintel);

      const leftDoorPivot = new THREE.Group();
      leftDoorPivot.position.set(-3.2, 0, 0);
      const lDoor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 6.8, 0.55), wood);
      lDoor.position.set(1.58, 3.4, 0);
      lDoor.castShadow = true;
      leftDoorPivot.add(lDoor);
      leftDoorPivot.name = 'left_door';
      g.add(leftDoorPivot);

      const rightDoorPivot = new THREE.Group();
      rightDoorPivot.position.set(3.2, 0, 0);
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 6.8, 0.55), wood);
      rDoor.position.set(-1.58, 3.4, 0);
      rDoor.castShadow = true;
      rightDoorPivot.add(rDoor);
      rightDoorPivot.name = 'right_door';
      g.add(rightDoorPivot);
    } else if (type === 'watchtower' || type === 'archer_tower') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 13.5, 8), stone);
      base.position.y = 6.75;
      base.castShadow = true;
      g.add(base);
      const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.2, 1.2, 8), darkStone);
      platform.position.y = 13.7;
      g.add(platform);
      const conical = new THREE.Mesh(new THREE.ConeGeometry(4.0, 4.4, 8), type === 'archer_tower' ? roof : darkStone);
      conical.position.y = 16.4;
      conical.castShadow = true;
      g.add(conical);
      const b = createBanner(factionColor, 4.0);
      b.position.set(0, 18.0, 0);
      g.add(b);
    } else if (type === 'barracks') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.6, 6.4), plaster);
      base.position.y = 2.3;
      base.castShadow = true;
      g.add(base);
      const timber = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.6, 6.6), wood);
      timber.position.y = 2.4;
      g.add(timber);
      const r = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.8, 4), roof);
      r.position.y = 6.4;
      r.rotation.y = Math.PI / 4;
      r.scale.set(1.25, 1, 0.85);
      r.castShadow = true;
      g.add(r);
    } else if (type === 'stables') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(10, 3.4, 5.5), wood);
      base.position.y = 1.7;
      base.castShadow = true;
      g.add(base);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 6.8, 2.8, 4), roof);
      r.position.y = 4.6;
      r.rotation.y = Math.PI / 4;
      r.scale.set(1.3, 1, 0.72);
      g.add(r);
      [-4.6, 4.6].forEach((fx) => {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 5.0), wood);
        fence.position.set(fx, 0.6, 5.2);
        g.add(fence);
      });
      const frontFence = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.25, 0.25), wood);
      frontFence.position.set(0, 1.0, 7.7);
      g.add(frontFence);
    } else if (type === 'blacksmith') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 6.2), stone);
      hall.position.y = 2.1;
      hall.castShadow = true;
      g.add(hall);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.8, 1.6), darkStone);
      chimney.position.set(2.4, 3.9, -1.8);
      chimney.castShadow = true;
      g.add(chimney);
      const forgeGlow = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.6), new THREE.MeshBasicMaterial({ color: 0xff7b29 }));
      forgeGlow.position.set(-1.5, 1.0, 3.1);
      g.add(forgeGlow);
      const r = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), darkStone);
      r.position.y = 5.5;
      r.rotation.y = Math.PI / 4;
      g.add(r);
    } else if (type === 'farm') {
      const plot = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 8.5), new THREE.MeshStandardMaterial({ color: 0x6b4e2b, roughness: 0.95 }));
      plot.position.y = 0.18;
      plot.receiveShadow = true;
      g.add(plot);
      const wheatMat = new THREE.MeshStandardMaterial({ color: 0xdcb447, roughness: 0.85 });
      for (let i = -3; i <= 3; i++) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.85, 0.65), wheatMat);
        row.position.set(0, 0.65, i * 1.1);
        g.add(row);
      }
      const mill = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 5.2, 6), plaster);
      mill.position.set(4.5, 2.6, -3.5);
      mill.castShadow = true;
      g.add(mill);
      const blades = new THREE.Group();
      blades.position.set(4.5, 4.4, -2.3);
      for (let i = 0; i < 4; i++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.12), wood);
        bl.position.y = 1.6;
        const holder = new THREE.Group();
        holder.rotation.z = (i * Math.PI) / 2;
        holder.add(bl);
        blades.add(holder);
      }
      blades.name = 'windmill_blades';
      g.add(blades);
    } else if (type === 'mine') {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), darkStone);
      mound.scale.set(1.25, 0.85, 1.1);
      mound.position.y = 2.0;
      mound.castShadow = true;
      g.add(mound);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 1.4), wood);
      frame.position.set(0, 1.6, 3.6);
      g.add(frame);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 1.5), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
      hole.position.set(0, 1.3, 3.65);
      g.add(hole);
    } else if (type === 'hospital') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.2, 6.2), new THREE.MeshStandardMaterial({ color: 0xefe9dc, roughness: 0.78 }));
      hall.position.y = 2.1;
      hall.castShadow = true;
      g.add(hall);
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x2e8540 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.1, 0.15), crossMat);
      c1.position.set(0, 2.5, 3.15);
      g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 0.15), crossMat);
      c2.position.set(0, 2.5, 3.15);
      g.add(c2);
      const r = new THREE.Mesh(new THREE.ConeGeometry(6.0, 3.1, 4), new THREE.MeshStandardMaterial({ color: 0x4b779b }));
      r.position.y = 5.6;
      r.rotation.y = Math.PI / 4;
      g.add(r);
    } else if (type === 'storage') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.0, 6.0), wood);
      base.position.y = 2.0;
      base.castShadow = true;
      g.add(base);
      const r = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), darkStone);
      r.position.y = 5.3;
      r.rotation.y = Math.PI / 4;
      g.add(r);
      [-2.2, -1.2, 0].forEach((bx) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), wood);
        barrel.position.set(bx, 0.55, 3.8);
        g.add(barrel);
      });
    } else if (type === 'training_ground') {
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.25, 16), new THREE.MeshStandardMaterial({ color: 0xb29a72 }));
      floor.position.y = 0.12;
      g.add(floor);
      [-2.5, 2.5].forEach((tx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 6), wood);
        post.position.set(tx, 1.1, 0);
        g.add(post);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.25), wood);
        cross.position.set(tx, 1.7, 0);
        g.add(cross);
      });
      const target = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xe63946 }));
      target.rotation.x = Math.PI / 2;
      target.position.set(0, 1.5, -3.5);
      g.add(target);
    } else if (type === 'medical_tent') {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(4.0, 3.8, 4), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.85 }));
      tent.position.y = 1.9; tent.rotation.y = Math.PI / 4; tent.castShadow = true; g.add(tent);
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x2e8540 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.14), crossMat);
      c1.position.set(0, 1.6, 2.25); g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.14), crossMat);
      c2.position.set(0, 1.6, 2.25); g.add(c2);
    } else if (type === 'barricade') {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.6, 0.6), wood);
      beam.position.y = 0.9;
      g.add(beam);
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 6), wood);
        spike.position.set(i * 1.1, 1.0, 0.4);
        spike.rotation.x = 0.55;
        g.add(spike);
      }
    }
    return g;
  }

  function createCastleKeep(castle) {
    const stone = new THREE.MeshStandardMaterial({ color: 0x918c84, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: castle.color, roughness: 0.68 });
    roof.userData.isFactionColored = true;
    const keep = new THREE.Group();

    const body = new THREE.Mesh(new THREE.BoxGeometry(14, 15, 14), stone);
    body.position.y = 7.5;
    body.castShadow = true;
    body.receiveShadow = true;
    keep.add(body);

    [[-6.8, -6.8], [6.8, -6.8], [-6.8, 6.8], [6.8, 6.8]].forEach(([tx, tz]) => {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 20, 8), stone);
      turret.position.set(tx, 10, tz);
      turret.castShadow = true;
      keep.add(turret);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 4.8, 8), roof);
      cap.position.set(tx, 22.3, tz);
      cap.castShadow = true;
      keep.add(cap);
    });

    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 8.5, 4), roof);
    centralSpire.position.y = 19.2;
    centralSpire.rotation.y = Math.PI / 4;
    keep.add(centralSpire);

    const banner = createBanner(castle.color, 7.0);
    banner.position.set(0, 22.5, 0);
    keep.add(banner);
    keep.position.set(0, 0, -10);
    castle.group.add(keep);
  }

  function buildCastle(site) {
    const faction = KOW.FACTIONS.find((f) => f.id === site.faction) || KOW.FACTIONS[0];
    const y = KOW.World.getHeight(site.x, site.z);
    const group = new THREE.Group();
    group.position.set(site.x, y, site.z);
    group.rotation.y = site.rot || 0;

    const castle = {
      id: site.id,
      name: site.name,
      faction: site.faction,
      ownerName: site.faction === 'player' ? 'You' : faction.name,
      color: faction.color,
      x: site.x, y, z: site.z,
      rot: site.rot || 0,
      group,
      buildings: [],
      gateOpen: site.id === 'site_player' || site.id === 'site_riverwatch',
      captureProgress: 100,
      capturingBy: null,
      level: 1,
      arrowTimer: 0,
    };

    createCastleKeep(castle);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 30, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.94 })
    );
    floor.position.y = 0.1;
    floor.receiveShadow = true;
    group.add(floor);

    // Visible Conquest Capture Zone Ring in Courtyard
    const ringGeo = new THREE.RingGeometry(8.5, 9.6, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: faction.color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.32, 4);
    castle.captureRing = ring;
    group.add(ring);

    const flag = createBanner(faction.color, 8.2);
    flag.position.set(0, 0, 4);
    castle.flagMesh = flag;
    group.add(flag);

    // Perimeter Walls + Gate + Towers + Functional Buildings
    addBuildingToCastle(castle, 'gate', 0, 24, 0);
    addBuildingToCastle(castle, 'wall', -15, 24, 0);
    addBuildingToCastle(castle, 'wall', 15, 24, 0);
    addBuildingToCastle(castle, 'wall', -24, 12, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', 24, 12, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', -24, -4, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', 24, -4, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', -14, -22, 0);
    addBuildingToCastle(castle, 'wall', 14, -22, 0);
    addBuildingToCastle(castle, 'wall', 0, -22, 0);

    addBuildingToCastle(castle, 'archer_tower', -24, 24, 0);
    addBuildingToCastle(castle, 'archer_tower', 24, 24, 0);
    addBuildingToCastle(castle, 'barracks', -14, 7, 0);
    addBuildingToCastle(castle, 'farm', 15, 8, 0);

    scene.add(group);
    castles.push(castle);
    return castle;
  }

  function addBuildingToCastle(castle, type, lx, lz, lrot, level = 1) {
    const def = KOW.BUILDINGS[type];
    if (!def) return null;
    const mesh = buildBuildingMesh(type, castle.color);
    mesh.position.set(lx, 0, lz);
    mesh.rotation.y = lrot || 0;
    const scale = 1 + (level - 1) * 0.1;
    mesh.scale.set(scale, scale, scale);
    castle.group.add(mesh);

    const b = {
      uid: castle.id + '_' + type + '_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      type, level, lx, lz, lrot: lrot || 0,
      hp: Math.round(def.hp * (1 + (level - 1) * 0.35)),
      maxHp: Math.round(def.hp * (1 + (level - 1) * 0.35)),
      mesh, destroyed: false,
    };
    castle.buildings.push(b);
    return b;
  }

  function worldPosOfBuilding(castle, b) {
    const cos = Math.cos(castle.rot);
    const sin = Math.sin(castle.rot);
    return {
      x: castle.x + b.lx * cos + b.lz * sin,
      y: castle.y + 2.5,
      z: castle.z - b.lx * sin + b.lz * cos,
    };
  }

  function getCaptureWorldPos(castle) {
    const cos = Math.cos(castle.rot);
    const sin = Math.sin(castle.rot);
    return { x: castle.x + 4 * sin, y: castle.y, z: castle.z + 4 * cos };
  }

  function getCastleHealth(castle) {
    let hp = 0, max = 0;
    for (const b of castle.buildings) { hp += b.hp; max += b.maxHp; }
    return { hp, max, pct: max > 0 ? Math.round((hp / max) * 100) : 0 };
  }

  function setCastleOwner(castle, newFactionId, newOwnerName, fromNetwork = false) {
    const oldFaction = castle.faction;
    if (oldFaction === newFactionId) return;

    const fac = KOW.FACTIONS.find((f) => f.id === newFactionId) || { color: 0x1d4ed8, name: newOwnerName || newFactionId };
    castle.faction = newFactionId;
    castle.ownerName = newOwnerName || (newFactionId === 'player' ? 'You' : fac.name);
    castle.color = fac.color;
    castle.captureProgress = 100;
    castle.capturingBy = null;

    // Recolor banners, roofs, and capture ring!
    castle.group.traverse((o) => {
      if (o.name === 'banner_cloth' && o.material) o.material.color.setHex(fac.color);
      if (o.isMesh && o.material && o.material.userData && o.material.userData.isFactionColored) {
        o.material.color.setHex(fac.color);
      }
    });
    if (castle.captureRing) castle.captureRing.material.color.setHex(fac.color);

    if (oldFaction === 'player' && newFactionId !== 'player') {
      lostCastleHistory.add(castle.id);
      if (KOW.UI) KOW.UI.toast(`⚠️ ${castle.name} was captured by ${castle.ownerName}! Deploy a Military Camp to rebuild & reclaim it.`, 'warn');
    } else if (newFactionId === 'player') {
      if (KOW.Audio) KOW.Audio.victory();
      if (KOW.Economy) {
        KOW.Economy.claimRewardOnce(`castle_cap:${castle.id}:${Date.now() ? castle.faction : ''}`, { gold: 50, stone: 40, wood: 40 }, 'castle');
        KOW.UI && KOW.UI.toast('+50 Gold Treasury Reward for capturing castle!', 'good');
        KOW.Economy.advanceMission('capture', 1);
        if (lostCastleHistory.has(castle.id)) {
          KOW.Economy.advanceMission('recapture', 1);
          if (KOW.UI) KOW.UI.toast(`🎉 REVENGE COMPLETE! You recaptured ${castle.name}!`, 'good');
        } else {
          if (KOW.UI) KOW.UI.toast(`🏰 CONQUEST! You captured ${castle.name}!`, 'good');
        }
      }
    }

    if (!fromNetwork && KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendCastleCapture(castle.id, newFactionId, castle.ownerName);
    }
  }

  // Deploy a real 3D Temporary Military Camp (for defeated players or forward sieges!)
  function deployMilitaryCamp(x, z, factionId = 'player', ownerName = 'You', fromNetwork = false) {
    const fac = KOW.FACTIONS.find((f) => f.id === factionId) || KOW.FACTIONS[0];
    const y = KOW.World.getHeight(x, z);
    const g = new THREE.Group();
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: fac.color, roughness: 0.72 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });

    // Command Tent + 2 Side Tents
    const mainTent = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.2, 4), canvasMat);
    mainTent.position.set(0, 2.1, -3);
    mainTent.rotation.y = Math.PI / 4;
    mainTent.castShadow = true;
    g.add(mainTent);
    const stripe = new THREE.Mesh(new THREE.ConeGeometry(3.9, 1.4, 4), trimMat);
    stripe.position.set(0, 3.3, -3);
    stripe.rotation.y = Math.PI / 4;
    g.add(stripe);

    [-5.5, 5.5].forEach((tx) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.9, 4), canvasMat);
      t.position.set(tx, 1.45, 1.5);
      t.rotation.y = Math.PI / 4;
      t.castShadow = true;
      g.add(t);
    });

    // Campfire glow + wooden stake arc
    const fire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: 0xff8c2b }));
    fire.position.set(0, 0.55, 2.8);
    g.add(fire);
    const fireLight = new THREE.PointLight(0xff8c2b, 1.4, 18);
    fireLight.position.set(0, 2.0, 2.8);
    g.add(fireLight);

    const banner = createBanner(fac.color, 6.2);
    banner.position.set(2.5, 0, -3.5);
    g.add(banner);

    g.position.set(x, y, z);
    scene.add(g);

    const camp = { id: 'camp_' + Date.now(), faction: factionId, ownerName, color: fac.color, x, y, z, group: g };
    camps.push(camp);
    if (!fromNetwork && KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendCampDeployed({ x, z, faction: factionId, ownerName });
    }
    return camp;
  }

  function init(threeScene) {
    scene = threeScene;
    castles.length = 0;
    camps.length = 0;
    for (const site of KOW.KINGDOM_SITES) {
      buildCastle(site);
    }
  }

  function toggleGate(castle) {
    if (castle.faction !== 'player') {
      if (KOW.UI) KOW.UI.toast('Break or capture this gate first!', 'warn');
      return false;
    }
    castle.gateOpen = !castle.gateOpen;
    if (KOW.Audio) KOW.Audio.gateCreak();
    return castle.gateOpen;
  }

  function damageBuilding(castle, b, dmg) {
    if (!b || b.destroyed) return;
    b.hp = Math.max(0, b.hp - dmg);
    if (b.hp / b.maxHp < 0.5) {
      b.mesh.traverse((o) => {
        if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x2a1400);
      });
    }
    if (b.hp <= 0) {
      b.destroyed = true;
      b.mesh.scale.y = 0.22;
      b.mesh.position.y = -0.35;
      if (KOW.Combat) {
        const wp = worldPosOfBuilding(castle, b);
        KOW.Combat.spawnDustBurst(wp.x, wp.y, wp.z, 18, 0x998e7c);
      }
      if (KOW.UI) KOW.UI.toast(`💥 ${castle.name} ${KOW.BUILDINGS[b.type].name} breached!`, 'good');
    }
  }

  function repairAll(castle) {
    let repaired = 0;
    for (const b of castle.buildings) {
      if (b.hp < b.maxHp || b.destroyed) {
        b.hp = b.maxHp;
        b.destroyed = false;
        const sc = 1 + (b.level - 1) * 0.1;
        b.mesh.scale.set(sc, sc, sc);
        b.mesh.position.y = 0;
        b.mesh.traverse((o) => {
          if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x000000);
        });
        repaired++;
      }
    }
    return repaired;
  }

  function update(dt) {
    const t = performance.now() * 0.002;
    const pp = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 72 };

    for (const castle of castles) {
      castle.group.traverse((obj) => {
        if (obj.name === 'banner_cloth') obj.rotation.y = Math.sin(t * 2.2) * 0.22;
        else if (obj.name === 'windmill_blades') obj.rotation.z -= dt * 0.9;
        else if (obj.name === 'left_door') obj.rotation.y += ((castle.gateOpen ? -Math.PI * 0.48 : 0) - obj.rotation.y) * Math.min(1, dt * 4);
        else if (obj.name === 'right_door') obj.rotation.y += ((castle.gateOpen ? Math.PI * 0.48 : 0) - obj.rotation.y) * Math.min(1, dt * 4);
      });

      // Live Castle Conquest / Capture Zone Logic
      // REAL SIEGE RULE: Attackers can ONLY capture the flag AFTER the main gate is breached/open
      // AND while physically INSIDE the castle courtyard near the flag (never by touching outer walls!).
      const cp = getCaptureWorldPos(castle);
      const gateBreached = isGateBreached(castle);
      if (KOW.Army) {
        const counts = {};
        if (Math.hypot(pp.x - cp.x, pp.z - cp.z) < KOW.CONFIG.CAPTURE_RADIUS && isPointInsideCastle(castle, pp.x, pp.z)) {
          counts.player = (counts.player || 0) + 2;
        }
        for (const s of KOW.Army.getSoldiers()) {
          if (s.state !== 'active') continue;
          if (Math.hypot(s.x - cp.x, s.z - cp.z) < KOW.CONFIG.CAPTURE_RADIUS && isPointInsideCastle(castle, s.x, s.z)) {
            counts[s.faction] = (counts[s.faction] || 0) + 1;
          }
        }

        const defenders = counts[castle.faction] || 0;
        let topAttacker = null, topCount = 0;
        if (gateBreached) {
          for (const [fac, cnt] of Object.entries(counts)) {
            if (fac !== castle.faction && cnt > topCount) { topCount = cnt; topAttacker = fac; }
          }
        }

        if (gateBreached && topAttacker && topCount > defenders) {
          const delta = (topCount - defenders) * KOW.CONFIG.CAPTURE_RATE_PER_UNIT * dt;
          castle.capturingBy = topAttacker;
          castle.captureProgress = Math.max(0, castle.captureProgress - delta);
          if (castle.captureProgress <= 0) {
            setCastleOwner(castle, topAttacker, topAttacker === 'player' ? 'You' : topAttacker);
          }
        } else if (defenders > topCount && castle.captureProgress < 100) {
          castle.captureProgress = Math.min(100, castle.captureProgress + (defenders - topCount) * 3.5 * dt);
          if (castle.captureProgress >= 100) castle.capturingBy = null;
        }
      }

      // Archer towers auto-fire at enemies in range
      castle.arrowTimer -= dt;
      if (castle.arrowTimer <= 0 && KOW.Army && KOW.Combat) {
        castle.arrowTimer = 2.0;
        for (const b of castle.buildings) {
          if (b.type !== 'archer_tower' || b.destroyed) continue;
          const twp = worldPosOfBuilding(castle, b);
          const target = KOW.Army.findNearestEnemy(twp.x, twp.z, castle.faction, 38);
          if (target) {
            KOW.Combat.fireArrow({ x: twp.x, y: twp.y + 11.5, z: twp.z }, { x: target.x, y: target.y + 1.4, z: target.z }, castle.faction, 14 + b.level * 4);
          }
        }
      }
    }
  }

  // REAL PHYSICAL COLLISION: Closed gates & intact walls block player, horses, and soldiers!
  function resolveCollision(x, z, radius = 1.0) {
    let outX = x, outZ = z;
    for (const c of castles) {
      const dx = outX - c.x, dz = outZ - c.z;
      if (Math.hypot(dx, dz) > 36) continue;
      // Transform into castle local space
      const cos = Math.cos(-c.rot), sin = Math.sin(-c.rot);
      let lx = dx * cos + dz * sin;
      let lz = -dx * sin + dz * cos;
      let pushed = false;

      // Perimeter wall bounds: x in [-24, 24], z in [-22, 24]
      for (const b of c.buildings) {
        if (b.destroyed) continue;
        if (b.type === 'gate' && c.gateOpen) continue; // Open gate allows physical entry!
        if (b.type !== 'wall' && b.type !== 'gate') continue;

        const halfW = b.type === 'gate' ? 4.2 : 7.0;
        const halfD = 1.65;
        const rx = lx - b.lx, rz = lz - b.lz;
        const bcos = Math.cos(-b.lrot), bsin = Math.sin(-b.lrot);
        const blx = rx * bcos + rz * bsin;
        const blz = -rx * bsin + rz * bcos;

        if (Math.abs(blx) < halfW + radius && Math.abs(blz) < halfD + radius) {
          const pushZ = (blz >= 0 ? 1 : -1) * (halfD + radius - Math.abs(blz));
          const nbz = blz + pushZ;
          const ic = Math.cos(b.lrot), is = Math.sin(b.lrot);
          lx = b.lx + blx * ic + nbz * is;
          lz = b.lz - blx * is + nbz * ic;
          pushed = true;
        }
      }

      if (pushed) {
        const ic = Math.cos(c.rot), is = Math.sin(c.rot);
        outX = c.x + lx * ic + lz * is;
        outZ = c.z - lx * is + lz * ic;
      }
    }
    return { x: outX, z: outZ };
  }

  function getMainGate(castle) {
    if (!castle || !castle.buildings) return null;
    return castle.buildings.find((b) => b.type === 'gate') || null;
  }

  function isGateBreached(castle) {
    if (!castle) return false;
    if (castle.gateOpen) return true;
    const g = getMainGate(castle);
    return !g || !!g.destroyed;
  }

  function isPointInsideCastle(castle, x, z) {
    if (!castle) return false;
    const dx = x - castle.x, dz = z - castle.z;
    const cos = Math.cos(-castle.rot), sin = Math.sin(-castle.rot);
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    return Math.abs(lx) < 22 && lz > -20 && lz < 22;
  }

  function getGateWorldPos(castle) {
    const cos = Math.cos(castle.rot), sin = Math.sin(castle.rot);
    return {
      inX: castle.x + 14 * sin, inZ: castle.z + 14 * cos,
      gateX: castle.x + 24 * sin, gateZ: castle.z + 24 * cos,
      outX: castle.x + 33 * sin, outZ: castle.z + 33 * cos,
    };
  }

  function findNearestCastle(x, z) {
    let best = null, bd = Infinity;
    for (const c of castles) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < bd) { bd = d; best = c; }
    }
    return { castle: best, dist: bd };
  }

  function getOwnedCastles(factionId = 'player') {
    return castles.filter((c) => c.faction === factionId);
  }

  // Always returns a valid home base (owned castle, OR deployed military camp!)
  function getPlayerHomeOrCamp() {
    const owned = getOwnedCastles('player');
    if (owned.length > 0) return owned[0];
    const camp = camps.find((c) => c.faction === 'player');
    if (camp) return camp;
    return { x: 0, z: 68, isFallback: true };
  }

  function getPlayerCastle() {
    return getOwnedCastles('player')[0] || castles[0];
  }

  return {
    init, update, castles, camps,
    getPlayerCastle, getOwnedCastles, getPlayerHomeOrCamp,
    addBuildingToCastle, worldPosOfBuilding, getCaptureWorldPos, getCastleHealth,
    setCastleOwner, deployMilitaryCamp, toggleGate, damageBuilding, repairAll,
    findNearestCastle, getGateWorldPos, getMainGate, isGateBreached, isPointInsideCastle, resolveCollision, buildBuildingMesh,
  };
})();

// KINGDOMS OF WAR — Detailed Castles, 13 Buildings, Conquest & Military Camps
// ============================================================================

KOW.Castle = (function () {
  const castles = [];
  const camps = [];
  let scene = null;
  let lostCastleHistory = new Set();

  function createBanner(colorHex, height) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, height || 7.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2d1f, roughness: 0.9 })
    );
    pole.position.y = (height || 7.5) / 2;
    g.add(pole);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.5, 4, 1),
      new THREE.MeshStandardMaterial({ color: colorHex, side: THREE.DoubleSide, roughness: 0.7 })
    );
    cloth.position.set(1.3, (height || 7.5) - 1.1, 0);
    cloth.name = 'banner_cloth';
    g.add(cloth);
    return g;
  }

  function createCrenellations(width, depth, y, mat) {
    const g = new THREE.Group();
    const merlonW = 1.4;
    const step = 2.6;
    const countX = Math.floor(width / step);
    for (let i = 0; i < countX; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(merlonW, 1.1, 0.9), mat);
      m.position.set(-width / 2 + 1.2 + i * step, y, depth / 2 - 0.45);
      m.castShadow = true;
      g.add(m);
      const m2 = m.clone();
      m2.position.z = -depth / 2 + 0.45;
      g.add(m2);
    }
    return g;
  }

  function buildBuildingMesh(type, factionColor) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x8a857d, roughness: 0.88 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.92 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6f4a2d, roughness: 0.86 });
    const plaster = new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: factionColor, roughness: 0.72 });
    roof.userData.isFactionColored = true;

    if (type === 'wall') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 7.2, 2.4), stone);
      body.position.y = 3.6;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      g.add(createCrenellations(14, 2.4, 7.75, darkStone));
    } else if (type === 'gate') {
      [-5.6, 5.6].forEach((tx) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 11.5, 10), stone);
        tower.position.set(tx, 5.75, 0);
        tower.castShadow = true;
        g.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.2, 10), roof);
        cap.position.set(tx, 13.5, 0);
        cap.castShadow = true;
        g.add(cap);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.0, 3.0), darkStone);
      lintel.position.set(0, 8.6, 0);
      lintel.castShadow = true;
      g.add(lintel);

      const leftDoorPivot = new THREE.Group();
      leftDoorPivot.position.set(-3.2, 0, 0);
      const lDoor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 6.8, 0.55), wood);
      lDoor.position.set(1.58, 3.4, 0);
      lDoor.castShadow = true;
      leftDoorPivot.add(lDoor);
      leftDoorPivot.name = 'left_door';
      g.add(leftDoorPivot);

      const rightDoorPivot = new THREE.Group();
      rightDoorPivot.position.set(3.2, 0, 0);
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 6.8, 0.55), wood);
      rDoor.position.set(-1.58, 3.4, 0);
      rDoor.castShadow = true;
      rightDoorPivot.add(rDoor);
      rightDoorPivot.name = 'right_door';
      g.add(rightDoorPivot);
    } else if (type === 'watchtower' || type === 'archer_tower') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 13.5, 8), stone);
      base.position.y = 6.75;
      base.castShadow = true;
      g.add(base);
      const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.2, 1.2, 8), darkStone);
      platform.position.y = 13.7;
      g.add(platform);
      const conical = new THREE.Mesh(new THREE.ConeGeometry(4.0, 4.4, 8), type === 'archer_tower' ? roof : darkStone);
      conical.position.y = 16.4;
      conical.castShadow = true;
      g.add(conical);
      const b = createBanner(factionColor, 4.0);
      b.position.set(0, 18.0, 0);
      g.add(b);
    } else if (type === 'barracks') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.6, 6.4), plaster);
      base.position.y = 2.3;
      base.castShadow = true;
      g.add(base);
      const timber = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.6, 6.6), wood);
      timber.position.y = 2.4;
      g.add(timber);
      const r = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.8, 4), roof);
      r.position.y = 6.4;
      r.rotation.y = Math.PI / 4;
      r.scale.set(1.25, 1, 0.85);
      r.castShadow = true;
      g.add(r);
    } else if (type === 'stables') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(10, 3.4, 5.5), wood);
      base.position.y = 1.7;
      base.castShadow = true;
      g.add(base);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 6.8, 2.8, 4), roof);
      r.position.y = 4.6;
      r.rotation.y = Math.PI / 4;
      r.scale.set(1.3, 1, 0.72);
      g.add(r);
      [-4.6, 4.6].forEach((fx) => {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 5.0), wood);
        fence.position.set(fx, 0.6, 5.2);
        g.add(fence);
      });
      const frontFence = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.25, 0.25), wood);
      frontFence.position.set(0, 1.0, 7.7);
      g.add(frontFence);
    } else if (type === 'blacksmith') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 6.2), stone);
      hall.position.y = 2.1;
      hall.castShadow = true;
      g.add(hall);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.8, 1.6), darkStone);
      chimney.position.set(2.4, 3.9, -1.8);
      chimney.castShadow = true;
      g.add(chimney);
      const forgeGlow = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.6), new THREE.MeshBasicMaterial({ color: 0xff7b29 }));
      forgeGlow.position.set(-1.5, 1.0, 3.1);
      g.add(forgeGlow);
      const r = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), darkStone);
      r.position.y = 5.5;
      r.rotation.y = Math.PI / 4;
      g.add(r);
    } else if (type === 'farm') {
      const plot = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 8.5), new THREE.MeshStandardMaterial({ color: 0x6b4e2b, roughness: 0.95 }));
      plot.position.y = 0.18;
      plot.receiveShadow = true;
      g.add(plot);
      const wheatMat = new THREE.MeshStandardMaterial({ color: 0xdcb447, roughness: 0.85 });
      for (let i = -3; i <= 3; i++) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.85, 0.65), wheatMat);
        row.position.set(0, 0.65, i * 1.1);
        g.add(row);
      }
      const mill = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 5.2, 6), plaster);
      mill.position.set(4.5, 2.6, -3.5);
      mill.castShadow = true;
      g.add(mill);
      const blades = new THREE.Group();
      blades.position.set(4.5, 4.4, -2.3);
      for (let i = 0; i < 4; i++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.12), wood);
        bl.position.y = 1.6;
        const holder = new THREE.Group();
        holder.rotation.z = (i * Math.PI) / 2;
        holder.add(bl);
        blades.add(holder);
      }
      blades.name = 'windmill_blades';
      g.add(blades);
    } else if (type === 'mine') {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), darkStone);
      mound.scale.set(1.25, 0.85, 1.1);
      mound.position.y = 2.0;
      mound.castShadow = true;
      g.add(mound);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 1.4), wood);
      frame.position.set(0, 1.6, 3.6);
      g.add(frame);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 1.5), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
      hole.position.set(0, 1.3, 3.65);
      g.add(hole);
    } else if (type === 'hospital') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.2, 6.2), new THREE.MeshStandardMaterial({ color: 0xefe9dc, roughness: 0.78 }));
      hall.position.y = 2.1;
      hall.castShadow = true;
      g.add(hall);
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x2e8540 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.1, 0.15), crossMat);
      c1.position.set(0, 2.5, 3.15);
      g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 0.15), crossMat);
      c2.position.set(0, 2.5, 3.15);
      g.add(c2);
      const r = new THREE.Mesh(new THREE.ConeGeometry(6.0, 3.1, 4), new THREE.MeshStandardMaterial({ color: 0x4b779b }));
      r.position.y = 5.6;
      r.rotation.y = Math.PI / 4;
      g.add(r);
    } else if (type === 'storage') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.0, 6.0), wood);
      base.position.y = 2.0;
      base.castShadow = true;
      g.add(base);
      const r = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), darkStone);
      r.position.y = 5.3;
      r.rotation.y = Math.PI / 4;
      g.add(r);
      [-2.2, -1.2, 0].forEach((bx) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), wood);
        barrel.position.set(bx, 0.55, 3.8);
        g.add(barrel);
      });
    } else if (type === 'training_ground') {
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.25, 16), new THREE.MeshStandardMaterial({ color: 0xb29a72 }));
      floor.position.y = 0.12;
      g.add(floor);
      [-2.5, 2.5].forEach((tx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 6), wood);
        post.position.set(tx, 1.1, 0);
        g.add(post);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.25), wood);
        cross.position.set(tx, 1.7, 0);
        g.add(cross);
      });
      const target = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xe63946 }));
      target.rotation.x = Math.PI / 2;
      target.position.set(0, 1.5, -3.5);
      g.add(target);
    } else if (type === 'medical_tent') {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(4.0, 3.8, 4), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.85 }));
      tent.position.y = 1.9; tent.rotation.y = Math.PI / 4; tent.castShadow = true; g.add(tent);
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x2e8540 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.14), crossMat);
      c1.position.set(0, 1.6, 2.25); g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.14), crossMat);
      c2.position.set(0, 1.6, 2.25); g.add(c2);
    } else if (type === 'barricade') {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.6, 0.6), wood);
      beam.position.y = 0.9;
      g.add(beam);
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 6), wood);
        spike.position.set(i * 1.1, 1.0, 0.4);
        spike.rotation.x = 0.55;
        g.add(spike);
      }
    }
    return g;
  }

  function createCastleKeep(castle) {
    const stone = new THREE.MeshStandardMaterial({ color: 0x918c84, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: castle.color, roughness: 0.68 });
    roof.userData.isFactionColored = true;
    const keep = new THREE.Group();

    const body = new THREE.Mesh(new THREE.BoxGeometry(14, 15, 14), stone);
    body.position.y = 7.5;
    body.castShadow = true;
    body.receiveShadow = true;
    keep.add(body);

    [[-6.8, -6.8], [6.8, -6.8], [-6.8, 6.8], [6.8, 6.8]].forEach(([tx, tz]) => {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 20, 8), stone);
      turret.position.set(tx, 10, tz);
      turret.castShadow = true;
      keep.add(turret);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 4.8, 8), roof);
      cap.position.set(tx, 22.3, tz);
      cap.castShadow = true;
      keep.add(cap);
    });

    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 8.5, 4), roof);
    centralSpire.position.y = 19.2;
    centralSpire.rotation.y = Math.PI / 4;
    keep.add(centralSpire);

    const banner = createBanner(castle.color, 7.0);
    banner.position.set(0, 22.5, 0);
    keep.add(banner);
    keep.position.set(0, 0, -10);
    castle.group.add(keep);
  }

  function buildCastle(site) {
    const faction = KOW.FACTIONS.find((f) => f.id === site.faction) || KOW.FACTIONS[0];
    const y = KOW.World.getHeight(site.x, site.z);
    const group = new THREE.Group();
    group.position.set(site.x, y, site.z);
    group.rotation.y = site.rot || 0;

    const castle = {
      id: site.id,
      name: site.name,
      faction: site.faction,
      ownerName: site.faction === 'player' ? 'You' : faction.name,
      color: faction.color,
      x: site.x, y, z: site.z,
      rot: site.rot || 0,
      group,
      buildings: [],
      gateOpen: site.id === 'site_player' || site.id === 'site_riverwatch',
      captureProgress: 100,
      capturingBy: null,
      level: 1,
      arrowTimer: 0,
    };

    createCastleKeep(castle);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 30, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.94 })
    );
    floor.position.y = 0.1;
    floor.receiveShadow = true;
    group.add(floor);

    // Visible Conquest Capture Zone Ring in Courtyard
    const ringGeo = new THREE.RingGeometry(8.5, 9.6, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: faction.color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.32, 4);
    castle.captureRing = ring;
    group.add(ring);

    const flag = createBanner(faction.color, 8.2);
    flag.position.set(0, 0, 4);
    castle.flagMesh = flag;
    group.add(flag);

    // Perimeter Walls + Gate + Towers + Functional Buildings
    addBuildingToCastle(castle, 'gate', 0, 24, 0);
    addBuildingToCastle(castle, 'wall', -15, 24, 0);
    addBuildingToCastle(castle, 'wall', 15, 24, 0);
    addBuildingToCastle(castle, 'wall', -24, 12, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', 24, 12, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', -24, -4, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', 24, -4, Math.PI / 2);
    addBuildingToCastle(castle, 'wall', -14, -22, 0);
    addBuildingToCastle(castle, 'wall', 14, -22, 0);
    addBuildingToCastle(castle, 'wall', 0, -22, 0);

    addBuildingToCastle(castle, 'archer_tower', -24, 24, 0);
    addBuildingToCastle(castle, 'archer_tower', 24, 24, 0);
    addBuildingToCastle(castle, 'barracks', -14, 7, 0);
    addBuildingToCastle(castle, 'farm', 15, 8, 0);

    scene.add(group);
    castles.push(castle);
    return castle;
  }

  function addBuildingToCastle(castle, type, lx, lz, lrot, level = 1) {
    const def = KOW.BUILDINGS[type];
    if (!def) return null;
    const mesh = buildBuildingMesh(type, castle.color);
    mesh.position.set(lx, 0, lz);
    mesh.rotation.y = lrot || 0;
    const scale = 1 + (level - 1) * 0.1;
    mesh.scale.set(scale, scale, scale);
    castle.group.add(mesh);

    const b = {
      uid: castle.id + '_' + type + '_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      type, level, lx, lz, lrot: lrot || 0,
      hp: Math.round(def.hp * (1 + (level - 1) * 0.35)),
      maxHp: Math.round(def.hp * (1 + (level - 1) * 0.35)),
      mesh, destroyed: false,
    };
    castle.buildings.push(b);
    return b;
  }

  function worldPosOfBuilding(castle, b) {
    const cos = Math.cos(castle.rot);
    const sin = Math.sin(castle.rot);
    return {
      x: castle.x + b.lx * cos + b.lz * sin,
      y: castle.y + 2.5,
      z: castle.z - b.lx * sin + b.lz * cos,
    };
  }

  function getCaptureWorldPos(castle) {
    const cos = Math.cos(castle.rot);
    const sin = Math.sin(castle.rot);
    return { x: castle.x + 4 * sin, y: castle.y, z: castle.z + 4 * cos };
  }

  function getCastleHealth(castle) {
    let hp = 0, max = 0;
    for (const b of castle.buildings) { hp += b.hp; max += b.maxHp; }
    return { hp, max, pct: max > 0 ? Math.round((hp / max) * 100) : 0 };
  }

  function setCastleOwner(castle, newFactionId, newOwnerName, fromNetwork = false) {
    const oldFaction = castle.faction;
    if (oldFaction === newFactionId) return;

    const fac = KOW.FACTIONS.find((f) => f.id === newFactionId) || { color: 0x1d4ed8, name: newOwnerName || newFactionId };
    castle.faction = newFactionId;
    castle.ownerName = newOwnerName || (newFactionId === 'player' ? 'You' : fac.name);
    castle.color = fac.color;
    castle.captureProgress = 100;
    castle.capturingBy = null;

    // Recolor banners, roofs, and capture ring!
    castle.group.traverse((o) => {
      if (o.name === 'banner_cloth' && o.material) o.material.color.setHex(fac.color);
      if (o.isMesh && o.material && o.material.userData && o.material.userData.isFactionColored) {
        o.material.color.setHex(fac.color);
      }
    });
    if (castle.captureRing) castle.captureRing.material.color.setHex(fac.color);

    if (oldFaction === 'player' && newFactionId !== 'player') {
      lostCastleHistory.add(castle.id);
      if (KOW.UI) KOW.UI.toast(`⚠️ ${castle.name} was captured by ${castle.ownerName}! Deploy a Military Camp to rebuild & reclaim it.`, 'warn');
    } else if (newFactionId === 'player') {
      if (KOW.Audio) KOW.Audio.victory();
      if (KOW.Economy) {
        KOW.Economy.claimRewardOnce(`castle_cap:${castle.id}:${Date.now() ? castle.faction : ''}`, { gold: 50, stone: 40, wood: 40 }, 'castle');
        KOW.UI && KOW.UI.toast('+50 Gold Treasury Reward for capturing castle!', 'good');
        KOW.Economy.advanceMission('capture', 1);
        if (lostCastleHistory.has(castle.id)) {
          KOW.Economy.advanceMission('recapture', 1);
          if (KOW.UI) KOW.UI.toast(`🎉 REVENGE COMPLETE! You recaptured ${castle.name}!`, 'good');
        } else {
          if (KOW.UI) KOW.UI.toast(`🏰 CONQUEST! You captured ${castle.name}!`, 'good');
        }
      }
    }

    if (!fromNetwork && KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendCastleCapture(castle.id, newFactionId, castle.ownerName);
    }
  }

  // Deploy a real 3D Temporary Military Camp (for defeated players or forward sieges!)
  function deployMilitaryCamp(x, z, factionId = 'player', ownerName = 'You', fromNetwork = false) {
    const fac = KOW.FACTIONS.find((f) => f.id === factionId) || KOW.FACTIONS[0];
    const y = KOW.World.getHeight(x, z);
    const g = new THREE.Group();
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: fac.color, roughness: 0.72 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });

    // Command Tent + 2 Side Tents
    const mainTent = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.2, 4), canvasMat);
    mainTent.position.set(0, 2.1, -3);
    mainTent.rotation.y = Math.PI / 4;
    mainTent.castShadow = true;
    g.add(mainTent);
    const stripe = new THREE.Mesh(new THREE.ConeGeometry(3.9, 1.4, 4), trimMat);
    stripe.position.set(0, 3.3, -3);
    stripe.rotation.y = Math.PI / 4;
    g.add(stripe);

    [-5.5, 5.5].forEach((tx) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.9, 4), canvasMat);
      t.position.set(tx, 1.45, 1.5);
      t.rotation.y = Math.PI / 4;
      t.castShadow = true;
      g.add(t);
    });

    // Campfire glow + wooden stake arc
    const fire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: 0xff8c2b }));
    fire.position.set(0, 0.55, 2.8);
    g.add(fire);
    const fireLight = new THREE.PointLight(0xff8c2b, 1.4, 18);
    fireLight.position.set(0, 2.0, 2.8);
    g.add(fireLight);

    const banner = createBanner(fac.color, 6.2);
    banner.position.set(2.5, 0, -3.5);
    g.add(banner);

    g.position.set(x, y, z);
    scene.add(g);

    const camp = { id: 'camp_' + Date.now(), faction: factionId, ownerName, color: fac.color, x, y, z, group: g };
    camps.push(camp);
    if (!fromNetwork && KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendCampDeployed({ x, z, faction: factionId, ownerName });
    }
    return camp;
  }

  function init(threeScene) {
    scene = threeScene;
    castles.length = 0;
    camps.length = 0;
    for (const site of KOW.KINGDOM_SITES) {
      buildCastle(site);
    }
  }

  function toggleGate(castle) {
    if (castle.faction !== 'player') {
      if (KOW.UI) KOW.UI.toast('Break or capture this gate first!', 'warn');
      return false;
    }
    castle.gateOpen = !castle.gateOpen;
    if (KOW.Audio) KOW.Audio.gateCreak();
    return castle.gateOpen;
  }

  function damageBuilding(castle, b, dmg) {
    if (!b || b.destroyed) return;
    b.hp = Math.max(0, b.hp - dmg);
    if (b.hp / b.maxHp < 0.5) {
      b.mesh.traverse((o) => {
        if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x2a1400);
      });
    }
    if (b.hp <= 0) {
      b.destroyed = true;
      b.mesh.scale.y = 0.22;
      b.mesh.position.y = -0.35;
      if (KOW.Combat) {
        const wp = worldPosOfBuilding(castle, b);
        KOW.Combat.spawnDustBurst(wp.x, wp.y, wp.z, 18, 0x998e7c);
      }
      if (KOW.UI) KOW.UI.toast(`💥 ${castle.name} ${KOW.BUILDINGS[b.type].name} breached!`, 'good');
    }
  }

  function repairAll(castle) {
    let repaired = 0;
    for (const b of castle.buildings) {
      if (b.hp < b.maxHp || b.destroyed) {
        b.hp = b.maxHp;
        b.destroyed = false;
        const sc = 1 + (b.level - 1) * 0.1;
        b.mesh.scale.set(sc, sc, sc);
        b.mesh.position.y = 0;
        b.mesh.traverse((o) => {
          if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x000000);
        });
        repaired++;
      }
    }
    return repaired;
  }

  function update(dt) {
    const t = performance.now() * 0.002;
    const pp = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 72 };

    for (const castle of castles) {
      castle.group.traverse((obj) => {
        if (obj.name === 'banner_cloth') obj.rotation.y = Math.sin(t * 2.2) * 0.22;
        else if (obj.name === 'windmill_blades') obj.rotation.z -= dt * 0.9;
        else if (obj.name === 'left_door') obj.rotation.y += ((castle.gateOpen ? -Math.PI * 0.48 : 0) - obj.rotation.y) * Math.min(1, dt * 4);
        else if (obj.name === 'right_door') obj.rotation.y += ((castle.gateOpen ? Math.PI * 0.48 : 0) - obj.rotation.y) * Math.min(1, dt * 4);
      });

      // Live Castle Conquest / Capture Zone Logic
      // REAL SIEGE RULE: Attackers can ONLY capture the flag AFTER the main gate is breached/open
      // AND while physically INSIDE the castle courtyard near the flag (never by touching outer walls!).
      const cp = getCaptureWorldPos(castle);
      const gateBreached = isGateBreached(castle);
      if (KOW.Army) {
        const counts = {};
        if (Math.hypot(pp.x - cp.x, pp.z - cp.z) < KOW.CONFIG.CAPTURE_RADIUS && isPointInsideCastle(castle, pp.x, pp.z)) {
          counts.player = (counts.player || 0) + 2;
        }
        for (const s of KOW.Army.getSoldiers()) {
          if (s.state !== 'active') continue;
          if (Math.hypot(s.x - cp.x, s.z - cp.z) < KOW.CONFIG.CAPTURE_RADIUS && isPointInsideCastle(castle, s.x, s.z)) {
            counts[s.faction] = (counts[s.faction] || 0) + 1;
          }
        }

        const defenders = counts[castle.faction] || 0;
        let topAttacker = null, topCount = 0;
        if (gateBreached) {
          for (const [fac, cnt] of Object.entries(counts)) {
            if (fac !== castle.faction && cnt > topCount) { topCount = cnt; topAttacker = fac; }
          }
        }

        if (gateBreached && topAttacker && topCount > defenders) {
          const delta = (topCount - defenders) * KOW.CONFIG.CAPTURE_RATE_PER_UNIT * dt;
          castle.capturingBy = topAttacker;
          castle.captureProgress = Math.max(0, castle.captureProgress - delta);
          if (castle.captureProgress <= 0) {
            setCastleOwner(castle, topAttacker, topAttacker === 'player' ? 'You' : topAttacker);
          }
        } else if (defenders > topCount && castle.captureProgress < 100) {
          castle.captureProgress = Math.min(100, castle.captureProgress + (defenders - topCount) * 3.5 * dt);
          if (castle.captureProgress >= 100) castle.capturingBy = null;
        }
      }

      // Archer towers auto-fire at enemies in range
      castle.arrowTimer -= dt;
      if (castle.arrowTimer <= 0 && KOW.Army && KOW.Combat) {
        castle.arrowTimer = 2.0;
        for (const b of castle.buildings) {
          if (b.type !== 'archer_tower' || b.destroyed) continue;
          const twp = worldPosOfBuilding(castle, b);
          const target = KOW.Army.findNearestEnemy(twp.x, twp.z, castle.faction, 38);
          if (target) {
            KOW.Combat.fireArrow({ x: twp.x, y: twp.y + 11.5, z: twp.z }, { x: target.x, y: target.y + 1.4, z: target.z }, castle.faction, 14 + b.level * 4);
          }
        }
      }
    }
  }

  // REAL PHYSICAL COLLISION: Closed gates & intact walls block player, horses, and soldiers!
  function resolveCollision(x, z, radius = 1.0) {
    let outX = x, outZ = z;
    for (const c of castles) {
      const dx = outX - c.x, dz = outZ - c.z;
      if (Math.hypot(dx, dz) > 36) continue;
      // Transform into castle local space
      const cos = Math.cos(-c.rot), sin = Math.sin(-c.rot);
      let lx = dx * cos + dz * sin;
      let lz = -dx * sin + dz * cos;
      let pushed = false;

      // Perimeter wall bounds: x in [-24, 24], z in [-22, 24]
      for (const b of c.buildings) {
        if (b.destroyed) continue;
        if (b.type === 'gate' && c.gateOpen) continue; // Open gate allows physical entry!
        if (b.type !== 'wall' && b.type !== 'gate') continue;

        const halfW = b.type === 'gate' ? 4.2 : 7.0;
        const halfD = 1.65;
        const rx = lx - b.lx, rz = lz - b.lz;
        const bcos = Math.cos(-b.lrot), bsin = Math.sin(-b.lrot);
        const blx = rx * bcos + rz * bsin;
        const blz = -rx * bsin + rz * bcos;

        if (Math.abs(blx) < halfW + radius && Math.abs(blz) < halfD + radius) {
          const pushZ = (blz >= 0 ? 1 : -1) * (halfD + radius - Math.abs(blz));
          const nbz = blz + pushZ;
          const ic = Math.cos(b.lrot), is = Math.sin(b.lrot);
          lx = b.lx + blx * ic + nbz * is;
          lz = b.lz - blx * is + nbz * ic;
          pushed = true;
        }
      }

      if (pushed) {
        const ic = Math.cos(c.rot), is = Math.sin(c.rot);
        outX = c.x + lx * ic + lz * is;
        outZ = c.z - lx * is + lz * ic;
      }
    }
    return { x: outX, z: outZ };
  }

  function getMainGate(castle) {
    if (!castle || !castle.buildings) return null;
    return castle.buildings.find((b) => b.type === 'gate') || null;
  }

  function isGateBreached(castle) {
    if (!castle) return false;
    if (castle.gateOpen) return true;
    const g = getMainGate(castle);
    return !g || !!g.destroyed;
  }

  function isPointInsideCastle(castle, x, z) {
    if (!castle) return false;
    const dx = x - castle.x, dz = z - castle.z;
    const cos = Math.cos(-castle.rot), sin = Math.sin(-castle.rot);
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    return Math.abs(lx) < 22 && lz > -20 && lz < 22;
  }

  function getGateWorldPos(castle) {
    const cos = Math.cos(castle.rot), sin = Math.sin(castle.rot);
    return {
      inX: castle.x + 14 * sin, inZ: castle.z + 14 * cos,
      gateX: castle.x + 24 * sin, gateZ: castle.z + 24 * cos,
      outX: castle.x + 33 * sin, outZ: castle.z + 33 * cos,
    };
  }

  function findNearestCastle(x, z) {
    let best = null, bd = Infinity;
    for (const c of castles) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < bd) { bd = d; best = c; }
    }
    return { castle: best, dist: bd };
  }

  function getOwnedCastles(factionId = 'player') {
    return castles.filter((c) => c.faction === factionId);
  }

  // Always returns a valid home base (owned castle, OR deployed military camp!)
  function getPlayerHomeOrCamp() {
    const owned = getOwnedCastles('player');
    if (owned.length > 0) return owned[0];
    const camp = camps.find((c) => c.faction === 'player');
    if (camp) return camp;
    return { x: 0, z: 68, isFallback: true };
  }

  function getPlayerCastle() {
    return getOwnedCastles('player')[0] || castles[0];
  }

  return {
    init, update, castles, camps,
    getPlayerCastle, getOwnedCastles, getPlayerHomeOrCamp,
    addBuildingToCastle, worldPosOfBuilding, getCaptureWorldPos, getCastleHealth,
    setCastleOwner, deployMilitaryCamp, toggleGate, damageBuilding, repairAll,
    findNearestCastle, getGateWorldPos, getMainGate, isGateBreached, isPointInsideCastle, resolveCollision, buildBuildingMesh,
  };
})();
