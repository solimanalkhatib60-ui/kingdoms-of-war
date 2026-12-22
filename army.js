// ============================================================================
// KINGDOMS OF WAR — Realistic Soldiers, Limping, Bandages, Healers & Recovery
// Strictly ZERO blood, ZERO gore, ZERO dismemberment.
// ============================================================================

KOW.Army = (function () {
  let scene = null;
  const soldiers = [];
  const siegeEngines = [];
  let currentCommand = 'follow';
  let commandTarget = { x: 0, z: -115 };
  let targetCastleId = null;
  let healedTotalCount = 0;

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // Shared cached materials (eliminates startup shader compile lag on mobile/Canvas!)
  const _matCache = { gold: null, steel: null, string: null, capes: {} };
  function getGoldMat() { if (!_matCache.gold) _matCache.gold = new THREE.MeshStandardMaterial({ color: 0xd4a93a, metalness: 0.85, roughness: 0.26 }); return _matCache.gold; }
  function getSteelMat() { if (!_matCache.steel) _matCache.steel = new THREE.MeshStandardMaterial({ color: 0xdce3ea, metalness: 0.88, roughness: 0.2 }); return _matCache.steel; }
  function getStringMat() { if (!_matCache.string) _matCache.string = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }); return _matCache.string; }
  function getCapeMat(col) { if (!_matCache.capes[col]) _matCache.capes[col] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, side: THREE.DoubleSide }); return _matCache.capes[col]; }

  function buildSoldierMesh(def, factionColor) {
    const g = new THREE.Group();
    const ap = KOW.APPEARANCE_POOL;
    const build = pick(ap.builds);
    const skinMat = new THREE.MeshStandardMaterial({ color: pick(ap.skinTones), roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: pick(ap.hairColors), roughness: 0.88 });
    const armorColor = def.isHealer ? 0xf2efe6 : def.id === 'elite_guard' ? 0xc9a227 : pick(ap.armorTints);
    const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, metalness: def.isHealer ? 0.1 : 0.62, roughness: def.isHealer ? 0.85 : 0.34 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3f464e, metalness: 0.58, roughness: 0.42 });
    const clothMat = new THREE.MeshStandardMaterial({ color: def.isHealer ? 0xeef5ef : factionColor, roughness: 0.76 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4f3622, roughness: 0.88 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.86 });

    const yOff = def.mount ? 0.56 : 0;

    if (def.mount) {
      const horseG = new THREE.Group();
      const coat = new THREE.MeshStandardMaterial({ color: pick([0x6e4726, 0x47301e, 0x8b6239, 0x2f2926]), roughness: 0.86 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 1.72), coat);
      body.position.set(0, 1.05, 0); body.castShadow = true; horseG.add(body);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.36, 0.92), clothMat);
      blanket.position.set(0, 1.24, -0.05); horseG.add(blanket);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.76, 0.36), coat);
      neck.position.set(0, 1.56, 0.72); neck.rotation.x = 0.46; horseG.add(neck);
      const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.62), coat);
      hHead.position.set(0, 1.88, 1.02); hHead.rotation.x = 0.25; horseG.add(hHead);
      const hLegs = [];
      [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.62], [0.24, -0.62]].forEach(([lx, lz]) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.96, 6), coat);
        l.position.set(lx, 0.48, lz); l.castShadow = true; horseG.add(l); hLegs.push(l);
      });
      g.userData.horseLegs = hLegs;
      g.add(horseG);
    }

    const human = new THREE.Group();
    human.scale.set(build, 0.96 + (build - 0.92) * 0.4, build);
    human.position.y = yOff;
    g.userData.human = human;

    const mkLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * (def.mount ? 0.43 : 0.14), 0.86, def.mount ? -0.04 : 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.44, 7), clothMat);
      thigh.position.y = -0.22; hip.add(thigh);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.38, 7), def.def >= 10 ? armorMat : leatherMat);
      shin.position.y = -0.58; hip.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.24), leatherMat);
      boot.position.set(0, -0.79, 0.05); hip.add(boot);
      return hip;
    };
    const legL = mkLeg(-1); const legR = mkLeg(1);
    if (def.mount) {
      legL.rotation.z = -0.16; legR.rotation.z = 0.16;
      legL.rotation.x = -0.26; legR.rotation.x = -0.26;
    }
    human.add(legL); human.add(legR);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 8), clothMat);
    pelvis.position.y = 0.88; human.add(pelvis);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.08, 8), leatherMat);
    belt.position.y = 1.02; human.add(belt);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.56, 8), def.id === 'archer' ? leatherMat : armorMat);
    chest.position.y = 1.32; chest.castShadow = true; human.add(chest);

    if (def.isHealer) {
      // Green cross sash identifying Field Healer
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x2e8540 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.35), crossMat);
      c1.position.set(0, 1.32, 0.02); human.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.35), crossMat);
      c2.position.set(0, 1.32, 0.02); human.add(c2);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 7), skinMat);
    neck.position.y = 1.65; human.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 9), skinMat);
    head.position.y = 1.84; head.castShadow = true; human.add(head);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.08), skinMat);
    nose.position.set(0, 1.83, 0.18); human.add(nose);
    [-0.065, 0.065].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 5), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
      eye.position.set(ex, 1.86, 0.165); human.add(eye);
    });
    if (Math.random() > 0.52) {
      const beard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.1), hairMat);
      beard.position.set(0, 1.72, 0.14); human.add(beard);
    }

    // Non-graphic white Medical Bandage Wrap (visible when injured/recovering!)
    const bandageMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.9 });
    const headBandage = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.09, 10), bandageMat);
    headBandage.position.y = 1.9; headBandage.visible = false; human.add(headBandage);
    g.userData.headBandage = headBandage;

    const helmStyle = def.isHealer ? 'hood' : def.id === 'archer' ? 'hood' : def.id === 'heavy_knight' ? 'greathelm' : pick(ap.helmetStyles);
    if (helmStyle === 'kettle') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), armorMat);
      dome.position.y = 1.88; human.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 10), darkMetal);
      brim.position.y = 1.9; human.add(brim);
    } else if (helmStyle === 'greathelm') {
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.34, 9), armorMat);
      bucket.position.y = 1.88; human.add(bucket);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.14), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      slit.position.set(0, 1.87, 0.15); human.add(slit);
      // Brass visor cross-trim & flowing knight plume crest
      const brassMat = getGoldMat();
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.03), brassMat);
      crossV.position.set(0, 1.88, 0.22); human.add(crossV);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), clothMat);
      plume.rotation.x = -0.65; plume.position.set(0, 2.12, -0.14); human.add(plume);
    } else if (helmStyle === 'hood') {
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.36, 7), clothMat);
      hood.position.set(0, 1.96, -0.03); human.add(hood);
    } else {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.26, 8), armorMat);
      cap.position.y = 2.02; human.add(cap);
    }

    const mkArm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.36, 1.54, 0);
      sh.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), armorMat));
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.34, 6), clothMat);
      upper.position.y = -0.17; sh.add(upper);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.3, 6), armorMat);
      fore.position.y = -0.45; sh.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 6, 6), skinMat);
      hand.position.y = -0.62; sh.add(hand);
      return sh;
    };
    const armL = mkArm(-1); const armR = mkArm(1);

    // Arm Bandage Wrap (visible when injured!)
    const armBandage = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.088, 0.2, 8), bandageMat);
    armBandage.position.y = -0.44; armBandage.visible = false; armL.add(armBandage);
    g.userData.armBandage = armBandage;

    const wPivot = new THREE.Group();
    wPivot.position.set(0, -0.62, 0.1);
    if (def.isHealer) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6), woodMat);
      staff.position.y = 0.6; wPivot.add(staff);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0x48bb78 }));
      orb.position.y = 1.6; wPivot.add(orb);
    } else if (def.weapon === 'bow') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 6, 14, Math.PI), woodMat);
      arc.rotation.y = Math.PI / 2; wPivot.add(arc);
      // Bowstring + nocked arrow
      const bStr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4), getStringMat());
      bStr.position.set(0, 0, -0.02); wPivot.add(bStr);
      const nock = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 4), woodMat);
      nock.rotation.x = Math.PI / 2; nock.position.set(0, 0, 0.24); wPivot.add(nock);
    } else if (def.weapon === 'spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.5, 6), woodMat);
      shaft.rotation.x = Math.PI / 2 - 0.3; shaft.position.z = 0.65; wPivot.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 5), armorMat);
      tip.rotation.x = Math.PI / 2 - 0.3; tip.position.set(0, 0.38, 1.82); wPivot.add(tip);
    } else if (def.weapon === 'hammer') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.45, 6), woodMat);
      handle.position.y = 0.4; wPivot.add(handle);
      const headM = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.52), darkMetal);
      headM.position.y = 1.05; wPivot.add(headM);
    } else {
      const bladeLen = def.weapon === 'greatsword' ? 1.36 : 1.02;
      const steelMat = getSteelMat();
      const goldMat = getGoldMat();
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.24, 6), woodMat);
      grip.position.set(0, 0.0, 0.06); grip.rotation.x = 0.38; wPivot.add(grip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.06), goldMat);
      guard.position.set(0, 0.12, 0.10); guard.rotation.x = 0.38; wPivot.add(guard);
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), goldMat);
      pommel.position.set(0, -0.12, 0.02); wPivot.add(pommel);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, bladeLen, 0.11), steelMat);
      blade.position.set(0, 0.14 + bladeLen * 0.48, 0.10 + bladeLen * 0.18); blade.rotation.x = 0.38; wPivot.add(blade);
    }
    armR.add(wPivot);

    if (def.shield) {
      const shShape = pick(ap.shieldShapes);
      const shMesh = shShape === 'round'
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 10), clothMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.08, shShape === 'kite' ? 0.84 : 0.66, 0.54), clothMat);
      shMesh.rotation.y = Math.PI / 2; if (shShape === 'round') shMesh.rotation.z = Math.PI / 2;
      shMesh.position.set(-0.08, -0.46, 0.22); armL.add(shMesh);
      // Metallic shield boss emblem
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), getGoldMat());
      boss.position.set(-0.12, -0.46, 0.26); armL.add(boss);
    }

    // Waist belt + brass buckle
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.06), getGoldMat());
    buckle.position.set(0, 1.02, 0.23); human.add(buckle);
    // Flowing animated kingdom cape (sways with speed & wind)
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 1.56, -0.19);
    const capeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.94, 0.03),
      getCapeMat(factionColor)
    );
    capeMesh.position.y = -0.47;
    capePivot.add(capeMesh);
    human.add(capePivot);
    g.userData.cape = capePivot;
    g.userData.human = human;
    human.add(armL); human.add(armR); g.add(human);

    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.12), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }));
    hpBg.position.set(0, 2.55 + yOff, 0);
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.08), new THREE.MeshBasicMaterial({ color: 0x48bb78, side: THREE.DoubleSide }));
    hpFill.position.set(0, 0, 0.01); hpBg.add(hpFill); hpBg.visible = false; g.add(hpBg);

    g.userData.legL = legL; g.userData.legR = legR;
    g.userData.armL = armL; g.userData.armR = armR;
    g.userData.hpBg = hpBg; g.userData.hpFill = hpFill;
    return g;
  }

  function spawnSoldier(typeId, factionId, x, z) {
    const def = KOW.SOLDIERS[typeId];
    let faction = KOW.FACTIONS.find((f) => f.id === factionId) || KOW.FACTIONS[0];
    if (factionId === 'player' && KOW.Multiplayer && KOW.Multiplayer.isConnected && KOW.Multiplayer.isConnected()) {
      const assigned = KOW.Multiplayer.getAssignedKingdom ? KOW.Multiplayer.getAssignedKingdom() : null;
      const af = assigned ? KOW.FACTIONS.find((f) => f.id === assigned) : null;
      if (af) faction = af;
    }
    if (!def || !scene) return null;
    const maxPlayerCap = KOW.CONFIG.MAX_PLAYER_SOLDIERS || 50;
    if (factionId === 'player') {
      // STRICT PLAYER CAP: Count ONLY active/alive player soldiers — never enemy/AI/dead soldiers!
      let playerAlive = 0;
      for (let i = 0; i < soldiers.length; i++) {
        const ps = soldiers[i];
        if (ps.faction === 'player' && ps.state !== 'defeated' && ps.active !== false) playerAlive++;
      }
      if (playerAlive >= maxPlayerCap) return null;
    } else {
      // AI/enemy armies respect global alive cap & local density limit
      const maxCap = KOW.GRAPHICS_PRESETS[KOW.Game ? KOW.Game.getGraphicsQuality() : 'medium'].maxSoldiers;
      let aliveTotal = 0, localCount = 0;
      for (let i = 0; i < soldiers.length; i++) {
        const o = soldiers[i];
        if (o.state === 'defeated' || o.active === false) continue;
        aliveTotal++;
        if (o.faction === factionId && Math.hypot(o.x - x, o.z - z) < 30) localCount++;
      }
      if (aliveTotal >= maxCap || localCount >= 28) return null;
    }

    const y = KOW.World.getHeight(x, z);
    const mesh = buildSoldierMesh(def, faction.color);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const s = {
      id: 'sol_' + Date.now() + '_' + Math.floor(Math.random() * 99999),
      type: typeId, name: def.name, faction: factionId,
      hp: def.hp, maxHp: def.hp, stamina: def.stamina,
      atk: def.atk, def: def.def, speed: def.speed, range: def.range,
      atkCooldown: def.atkCooldown, cdTimer: Math.random() * 0.5,
      staggerTimer: 0, weapon: def.weapon, isHealer: !!def.isHealer, mount: !!def.mount, swimming: false,
      state: 'active', // 'active' | 'injured_retreat' | 'recovering' | 'defeated'
      treatElapsed: 0,
      treatDuration: 0,
      healRatePerSec: 0,
      inSafeZone: false,
      x, y, z, yaw: 0, holdX: x, holdZ: z,
      phase: Math.random() * Math.PI * 2, active: true, mesh,
      squadRole: Math.random() < 0.62 ? 'breacher' : 'guard',
      stuckTimer: 0, prevX: x, prevZ: z, sideSign: Math.random() < 0.5 ? 1 : -1,
    };
    soldiers.push(s);
    return s;
  }

  function setBandages(s, visible) {
    if (s.mesh.userData.headBandage) s.mesh.userData.headBandage.visible = visible;
    if (s.mesh.userData.armBandage) s.mesh.userData.armBandage.visible = visible;
  }

  function beginSelfTreatment(s) {
    if (s.state === 'recovering') return;
    const missingHp = Math.max(0, s.maxHp - s.hp);
    if (missingHp <= 0.5) return;
    const missingRatio = missingHp / s.maxHp;
    // Basic injury: at least 5.0s. Serious injury: 8.0s - 11.5s!
    const duration = Math.max(5.0, 5.0 + missingRatio * 6.5);
    s.state = 'recovering';
    s.treatElapsed = 0;
    s.treatDuration = duration;
    s.healRatePerSec = missingHp / duration;
    setBandages(s, true);
  }

  function updateHpBar(s) {
    const hpBg = s.mesh.userData.hpBg;
    const hpFill = s.mesh.userData.hpFill;
    if (!hpBg || !hpFill) return;
    if (s.hp >= s.maxHp || s.state === 'defeated') { hpBg.visible = false; return; }
    hpBg.visible = true;
    const ratio = Math.max(0.01, s.hp / s.maxHp);
    hpFill.scale.x = ratio;
    hpFill.position.x = -(1 - ratio) * 0.45;
    hpFill.material.color.setHex(ratio > 0.5 ? 0x48bb78 : ratio > 0.3 ? 0xecc94b : 0xf6ad55);
  }

  function getNearestMedicalSite(s) {
    const owned = KOW.Castle.getOwnedCastles(s.faction);
    if (owned.length > 0) return { x: owned[0].x, z: owned[0].z + 8, label: owned[0].name + ' Hospital' };
    const camp = KOW.Castle.camps.find((c) => c.faction === s.faction);
    if (camp) return { x: camp.x, z: camp.z, label: 'Camp Medical Tent' };
    return { x: 0, z: 75, label: 'Safe Zone' };
  }

  function spawnSiegeEngines() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6c4828, roughness: 0.9 });
    const catGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 5.2), wood);
    frame.position.y = 0.9; catGroup.add(frame);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 5.0), wood);
    arm.position.set(0, 2.2, 0.3); arm.rotation.x = -0.35; catGroup.add(arm);
    [[-1.6, 1.8], [1.6, 1.8], [-1.6, -1.8], [1.6, -1.8]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.35, 10), wood);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.65, wz); catGroup.add(wheel);
    });
    catGroup.position.set(-10, KOW.World.getHeight(-14, 134), 58);
    scene.add(catGroup);
    siegeEngines.push({ type: 'catapult', x: -14, z: 134, mesh: catGroup, cooldown: 0 });

    const ramGroup = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.4, 4), wood);
    roof.position.y = 2.6; roof.rotation.y = Math.PI / 4; roof.scale.set(1.1, 1, 1.8); ramGroup.add(roof);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x4b331d }));
    log.rotation.x = Math.PI / 2; log.position.y = 1.25; ramGroup.add(log);
    ramGroup.position.set(10, KOW.World.getHeight(14, 134), 58);
    scene.add(ramGroup);
    siegeEngines.push({ type: 'ram', x: 14, z: 134, mesh: ramGroup, cooldown: 0 });
  }

  function init(threeScene) {
    scene = threeScene;
    soldiers.length = 0;
    siegeEngines.length = 0;

    // Starting Royal Valoria Army: EXACTLY 10 soldiers (max recruitable cap: 50)
    const startArmy = [
      'shield_warrior','shield_warrior',
      'swordsman','swordsman',
      'spearman','spearman',
      'archer','archer',
      'heavy_knight','cavalry',
    ];
    startArmy.forEach((t, i) => spawnSoldier(t, 'player', -8 + (i % 5) * 3.8, 146 - Math.floor(i / 5) * 4.2));

    // Castle Garrisons: EXACTLY 10 soldiers per castle
    const castleGarrison = [
      'shield_warrior','shield_warrior',
      'swordsman','swordsman','swordsman',
      'spearman','spearman',
      'archer','archer',
      'heavy_knight',
    ];
    KOW.KINGDOM_SITES.forEach((site) => {
      if (site.id === 'site_player') return;
      castleGarrison.forEach((t, i) => {
        spawnSoldier(t, site.faction, site.x - 8 + (i % 5) * 3.8, site.z + Math.floor(i / 5) * 3.8);
      });
    });
    spawnSiegeEngines();
  }

  function findEnemyCastleById(castleId) {
    if (!castleId || !KOW.Castle || !KOW.Castle.castles) return null;
    const c = KOW.Castle.castles.find((x) => x.id === castleId);
    return (c && c.faction !== 'player') ? c : null;
  }

  function findNearestEnemyCastle(x, z, myFaction, maxDist) {
    if (!KOW.Castle || !KOW.Castle.castles) return null;
    let best = null, bd = maxDist || Infinity;
    for (const c of KOW.Castle.castles) {
      if (c.faction === myFaction) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function issueCommand(cmdId, targetPos, castleId) {
    currentCommand = cmdId;
    if (targetPos) commandTarget = targetPos;
    const p = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 72 };
    if (castleId) {
      targetCastleId = castleId;
    } else if (cmdId === 'attack' || cmdId === 'charge') {
      const ec = findNearestEnemyCastle(p.x, p.z, 'player', 260);
      if (ec) { targetCastleId = ec.id; commandTarget = { x: ec.x, z: ec.z }; }
    } else if (cmdId === 'follow' || cmdId === 'hold' || cmdId === 'defend' || cmdId === 'retreat' || cmdId === 'protect' || cmdId === 'line') {
      targetCastleId = null;
    }
    let idx = 0;
    for (const s of soldiers) {
      if (s.faction !== 'player' || s.state !== 'active') continue;
      s.squadRole = (idx % 5 < 3) ? 'breacher' : 'guard';
      if (cmdId === 'hold') { s.holdX = s.x; s.holdZ = s.z; }
      else if (cmdId === 'line') { s.holdX = p.x + ((idx % 8) - 3.5) * 2.4; s.holdZ = p.z - 5 - Math.floor(idx / 8) * 2.4; }
      idx++;
    }
    if (KOW.Audio && KOW.Audio.orderShout) KOW.Audio.orderShout(cmdId);
    else if (KOW.Audio) KOW.Audio.horn();
    if (KOW.UI) {
      const c = KOW.ARMY_COMMANDS.find((a) => a.id === cmdId);
      const tc = findEnemyCastleById(targetCastleId);
      KOW.UI.toast(tc && (cmdId === 'target' || cmdId === 'attack' || cmdId === 'charge')
        ? `⚔️ Siege Order: Attacking ${tc.name}! Breachers targeting main gate.`
        : `Army Order: ${c ? c.label : cmdId}`);
    }
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) KOW.Multiplayer.sendArmyCommand(cmdId, commandTarget);
  }

  function sendWoundedToHospital() {
    let count = 0;
    for (const s of soldiers) {
      if (s.faction === 'player' && s.state !== 'defeated' && s.hp < s.maxHp) {
        s.state = 'injured_retreat';
        setBandages(s, true);
        count++;
      }
    }
    if (KOW.UI) KOW.UI.toast(count > 0 ? `Ordered ${count} injured soldier(s) to retreat for medical care.` : 'All soldiers are at full health!', count > 0 ? 'good' : 'info');
  }

  function findNearestEnemy(x, z, myFaction, maxRange) {
    let best = null, bd = maxRange || Infinity;
    for (const s of soldiers) {
      if (s.state === 'defeated' || s.state === 'recovering' || s.faction === myFaction) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    if (myFaction === 'player' && KOW.Multiplayer && KOW.Multiplayer.isConnected && KOW.Multiplayer.isConnected() && KOW.Multiplayer.getRemotePlayers) {
      const myK = KOW.Multiplayer.getAssignedKingdom ? KOW.Multiplayer.getAssignedKingdom() : null;
      const dip = (KOW.Economy && KOW.Economy.diplomacy) ? KOW.Economy.diplomacy : {};
      for (const rp of KOW.Multiplayer.getRemotePlayers()) {
        if (myK && rp.kingdomId === myK) continue;
        if (rp.kingdomId && (dip[rp.kingdomId] === 'ally' || dip[rp.kingdomId] === 'peace')) continue;
        const d = Math.hypot(rp.x - x, rp.z - z);
        if (d < bd) { bd = d; best = rp; }
      }
    }
    return best;
  }

  function findNearestWoundedAlly(x, z, myFaction, maxRange) {
    let best = null, bd = maxRange || 34;
    for (const s of soldiers) {
      if (s.faction !== myFaction || s.state === 'defeated' || s.hp >= s.maxHp) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function damageSoldier(s, dmg, attackerFaction) {
    if (!s || s.state === 'defeated') return;
    if (s.isRemotePlayer) {
      if (KOW.Multiplayer && KOW.Multiplayer.sendAttack) {
        KOW.Multiplayer.sendAttack({ type: 'melee', x: s.x, z: s.z, range: 4.5, dmg: Math.round(dmg), weapon: 'soldier' });
      }
      if (KOW.Combat) KOW.Combat.spawnDustBurst(s.x, (s.y || 2) + 1.2, s.z, 4, 0xfbbf24);
      return;
    }
    const reduced = Math.max(2, dmg - Math.round(s.def * 0.45));
    s.hp = Math.max(0, s.hp - reduced);
    s.staggerTimer = 0.24;
    updateHpBar(s);

    // Below 35% HP -> visible non-graphic injury, white bandage wrap, limping & retreat to hospital!
    if (s.hp > 0 && s.hp <= s.maxHp * 0.35 && s.state === 'active' && !s.isHealer) {
      s.state = 'injured_retreat';
      setBandages(s, true);
      if (s.faction === 'player' && KOW.UI) KOW.UI.toast(`${s.name} is seriously injured — retreating to self-heal.`);
    }

    if (s.hp <= 0 && s.state !== 'defeated') {
      // Strictly non-graphic defeat: kneel/surrender/fall, then move to recovering pool!
      s.state = 'defeated';
      s.active = false;
      if (s.faction === 'player' && KOW.UI && KOW.UI.updateHUD) KOW.UI.updateHUD();
      s.mesh.rotation.x = -Math.PI * 0.42;
      if (KOW.Combat) KOW.Combat.spawnDustBurst(s.x, s.y + 0.8, s.z, 7, 0xd8cdb8);
      if (attackerFaction === 'player' && !s.rewarded && KOW.Economy) {
        s.rewarded = true;
        const rewardGold = 20; // Exact flat 20 coins per confirmed kill
        const paid = KOW.Economy.claimRewardOnce(`kill:${s.uid || s.id || (s.name + '_' + Math.round(s.x) + '_' + Math.round(s.z))}`, { gold: rewardGold }, 'kill');
        if (paid) {
          KOW.Economy.advanceMission('kill', 1);
          KOW.Economy.advanceMission('defend', 1);
          KOW.Economy.advanceMission('daily', 1);
          if (KOW.Player) KOW.Player.state.kills++;
          if (KOW.UI) KOW.UI.toast(`+${rewardGold} Gold for defeating ${s.name}!`, 'good');
          if (KOW.Game && KOW.Game.saveLocal) KOW.Game.saveLocal();
        }
      }
    }
  }

  function fireNearestSiege(px, pz) {
    for (const se of siegeEngines) {
      if (Math.hypot(se.x - px, se.z - pz) < 9) {
        if (se.cooldown > 0) return 'Reloading...';
        se.cooldown = 4.2;
        const enemyCastle = KOW.Castle.castles.find((c) => c.faction !== 'player');
        if (enemyCastle && KOW.Combat) {
          KOW.Combat.fireBoulder({ x: se.x, y: KOW.World.getHeight(se.x, se.z) + 3.2, z: se.z }, { x: enemyCastle.x, y: enemyCastle.y + 4, z: enemyCastle.z + 20 }, 'player', 140);
          return se.type === 'catapult' ? `Catapult fired at ${enemyCastle.name}!` : `Battering ram struck ${enemyCastle.name}!`;
        }
      }
    }
    return null;
  }

  let lodFrame = 0;
  function update(dt) {
    lodFrame++;
    const gq = (KOW.Game && KOW.Game.getGraphicsQuality) ? KOW.Game.getGraphicsQuality() : 'medium';
    const animDist = gq === 'low' ? 55 : gq === 'high' ? 100 : gq === 'ultra' ? 130 : 75;
    const cullDist = gq === 'low' ? 170 : gq === 'high' ? 310 : gq === 'ultra' ? 400 : 230;
    // Periodic memory cleanup: prune defeated soldier records detached from scene
    if ((lodFrame % 120) === 0 && soldiers.length > 0) {
      for (let i = soldiers.length - 1; i >= 0; i--) {
        const ds = soldiers[i];
        if (ds.state === 'defeated' && ds.active === false && (!ds.mesh || !ds.mesh.parent)) {
          soldiers.splice(i, 1);
        }
      }
    }
    const pp = KOW.Player ? KOW.Player.getPosition() : { x: 0, z: 72 };
    const home = KOW.Castle ? KOW.Castle.getPlayerHomeOrCamp() : { x: 0, z: 95 };
    for (const se of siegeEngines) if (se.cooldown > 0) se.cooldown = Math.max(0, se.cooldown - dt);

    let pIdx = 0;
    for (const s of soldiers) {
      if (s.state === 'defeated') continue;
      if (s.cdTimer > 0) s.cdTimer -= dt;
      s.treatedByHealer = false;

      if (s.staggerTimer > 0) {
        s.staggerTimer -= dt;
        s.mesh.rotation.z = Math.sin(s.staggerTimer * 40) * 0.14;
        continue;
      }

      const ud = s.mesh.userData;

      // ---- SELF-RECOVERING STATE (timed >= 5.0s, gradual real HP gain, 4-phase animation!) ----
      if (s.state === 'recovering') {
        // Only abort if an enemy walks right on top of the resting soldier (< 9m)
        const closeThreat = findNearestEnemy(s.x, s.z, s.faction, 9);
        if (closeThreat && s.hp < s.maxHp * 0.65) {
          s.state = 'injured_retreat';
          if (ud.human) ud.human.position.y = s.mount ? 0.56 : 0;
          if (ud.armL) ud.armL.rotation.z = 0;
          if (ud.armR) ud.armR.rotation.z = 0;
          continue;
        }

        s.treatElapsed += dt;
        const pct = Math.min(1, s.treatElapsed / Math.max(5.0, s.treatDuration));
        // Real gradual HP recovery tied directly to treatment timer
        s.hp = Math.min(s.maxHp, s.hp + s.healRatePerSec * dt);
        s.phase += dt * 4.2;
        updateHpBar(s);
        setBandages(s, true);

        // 4-phase realistic self-treatment animation
        const baseY = s.mount ? 0.56 : 0;
        if (pct < 0.15) {
          // Phase 1: Sit / kneel down smoothly
          const k = pct / 0.15;
          if (ud.human) ud.human.position.y = baseY - 0.38 * k;
          if (ud.legL && ud.legR) { ud.legL.rotation.x = -1.2 * k; ud.legR.rotation.x = -1.2 * k; }
        } else if (pct < 0.72) {
          // Phase 2: Actively wrap bandage with hands
          if (ud.human) ud.human.position.y = baseY - 0.38;
          if (ud.legL && ud.legR) { ud.legL.rotation.x = -1.22; ud.legR.rotation.x = -1.22; }
          if (ud.armL) { ud.armL.rotation.x = -0.68; ud.armL.rotation.z = -0.26; }
          if (ud.armR) { ud.armR.rotation.x = -0.78 + Math.sin(s.phase) * 0.28; ud.armR.rotation.z = 0.44; }
          if (s.cdTimer <= 0) {
            s.cdTimer = 1.4;
            if (KOW.Combat) KOW.Combat.spawnSparks(s.x, s.y + 1.1, s.z, 0x68d391);
          }
        } else if (pct < 0.90) {
          // Phase 3: Rest steadily & catch breath while final HP recovers
          if (ud.human) ud.human.position.y = baseY - 0.36 + Math.sin(s.phase * 0.8) * 0.02;
          if (ud.armL) { ud.armL.rotation.x = -0.45; ud.armL.rotation.z = -0.08; }
          if (ud.armR) { ud.armR.rotation.x = -0.45; ud.armR.rotation.z = 0.08; }
        } else {
          // Phase 4: Stand back up naturally
          const u = (pct - 0.90) / 0.10;
          if (ud.human) ud.human.position.y = baseY - 0.36 * (1 - u);
          if (ud.legL && ud.legR) { ud.legL.rotation.x = -1.2 * (1 - u); ud.legR.rotation.x = -1.2 * (1 - u); }
          if (ud.armL) { ud.armL.rotation.x = -0.45 * (1 - u); ud.armL.rotation.z = 0; }
          if (ud.armR) { ud.armR.rotation.x = -0.45 * (1 - u); ud.armR.rotation.z = 0; }
        }

        if (s.treatElapsed >= Math.max(5.0, s.treatDuration)) {
          s.hp = s.maxHp;
          s.state = 'active';
          s.treatElapsed = 0;
          s.treatDuration = 0;
          setBandages(s, false);
          updateHpBar(s);
          if (ud.human) ud.human.position.y = baseY;
          if (ud.legL && ud.legR) { ud.legL.rotation.x = 0; ud.legR.rotation.x = 0; }
          if (ud.armL) { ud.armL.rotation.x = 0; ud.armL.rotation.z = 0; }
          if (ud.armR) { ud.armR.rotation.x = 0; ud.armR.rotation.z = 0; }
          healedTotalCount++;
          if (s.faction === 'player') {
            KOW.Economy && KOW.Economy.advanceMission('heal', 1);
            if (KOW.UI) KOW.UI.toast(`✅ ${s.name} finished self-treatment and returned to formation!`, 'good');
          }
        }
        continue;
      }

      // ---- INDEPENDENT INJURED RETREAT (escapes danger BEFORE treating!) ----
      if (s.state === 'injured_retreat') {
        const med = getNearestMedicalSite(s);
        const threat = findNearestEnemy(s.x, s.z, s.faction, 22);
        let goalX = med.x, goalZ = med.z;
        if (threat) {
          goalX = s.x + (s.x - threat.x) * 1.5;
          goalZ = s.z + (s.z - threat.z) * 1.5;
        }
        const dx = goalX - s.x, dz = goalZ - s.z;
        const d = Math.hypot(dx, dz) || 1;
        const distShelter = Math.hypot(med.x - s.x, med.z - s.z);
        // Only start >= 5s self-treatment once SAFE (no threat within 22m!)
        if (!threat && distShelter < 16) {
          beginSelfTreatment(s);
          continue;
        }
        const limpSpd = s.speed * 0.48;
        s.x += (dx / d) * limpSpd * dt;
        s.z += (dz / d) * limpSpd * dt;
        s.yaw = Math.atan2(dx, dz);
        s.phase += dt * 5.2;
        s.y = KOW.World.getHeight(s.x, s.z);
        s.mesh.position.set(s.x, s.y, s.z);
        s.mesh.rotation.y = s.yaw;
        s.mesh.rotation.z = Math.sin(s.phase) * 0.16;
        if (ud.legL && ud.legR) { ud.legL.rotation.x = Math.sin(s.phase) * 0.35; ud.legR.rotation.x = -Math.sin(s.phase) * 0.18; }
        continue;
      }

      s.mesh.rotation.z = 0;

      // ---- POST-BATTLE INDEPENDENT SELF-HEALING (ONLY when no enemies within 38m!) ----
      if (s.hp < s.maxHp * 0.90 && !findNearestEnemy(s.x, s.z, s.faction, 38)) {
        beginSelfTreatment(s);
        continue;
      }

      // ---- ACTIVE COMBAT / COORDINATED CASTLE SIEGE AI / PATHFINDING ----
      let goalX = s.x, goalZ = s.z;
      const aiOrder = s.faction !== 'player' && KOW.AIKingdoms ? KOW.AIKingdoms.getOrdersFor(s.faction) : null;
      const enemy = findNearestEnemy(s.x, s.z, s.faction, s.faction === 'player' ? (currentCommand === 'attack' || currentCommand === 'charge' || currentCommand === 'target' ? 65 : 30) : 34);
      let siegeGateTarget = null;
      let siegeCastle = null;

      if (s.faction === 'player' && (currentCommand === 'target' || currentCommand === 'attack' || currentCommand === 'charge')) {
        siegeCastle = findEnemyCastleById(targetCastleId);
        if (targetCastleId && !siegeCastle) targetCastleId = null;
      } else if (aiOrder && aiOrder.strategy !== 'retreat' && KOW.Castle) {
        const nearEC = findNearestEnemyCastle(aiOrder.targetPos.x, aiOrder.targetPos.z, s.faction, 55);
        if (nearEC) siegeCastle = nearEC;
      }

      if (s.faction === 'player') {
        if (currentCommand === 'follow') {
          const distKingNow = Math.hypot(pp.x - s.x, pp.z - s.z);
          const threatToKing = findNearestEnemy(pp.x, pp.z, 'player', 24);
          const threatToSol = distKingNow < 28 ? findNearestEnemy(s.x, s.z, 'player', 16) : null;
          if (distKingNow > 32) {
            // King moved far away — sprint straight back to rejoin formation
            goalX = pp.x + Math.cos(pIdx * 1.0) * 4.5;
            goalZ = pp.z + Math.sin(pIdx * 1.0) * 4.5;
          } else if (threatToKing) {
            // Enemy came close to the King — immediately intercept & attack!
            goalX = threatToKing.x;
            goalZ = threatToKing.z;
          } else if (threatToSol) {
            // Defend nearby squadmates while staying close to the King
            goalX = threatToSol.x;
            goalZ = threatToSol.z;
          } else {
            // Calm escort formation neatly behind & around the King
            goalX = pp.x + Math.cos(pIdx * 1.05) * (4.6 + (pIdx % 3) * 2.2);
            goalZ = pp.z + Math.sin(pIdx * 1.05) * (4.6 + (pIdx % 3) * 2.2);
          }
        }
        else if (currentCommand === 'retreat' || currentCommand === 'protect') { goalX = home.x + ((pIdx % 6) - 2.5) * 3; goalZ = home.z + 16 + Math.floor(pIdx / 6) * 3; }
        else if (currentCommand === 'hold' || currentCommand === 'line') { goalX = s.holdX; goalZ = s.holdZ; }
        else if (currentCommand === 'defend') { goalX = pp.x + Math.cos(pIdx * 0.85) * 7.5; goalZ = pp.z + Math.sin(pIdx * 0.85) * 7.5; }
        else if (siegeCastle && KOW.Castle && KOW.Castle.getGateWorldPos) {
          const gi = KOW.Castle.getGateWorldPos(siegeCastle);
          const gate = KOW.Castle.getMainGate ? KOW.Castle.getMainGate(siegeCastle) : null;
          const breached = KOW.Castle.isGateBreached ? KOW.Castle.isGateBreached(siegeCastle) : (!gate || gate.destroyed);
          const inside = KOW.Castle.isPointInsideCastle ? KOW.Castle.isPointInsideCastle(siegeCastle, s.x, s.z) : false;
          const flag = KOW.Castle.getCaptureWorldPos(siegeCastle);
          const dGate = Math.hypot(gi.gateX - s.x, gi.gateZ - s.z);
          const dOut = Math.hypot(gi.outX - s.x, gi.outZ - s.z);
          const spread = ((pIdx % 5) - 2) * 1.9;
          const perpX = Math.cos(siegeCastle.rot), perpZ = -Math.sin(siegeCastle.rot);

          if (!breached && gate && !gate.destroyed) {
            if (s.squadRole === 'breacher' || !enemy) {
              if (dOut > 12 && dGate > 12) {
                goalX = gi.outX + perpX * spread;
                goalZ = gi.outZ + perpZ * spread;
              } else {
                goalX = gi.gateX + perpX * (spread * 0.65);
                goalZ = gi.gateZ + perpZ * (spread * 0.65);
                siegeGateTarget = { castle: siegeCastle, gate, x: gi.gateX, z: gi.gateZ };
              }
            } else if (enemy) {
              goalX = enemy.x; goalZ = enemy.z;
            }
          } else {
            if (!inside) {
              if (dOut > 11 && dGate > 11) {
                goalX = gi.outX + perpX * (spread * 0.4);
                goalZ = gi.outZ + perpZ * (spread * 0.4);
              } else if (dGate > 5.0) {
                goalX = gi.gateX;
                goalZ = gi.gateZ;
              } else {
                goalX = gi.inX;
                goalZ = gi.inZ;
              }
            } else {
              const insideEnemy = enemy && KOW.Castle.isPointInsideCastle && KOW.Castle.isPointInsideCastle(siegeCastle, enemy.x, enemy.z);
              if (insideEnemy) { goalX = enemy.x; goalZ = enemy.z; }
              else { goalX = flag.x + Math.cos(pIdx * 1.2) * 4.5; goalZ = flag.z + Math.sin(pIdx * 1.2) * 4.5; }
            }
          }
        } else if (currentCommand === 'target') {
          goalX = commandTarget.x + ((pIdx % 5) - 2) * 2.5;
          goalZ = commandTarget.z + Math.floor(pIdx / 5) * 2.5;
        } else if ((currentCommand === 'attack' || currentCommand === 'charge') && enemy) {
          goalX = enemy.x; goalZ = enemy.z;
        } else if (currentCommand === 'attack' || currentCommand === 'charge') {
          goalX = pp.x + Math.cos(pIdx * 0.9) * 6.0;
          goalZ = pp.z + Math.sin(pIdx * 0.9) * 6.0;
        }
        pIdx++;
      } else if (aiOrder) {
        if (siegeCastle && KOW.Castle && KOW.Castle.getGateWorldPos) {
          const gi = KOW.Castle.getGateWorldPos(siegeCastle);
          const gate = KOW.Castle.getMainGate ? KOW.Castle.getMainGate(siegeCastle) : null;
          const breached = KOW.Castle.isGateBreached ? KOW.Castle.isGateBreached(siegeCastle) : (!gate || gate.destroyed);
          const inside = KOW.Castle.isPointInsideCastle ? KOW.Castle.isPointInsideCastle(siegeCastle, s.x, s.z) : false;
          const flag = KOW.Castle.getCaptureWorldPos(siegeCastle);
          if (!breached && gate && !gate.destroyed) {
            goalX = gi.gateX; goalZ = gi.gateZ;
            if (Math.hypot(gi.gateX - s.x, gi.gateZ - s.z) < 6.5) {
              siegeGateTarget = { castle: siegeCastle, gate, x: gi.gateX, z: gi.gateZ };
            }
          } else if (!inside) {
            goalX = Math.hypot(gi.gateX - s.x, gi.gateZ - s.z) > 6 ? gi.gateX : gi.inX;
            goalZ = Math.hypot(gi.gateX - s.x, gi.gateZ - s.z) > 6 ? gi.gateZ : gi.inZ;
          } else {
            goalX = flag.x; goalZ = flag.z;
          }
        } else {
          goalX = aiOrder.targetPos.x + (Math.sin(pIdx * 1.7 + s.x * 0.01) * 6);
          goalZ = aiOrder.targetPos.z + (Math.cos(pIdx * 1.7 + s.z * 0.01) * 6);
        }
        if (enemy && aiOrder.strategy !== 'retreat' && (!siegeGateTarget || Math.hypot(enemy.x - s.x, enemy.z - s.z) < 12)) {
          goalX = enemy.x; goalZ = enemy.z;
          siegeGateTarget = null;
        }
      }

      const dPlayer = Math.hypot(pp.x - s.x, pp.z - s.z);
      const isHostileToPlayer = s.faction !== 'player' && (!KOW.Economy || KOW.Economy.diplomacy[s.faction] !== 'Allied');
      const dEnemy = enemy ? Math.hypot(enemy.x - s.x, enemy.z - s.z) : Infinity;
      const targetPlayer = isHostileToPlayer && dPlayer < 38 && (!enemy || dPlayer <= dEnemy * 1.15);

      const activeTarget = targetPlayer ? { x: pp.x, y: pp.y, z: pp.z, isPlayer: true } : enemy;
      const dTarget = activeTarget ? Math.hypot(activeTarget.x - s.x, activeTarget.z - s.z) : Infinity;
      if (targetPlayer && (!aiOrder || aiOrder.strategy !== 'retreat')) {
        const ang = (parseInt(s.id.slice(-3), 10) % 6) * (Math.PI / 3);
        goalX = pp.x + Math.cos(ang) * 1.6;
        goalZ = pp.z + Math.sin(ang) * 1.6;
      }

      const shouldFight = activeTarget && (s.faction !== 'player' || currentCommand !== 'retreat') && (!aiOrder || aiOrder.strategy !== 'retreat');
      let moving = false;

      if (shouldFight && dTarget <= s.range) {
        s.yaw = Math.atan2(activeTarget.x - s.x, activeTarget.z - s.z);
        if (s.cdTimer <= 0) {
          s.cdTimer = s.atkCooldown;
          s.swingTimer = 0.36;
          if (s.weapon === 'bow' && KOW.Combat) {
            KOW.Combat.fireArrow({ x: s.x, y: s.y + 1.5, z: s.z }, { x: activeTarget.x, y: activeTarget.y + 1.3, z: activeTarget.z }, s.faction, s.atk);
          } else if (activeTarget.isPlayer && KOW.Player) {
            KOW.Player.damage(s.atk);
          } else {
            damageSoldier(activeTarget, s.atk, s.faction);
            if (KOW.Combat) KOW.Combat.spawnSparks(activeTarget.x, activeTarget.y + 1.2, activeTarget.z, 0xffe066);
            if (dPlayer < 45 && KOW.Audio && KOW.Audio.clash) KOW.Audio.clash();
          }
        }
      } else if (siegeGateTarget && Math.hypot(siegeGateTarget.x - s.x, siegeGateTarget.z - s.z) <= Math.max(s.range + 2.8, 5.2)) {
        s.yaw = Math.atan2(siegeGateTarget.x - s.x, siegeGateTarget.z - s.z);
        if (s.cdTimer <= 0) {
          s.cdTimer = s.atkCooldown;
          s.swingTimer = 0.36;
          if (KOW.Castle && KOW.Castle.damageBuilding) {
            KOW.Castle.damageBuilding(siegeGateTarget.castle, siegeGateTarget.gate, Math.max(6, Math.round(s.atk * 0.9)));
          }
          if (KOW.Combat) KOW.Combat.spawnDustBurst(siegeGateTarget.x, s.y + 1.5, siegeGateTarget.z, 4, 0xc2b6a1);
          if (dPlayer < 48 && KOW.Audio && KOW.Audio.clash) KOW.Audio.clash();
        }
      } else {
        let dx = goalX - s.x, dz = goalZ - s.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.4) {
          const moved = Math.hypot(s.x - (s.prevX || s.x), s.z - (s.prevZ || s.z));
          if (moved < 0.08 * dt * 60 * 0.25) s.stuckTimer = (s.stuckTimer || 0) + dt;
          else s.stuckTimer = Math.max(0, (s.stuckTimer || 0) - dt * 2);
          let dirX = dx / d, dirZ = dz / d;
          if (s.stuckTimer > 0.35) {
            const perpX = -dirZ * s.sideSign;
            const perpZ = dirX * s.sideSign;
            dirX = perpX * 0.85 + dirX * 0.15;
            dirZ = perpZ * 0.85 + dirZ * 0.15;
            const dl = Math.hypot(dirX, dirZ) || 1;
            dirX /= dl; dirZ /= dl;
            if (s.stuckTimer > 1.6) { s.sideSign *= -1; s.stuckTimer = 0.4; }
          }
          s.prevX = s.x; s.prevZ = s.z;
          const inWaterS = KOW.World.isWater && KOW.World.isWater(s.x, s.z);
          const waterMult = inWaterS ? 0.52 : 1.0;
          const speedMult = (s.faction === 'player' && (currentCommand === 'charge' || (currentCommand === 'follow' && dPlayer > 20))) ? 1.28 : 1.0;
          s.x += dirX * s.speed * speedMult * waterMult * dt;
          s.z += dirZ * s.speed * speedMult * waterMult * dt;
          s.yaw = Math.atan2(dirX, dirZ);
          s.phase += dt * 10;
          moving = true;
        }
      }

      // Soft soldier-to-soldier separation so armies spread naturally
      for (let j = 0; j < soldiers.length; j += 2) {
        const o = soldiers[j];
        if (o === s || o.state === 'defeated') continue;
        const sx = s.x - o.x, sz = s.z - o.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.01 && sd < 1.15) {
          const push = (1.15 - sd) * 0.35;
          s.x += (sx / sd) * push;
          s.z += (sz / sd) * push;
        }
      }
      if (KOW.Castle && KOW.Castle.resolveCollision) {
        const sc = KOW.Castle.resolveCollision(s.x, s.z, 0.7);
        s.x = sc.x; s.z = sc.z;
      }
      const solInWater = KOW.World.isWater && KOW.World.isWater(s.x, s.z);
      s.swimming = !!solInWater;
      if (solInWater) {
        const bob = Math.sin((moving ? s.phase : performance.now() * 0.003) * 0.9) * 0.08;
        s.y = KOW.CONFIG.WATER_LEVEL - (s.mount ? 0.44 : 0.62) + bob;
        if (moving && dPlayer < 60 && KOW.Combat && Math.random() < dt * 2.2) {
          KOW.Combat.spawnDustBurst(s.x, KOW.CONFIG.WATER_LEVEL + 0.06, s.z, 2, 0x93c5fd);
        }
      } else {
        s.y = KOW.World.getHeight(s.x, s.z);
      }
      const isVisible = dPlayer <= cullDist;
      if (s.mesh.visible !== isVisible) s.mesh.visible = isVisible;
      if (isVisible) {
        s.mesh.position.set(s.x, s.y, s.z);
        s.mesh.rotation.y = s.yaw;
      }
      const nearCam = dPlayer < animDist;
      if (s.swingTimer > 0) s.swingTimer = Math.max(0, s.swingTimer - dt);
      if (nearCam) {
        const sw = moving ? Math.sin(s.phase) * 0.62 : 0;
        const idleBreath = Math.sin(performance.now() * 0.0028 + (s.x || 0)) * 0.03;
        if (solInWater && !s.mount) {
          // Real swimming posture: torso leans forward, arms stroke, legs flutter kick
          const stroke = Math.sin(s.phase * 1.15);
          if (ud.human) {
            ud.human.position.y = idleBreath + 0.04;
            ud.human.rotation.x = moving ? 0.58 : 0.25;
          }
          if (ud.legL && ud.legR) {
            ud.legL.rotation.x = moving ? stroke * 0.48 : Math.sin(performance.now() * 0.004) * 0.22;
            ud.legR.rotation.x = moving ? -stroke * 0.48 : -Math.sin(performance.now() * 0.004) * 0.22;
            ud.legL.rotation.z = 0; ud.legR.rotation.z = 0;
          }
          if (ud.armL && ud.armR && s.swingTimer <= 0) {
            ud.armL.rotation.x = moving ? -1.45 + stroke * 0.95 : -0.75 + idleBreath * 4;
            ud.armR.rotation.x = moving ? -1.45 - stroke * 0.95 : -0.75 - idleBreath * 4;
          }
          if (ud.cape) ud.cape.rotation.x = 0.72 + Math.sin(s.phase) * 0.14;
        } else {
          if (s.mount) {
            // Rider sits cleanly ON TOP of the saddle with legs straddling OUTSIDE the horse body
            if (ud.legL && ud.legR) {
              ud.legL.rotation.x = -0.26; ud.legR.rotation.x = -0.26;
              ud.legL.rotation.z = -0.16; ud.legR.rotation.z = 0.16;
            }
            if (ud.human) {
              ud.human.position.y = 0.56 + (moving ? Math.abs(Math.sin(s.phase)) * 0.06 : idleBreath * 0.6);
              ud.human.rotation.x = moving ? 0.08 : 0;
            }
          } else {
            if (ud.legL && ud.legR) {
              ud.legL.rotation.x = sw; ud.legR.rotation.x = -sw;
              ud.legL.rotation.z = 0; ud.legR.rotation.z = 0;
            }
            if (ud.human) {
              ud.human.position.y = (moving ? Math.abs(Math.sin(s.phase)) * 0.07 : idleBreath);
              ud.human.rotation.x = moving ? 0.09 : 0;
            }
          }
          if (ud.cape) {
            ud.cape.rotation.x = (moving ? 0.42 : 0.1) + Math.sin(s.phase * 1.15 + (s.z || 0)) * (moving ? 0.18 : 0.05);
          }
          if (s.swingTimer > 0 && ud.armR) {
            const p = 1 - s.swingTimer / 0.36;
            if (s.weapon === 'bow') {
              ud.armR.rotation.x = -1.1;
              if (ud.armL) ud.armL.rotation.x = -1.05 - Math.sin(p * Math.PI) * 0.35;
            } else {
              ud.armR.rotation.x = -1.9 + Math.sin(p * Math.PI) * 2.5;
              if (ud.armL) ud.armL.rotation.x = -0.55;
            }
          } else {
            if (ud.armL) ud.armL.rotation.x = s.mount ? -0.42 : -sw * 0.48;
            if (ud.armR) ud.armR.rotation.x = s.mount ? -0.25 : sw * 0.42;
          }
        }
        if (ud.horseLegs) {
          const paddle = solInWater ? Math.sin(s.phase * 1.4) : null;
          ud.horseLegs.forEach((l, i) => {
            l.rotation.x = solInWater
              ? (moving ? Math.sin(s.phase * 1.4 + (i % 2 ? Math.PI : 0)) * 0.55 : Math.sin(performance.now() * 0.005 + i) * 0.32)
              : (moving ? Math.sin(s.phase + (i % 2 ? Math.PI : 0)) * 0.5 : 0);
          });
        }
      }
    }
  }

  function teleportPlayerSoldiers(tx, tz) {
    let idx = 0;
    for (let i = 0; i < soldiers.length; i++) {
      const s = soldiers[i];
      if (s.faction !== 'player' || s.state === 'defeated' || s.active === false) continue;
      const ang = (idx / Math.max(1, 10)) * Math.PI * 2;
      const rad = 4.2 + (idx % 3) * 1.6;
      s.x = tx + Math.cos(ang) * rad;
      s.z = tz + Math.sin(ang) * rad;
      s.y = KOW.World ? KOW.World.getHeight(s.x, s.z) : 2;
      if (s.mesh) {
        s.mesh.position.set(s.x, s.y, s.z);
        s.mesh.visible = true;
      }
      idx++;
    }
    currentCommand = 'follow';
  }

  function recolorPlayerSoldiers(colorHex) {
    const col = Number(colorHex);
    if (!Number.isFinite(col)) return;
    for (let i = 0; i < soldiers.length; i++) {
      const s = soldiers[i];
      if (s.faction !== 'player' || !s.mesh) continue;
      const oldCol = s.color;
      s.color = col;
      s.mesh.traverse((node) => {
        if (node.isMesh && node.material && node.material.color) {
          const hex = node.material.color.getHex ? node.material.color.getHex() : null;
          if (hex === 0x1d4ed8 || (oldCol && hex === oldCol)) {
            node.material = node.material.clone();
            node.material.color.setHex(col);
          }
        }
      });
    }
  }

  return {
    init, update, spawnSoldier, issueCommand, teleportPlayerSoldiers, recolorPlayerSoldiers, sendWoundedToHospital, beginSelfTreatment,
    findNearestEnemy, damageSoldier, fireNearestSiege,
    getSoldiers() { return soldiers; },
    getPlayerSoldierCount() { return soldiers.filter((s) => s.faction === 'player' && s.state !== 'defeated' && s.active !== false).length; },
    getInjuredCount() { return soldiers.filter((s) => s.faction === 'player' && (s.state === 'injured_retreat' || s.state === 'recovering' || (s.state !== 'defeated' && s.hp < s.maxHp))).length; },
    getWoundedList() {
      return soldiers
        .filter((s) => s.faction === 'player' && s.state !== 'defeated' && s.hp < s.maxHp)
        .map((s) => ({
          name: s.name,
          hp: Math.round(s.hp),
          maxHp: s.maxHp,
          status: s.state === 'recovering' ? `Self-Treatment (${Math.min(100, Math.round((s.treatElapsed / Math.max(5, s.treatDuration)) * 100))}% • ${Math.max(0, s.treatDuration - s.treatElapsed).toFixed(1)}s left)` : s.state === 'injured_retreat' ? 'Escaping Danger to Rest' : 'Minor Injury (Fighting Normally)',
        }));
    },
    getHealedTotal() { return healedTotalCount; },
    healInjured(n) {
      let count = 0;
      for (const s of soldiers) {
        if (count >= n) break;
        if (s.faction === 'player' && (s.state === 'injured_retreat' || s.state === 'recovering')) {
          s.hp = s.maxHp; s.state = 'active'; setBandages(s, false);
          if (s.mesh.userData.human) s.mesh.userData.human.position.y = s.mount ? 0.56 : 0;
          count++;
        }
      }
      return count;
    },
    getCommand() { return currentCommand; },
    getTargetCastleId() { return targetCastleId; },
    getSiegeEngines() { return siegeEngines; },
  };
})();
