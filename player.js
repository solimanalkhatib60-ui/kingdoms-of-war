// ============================================================================
// KINGDOMS OF WAR — Articulated 3D Warrior, Full Legs & Gradual Swimming
// ============================================================================

KOW.Player = (function () {
  let root = null;
  let bodyGroup = null;
  let horseGroup = null;
  let parts = {};
  let camera = null;
  let state = {
    x: 0, y: 2.2, z: 208,
    vy: 0,
    yaw: Math.PI,
    camYaw: Math.PI,
    camPitch: 0.34,
    camDist: 10.5,
    grounded: true,
    climbing: false,
    swimming: false,
    swimBlend: 0, // 0 = walk, 0..1 = wading/transition, 1 = full swim
    splashTimer: 0,
    hp: 500, maxHp: 500,
    stamina: 100, maxStamina: 100,
    weapon: 'sword',
    mounted: false,
    blocking: false,
    attacking: false,
    attackTimer: 0,
    dodgeTimer: 0,
    sprinting: false,
    walkPhase: 0,
    xp: 0,
    level: 1,
    kills: 0,
  };

  function buildWarriorMesh(colorHex, isRemote = false) {
    const pRef = isRemote ? {} : parts;
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0xb0b8c1, metalness: 0.72, roughness: 0.28 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x454d55, metalness: 0.65, roughness: 0.38 });
    const cloth = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.75 });
    pRef.clothMat = cloth;
    const skin = new THREE.MeshStandardMaterial({ color: 0xe2bc9b, roughness: 0.75 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x4a311d, roughness: 0.88 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });

    // Torso / Breastplate
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.31, 0.88, 8), steel);
    torso.position.y = 1.42;
    torso.castShadow = true;
    g.add(torso);

    // Waist belt + shorter tabard so BOTH legs remain clearly visible!
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 8), leather);
    belt.position.y = 0.98;
    g.add(belt);
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.38), cloth);
    tabard.position.set(0, 0.92, 0.01);
    g.add(tabard);

    // Flowing Cape
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.0, 0.05), cloth);
    cape.position.set(0, 1.28, -0.34);
    cape.rotation.x = 0.14;
    g.add(cape);
    pRef.cape = cape;

    // Head + Plumed Knight Helmet
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
    head.position.y = 2.08;
    g.add(head);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.3, 10), steel);
    helm.position.y = 2.17;
    helm.castShadow = true;
    g.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.22), darkSteel);
    visor.position.set(0, 2.1, 0.18);
    g.add(visor);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), gold);
    plume.position.set(0, 2.46, -0.05);
    plume.rotation.x = -0.35;
    g.add(plume);

    // Pauldrons + Articulated Arms
    const armL = new THREE.Group();
    armL.position.set(-0.48, 1.7, 0);
    armL.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), steel));
    const uArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.68, 7), darkSteel);
    uArmL.position.y = -0.34;
    armL.add(uArmL);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.62), cloth);
    shield.position.set(-0.18, -0.46, 0.24);
    shield.rotation.y = Math.PI * 0.45;
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.2), gold);
    shieldRim.position.set(-0.2, -0.46, 0.24);
    shieldRim.rotation.y = Math.PI * 0.45;
    armL.add(shield);
    armL.add(shieldRim);
    pRef.shield = shield;
    pRef.armL = armL;
    g.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.48, 1.7, 0);
    armR.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), steel));
    const uArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.68, 7), darkSteel);
    uArmR.position.y = -0.34;
    armR.add(uArmR);

    // Sword
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0.05, -0.66, 0.16);
    swordGroup.rotation.x = Math.PI / 2 - 0.35;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.14), steel);
    blade.position.y = 0.7;
    blade.castShadow = true;
    swordGroup.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.14), gold);
    guard.position.y = 0.08;
    swordGroup.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), wood);
    grip.position.y = -0.08;
    swordGroup.add(grip);
    pRef.sword = swordGroup;
    armR.add(swordGroup);

    // Bow
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, -0.52, 0.36);
    bowGroup.rotation.y = Math.PI / 2;
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 16, Math.PI), wood);
    bowArc.rotation.z = -Math.PI / 2;
    bowGroup.add(bowArc);
    bowGroup.visible = false;
    pRef.bow = bowGroup;
    armR.add(bowGroup);

    // Spear
    const spearGroup = new THREE.Group();
    spearGroup.position.set(0.04, -0.5, 0.1);
    spearGroup.rotation.x = Math.PI / 2 - 0.25;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.55, 6), wood);
    shaft.position.y = 0.9;
    spearGroup.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 6), steel);
    tip.position.y = 2.3;
    spearGroup.add(tip);
    spearGroup.visible = false;
    pRef.spear = spearGroup;
    armR.add(spearGroup);

    // Woodcutter Axe
    const axeGroup = new THREE.Group();
    axeGroup.position.set(0.04, -0.45, 0.14);
    axeGroup.rotation.x = Math.PI / 2 - 0.15;
    const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.35, 6), wood);
    axeHandle.position.y = 0.48;
    axeGroup.add(axeHandle);
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.07), steel);
    axeHead.position.set(0.14, 1.02, 0);
    axeGroup.add(axeHead);
    axeGroup.visible = false;
    pRef.axe = axeGroup;
    armR.add(axeGroup);

    pRef.armR = armR;
    g.add(armR);

    // FULL ARTICULATED HUMAN LEGS (Thigh + Shin + Boot) — Clearly visible!
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.19, 0.94, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.115, 0.46, 8), cloth);
      thigh.position.y = -0.23;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.108, 7, 7), steel);
      knee.position.y = -0.46;
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.4, 8), darkSteel);
      shin.position.y = -0.66;
      shin.castShadow = true;
      hip.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.3), leather);
      boot.position.set(0, -0.88, 0.06);
      boot.castShadow = true;
      hip.add(boot);

      return hip;
    };

    const legL = buildLeg(-1);
    const legR = buildLeg(1);
    g.add(legL);
    g.add(legR);
    pRef.legL = legL;
    pRef.legR = legR;

    return g;
  }

  function buildHorseMesh(colorHex) {
    const g = new THREE.Group();
    const coat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.85 });
    const mane = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 2.05), coat);
    body.position.set(0, 1.32, 0);
    body.castShadow = true;
    g.add(body);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.25, 0.88), saddleMat);
    saddle.position.set(0, 1.72, -0.05);
    g.add(saddle);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.45), coat);
    neck.position.set(0, 1.92, 0.88);
    neck.rotation.x = 0.45;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.78), coat);
    head.position.set(0, 2.28, 1.25);
    head.rotation.x = 0.25;
    g.add(head);
    const hMane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.2), mane);
    hMane.position.set(0, 2.02, 0.66);
    hMane.rotation.x = 0.45;
    g.add(hMane);

    parts.horseLegs = [];
    [[-0.28, 0.76], [0.28, 0.76], [-0.28, -0.76], [0.28, -0.76]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 1.12, 6), coat);
      leg.position.set(lx, 0.56, lz);
      leg.castShadow = true;
      g.add(leg);
      parts.horseLegs.push(leg);
    });
    g.visible = false;
    return g;
  }

  function init(scene, cam) {
    camera = cam;
    root = new THREE.Group();
    bodyGroup = buildWarriorMesh(KOW.FACTIONS[0].color);
    horseGroup = buildHorseMesh(KOW.FACTIONS[0].color);
    root.add(bodyGroup);
    root.add(horseGroup);
    root.position.set(state.x, state.y, state.z);
    scene.add(root);
  }

  function setWeapon(w) {
    if (!['sword', 'bow', 'spear', 'axe'].includes(w)) return;
    state.weapon = w;
    if (parts.sword) parts.sword.visible = w === 'sword';
    if (parts.shield) parts.shield.visible = w === 'sword';
    if (parts.bow) parts.bow.visible = w === 'bow';
    if (parts.spear) parts.spear.visible = w === 'spear';
    if (parts.axe) parts.axe.visible = w === 'axe';
    if (KOW.Audio) KOW.Audio.uiClick();
  }

  function toggleMount() {
    state.mounted = !state.mounted;
    if (horseGroup) horseGroup.visible = state.mounted;
    if (bodyGroup) bodyGroup.position.y = state.mounted ? 1.15 : 0;
    if (KOW.Audio) KOW.Audio.hoof();
    return state.mounted;
  }

  function triggerAttack() {
    if (state.attackTimer > 0) return;
    state.attacking = true;
    state.attackTimer = state.weapon === 'bow' ? 0.58 : state.weapon === 'spear' ? 0.5 : 0.42;
    state.stamina = Math.max(0, state.stamina - 8);

    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);

    if (state.weapon === 'bow') {
      if (KOW.Audio) KOW.Audio.bowShoot();
      KOW.Combat && KOW.Combat.fireArrow(
        { x: state.x, y: state.y + (state.mounted ? 2.8 : 1.75), z: state.z },
        { x: state.x + fwdX * 32, y: state.y + 1.5, z: state.z + fwdZ * 32 },
        'player',
        28 + state.level * 3
      );
      if (KOW.Multiplayer) KOW.Multiplayer.sendAttack({ type: 'bow', x: state.x + fwdX * 14, z: state.z + fwdZ * 14, range: 6.5, dmg: 28 + state.level * 3, weapon: 'bow' });
    } else if (state.weapon === 'axe') {
      if (KOW.Audio) KOW.Audio.swordSwing();
      const tree = KOW.World && KOW.World.getNearestTree
        ? KOW.World.getNearestTree(state.x + fwdX * 1.6, state.z + fwdZ * 1.6, 5.4)
        : null;
      if (tree) {
        if (KOW.Economy) KOW.Economy.addResources({ wood: 8 });
        if (KOW.Combat) KOW.Combat.spawnDustBurst(tree.x, tree.y + 1.4, tree.z, 7, 0x8b5a2b);
        if (KOW.Audio) KOW.Audio.swordHit();
      } else {
        const ax = state.x + fwdX * 1.8;
        const az = state.z + fwdZ * 1.8;
        KOW.Combat && KOW.Combat.playerMeleeStrike(ax, state.y + 1.2, az, 2.2, 22 + state.level * 3);
        if (KOW.Multiplayer) {
          KOW.Multiplayer.sendAttack({ type: 'melee', x: ax, z: az, range: 4.6, dmg: 22 + state.level * 3, weapon: 'axe' });
          if (KOW.Multiplayer.hitPreview) KOW.Multiplayer.hitPreview(ax, az, 4.6);
        }
      }
    } else {
      const range = state.weapon === 'spear' ? 4.4 : 3.2;
      const dmg = (state.weapon === 'spear' ? 34 : 28) + state.level * 4 + (state.mounted ? 12 : 0);
      if (KOW.Audio) {
        state.weapon === 'spear' ? KOW.Audio.spearThrust() : KOW.Audio.swordSwing();
      }
      const hx = state.x + fwdX * (range * 0.55);
      const hz = state.z + fwdZ * (range * 0.55);
      KOW.Combat && KOW.Combat.playerMeleeStrike(hx, state.y + 1.2, hz, range * 0.72, dmg);
      if (KOW.Multiplayer) {
        KOW.Multiplayer.sendAttack({ type: 'melee', x: hx, z: hz, range: Math.max(4.6, range * 1.15), dmg, weapon: state.weapon });
        if (KOW.Multiplayer.hitPreview) KOW.Multiplayer.hitPreview(hx, hz, range * 1.25);
      }
    }
  }

  function triggerDodge() {
    if (state.dodgeTimer > 0 || state.stamina < 18) return;
    state.dodgeTimer = 0.36;
    state.stamina -= 18;
  }

  function respawnPlayer() {
    const owned = KOW.Castle ? KOW.Castle.getOwnedCastles('player') : [];
    const camp = KOW.Castle ? KOW.Castle.camps.find((c) => c.faction === 'player') : null;
    if (owned.length > 0) {
      state.x = owned[0].x;
      state.z = owned[0].z + 8;
    } else if (camp) {
      state.x = camp.x + 2;
      state.z = camp.z + 3;
    } else {
      state.x = -58;
      state.z = 72;
    }
    state.y = KOW.World.getHeight(state.x, state.z) + 0.2;
    state.vy = 0;
    state.hp = state.maxHp;
    state.stamina = state.maxStamina;
    state.swimming = false;
    state.swimBlend = 0;
    if (KOW.Combat) KOW.Combat.spawnSparks(state.x, state.y + 1.4, state.z, 0xf6e05e);
  }

  function damage(amount) {
    if (state.dodgeTimer > 0) return;
    const mult = state.blocking ? 0.25 : 1.0;
    const actual = Math.max(1, Math.round(amount * mult));
    if (state.blocking && KOW.Audio) KOW.Audio.shieldBlock();
    else if (KOW.Combat) KOW.Combat.spawnSparks(state.x, state.y + 1.3, state.z, 0xfbd38d);
    state.hp = Math.max(0, state.hp - actual);
    if (state.hp <= 0) respawnPlayer();
  }

  function update(dt, input) {
    if (input.lookDX || input.lookDY) {
      state.camYaw -= input.lookDX * 0.0045;
      state.camPitch = Math.max(0.12, Math.min(1.08, state.camPitch + input.lookDY * 0.004));
      input.lookDX = 0;
      input.lookDY = 0;
    }

    const baseSpeed = state.mounted ? 14.5 : 8.4;
    const sprintMult = input.sprint && state.stamina > 5 ? 1.52 : 1.0;
    state.sprinting = input.sprint && (Math.abs(input.moveX) > 0.1 || Math.abs(input.moveY) > 0.1);
    const waterSlow = 1 - state.swimBlend * 0.36;
    const speed = baseSpeed * sprintMult * waterSlow * (state.dodgeTimer > 0 ? 1.9 : 1.0);

    const forwardX = -Math.sin(state.camYaw);
    const forwardZ = -Math.cos(state.camYaw);
    const rightX = Math.cos(state.camYaw);
    const rightZ = -Math.sin(state.camYaw);

    let mx = forwardX * input.moveY + rightX * input.moveX;
    let mz = forwardZ * input.moveY + rightZ * input.moveX;
    const mlen = Math.hypot(mx, mz);
    if (mlen > 0.01) {
      mx /= mlen;
      mz /= mlen;
      state.x += mx * speed * dt;
      state.z += mz * speed * dt;
      const targetYaw = Math.atan2(mx, mz);
      let diff = targetYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, dt * 11);
      state.walkPhase += dt * (state.sprinting ? 14 : 9.5);
      if (state.sprinting) state.stamina = Math.max(0, state.stamina - 14 * dt);
    } else {
      state.stamina = Math.min(state.maxStamina, state.stamina + 20 * dt);
    }

    if (KOW.Castle && KOW.Castle.resolveCollision) {
      const col = KOW.Castle.resolveCollision(state.x, state.z, 1.15);
      state.x = col.x;
      state.z = col.z;
    }

    const limit = KOW.CONFIG.WORLD_HALF - 32;
    state.x = Math.max(-limit, Math.min(limit, state.x));
    state.z = Math.max(-limit, Math.min(limit, state.z));

    // ---- GRADUAL WATER ENTRY & SWIMMING PHYSICS ----
    const surfaceY = KOW.World.getHeight(state.x, state.z);
    const depth = KOW.World.getWaterDepth ? KOW.World.getWaterDepth(state.x, state.z) : (KOW.World.isWater(state.x, state.z) ? 1.5 : 0);
    const targetBlend = depth <= 0.15 ? 0 : Math.min(1, (depth - 0.15) / 0.85);
    state.swimBlend += (targetBlend - state.swimBlend) * Math.min(1, dt * 5.5);

    if (depth > 0.08) {
      state.splashTimer -= dt;
      if (state.splashTimer <= 0 && (mlen > 0.05 || depth > 0.2)) {
        state.splashTimer = mlen > 0.05 ? 0.28 : 0.72;
        if (KOW.World.addRipple) KOW.World.addRipple(state.x, state.z, mlen > 0.05 ? 1.0 : 0.45);
        if (mlen > 0.05 && KOW.Combat) {
          KOW.Combat.spawnDustBurst(state.x, KOW.CONFIG.WATER_LEVEL + 0.08, state.z, 2, 0xdff2ff);
        }
      }
    }

    if (state.swimBlend > 0.65) {
      // Full swimming: buoyant in water, gradually moving with waves
      state.swimming = true;
      state.grounded = false;
      const bob = Math.sin(performance.now() * 0.004) * 0.07;
      const swimY = KOW.CONFIG.WATER_LEVEL - 0.92 + bob;
      state.y += (swimY - state.y) * Math.min(1, dt * 6);
      state.vy = 0;
      if (input.jump) { state.vy = 6.2; input.jump = false; }
    } else {
      // Solid land or shallow wading (walks on ground, sinks naturally with depth!)
      state.swimming = false;
      if (input.jump && state.grounded) {
        state.vy = 11.2;
        state.grounded = false;
        input.jump = false;
      }
      state.vy -= KOW.CONFIG.GRAVITY * dt;
      state.y += state.vy * dt;
      if (state.y <= surfaceY) {
        state.y = surfaceY;
        state.vy = 0;
        state.grounded = true;
      }
    }

    state.blocking = !!input.block;
    if (state.attackTimer > 0) state.attackTimer = Math.max(0, state.attackTimer - dt);
    if (state.attackTimer <= 0) state.attacking = false;
    if (state.dodgeTimer > 0) state.dodgeTimer = Math.max(0, state.dodgeTimer - dt);

    const nearThreat = KOW.Army && KOW.Army.findNearestEnemy(state.x, state.z, 'player', 20);
    if (state.hp < state.maxHp && !nearThreat) state.hp = Math.min(state.maxHp, state.hp + 6 * dt);

    if (Math.hypot(state.x - KOW.World.ruinsPos.x, state.z - KOW.World.ruinsPos.z) < 9) {
      KOW.Economy && KOW.Economy.advanceMission('explore', 1);
    }

    // ---- NATURAL LIMB ANIMATIONS (Walk / Run / Wade / Swim) ----
    const moving = mlen > 0.05;
    const stride = state.sprinting ? 0.85 : 0.62;
    const swing = moving ? Math.sin(state.walkPhase) * stride : 0;
    const bobWalk = moving ? Math.abs(Math.sin(state.walkPhase)) * 0.06 : Math.sin(performance.now() * 0.0025) * 0.02;

    if (bodyGroup) {
      const baseH = state.mounted ? 1.15 : 0;
      bodyGroup.position.y = baseH + (state.swimming ? 0 : bobWalk);
      bodyGroup.rotation.x = state.swimBlend * (moving ? 0.85 : 0.25) + (moving && !state.swimming ? (state.sprinting ? 0.14 : 0.06) : 0);
    }

    if (state.swimBlend > 0.55 && !state.mounted) {
      const stroke = Math.sin(performance.now() * 0.0075);
      if (parts.legL && parts.legR) {
        parts.legL.rotation.x = stroke * 0.5;
        parts.legR.rotation.x = -stroke * 0.5;
      }
      if (parts.armL && parts.armR && !state.attacking) {
        parts.armL.rotation.x = -1.35 + stroke * 0.9;
        parts.armR.rotation.x = -1.35 - stroke * 0.9;
      }
    } else {
      if (parts.legL && parts.legR) {
        parts.legL.rotation.x = state.mounted ? -0.9 : swing;
        parts.legR.rotation.x = state.mounted ? -0.9 : -swing;
      }
      if (parts.armL) {
        parts.armL.rotation.x = state.blocking ? -1.15 : -swing * 0.55;
      }
      if (parts.armR) {
        if (state.attacking) {
          parts.armR.rotation.x = -1.65 + (0.42 - state.attackTimer) * 4.5;
        } else {
          parts.armR.rotation.x = state.weapon === 'bow' ? -1.05 : swing * 0.55;
        }
      }
    }

    if (parts.cape) {
      parts.cape.rotation.x = 0.14 + (moving ? 0.35 + Math.sin(state.walkPhase * 2) * 0.12 : 0.05);
    }
    if (state.mounted && parts.horseLegs) {
      parts.horseLegs.forEach((leg, i) => {
        leg.rotation.x = moving ? Math.sin(state.walkPhase + (i % 2 ? Math.PI : 0)) * 0.55 : 0;
      });
    }

    root.position.set(state.x, state.y, state.z);
    root.rotation.y = state.yaw;

    if (camera) {
      const targetX = state.x + Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
      const targetZ = state.z + Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
      const targetY = Math.max(
        KOW.World.getHeight(targetX, targetZ) + 1.5,
        state.y + 2.6 + Math.sin(state.camPitch) * state.camDist
      );
      camera.position.lerp(new THREE.Vector3(targetX, targetY, targetZ), Math.min(1, dt * 10));
      camera.lookAt(state.x, state.y + (state.mounted ? 2.8 : 1.9), state.z);
    }
  }

  return {
    init,
    update,
    state,
    setWeapon,
    toggleMount,
    triggerAttack,
    triggerDodge,
    damage,
    buildWarriorMesh,
    setLocalColor(hex) {
      if (hex !== undefined && parts.clothMat && parts.clothMat.color) {
        parts.clothMat.color.setHex(Number(hex));
      }
    },
    getPosition() { return { x: state.x, y: state.y, z: state.z }; },
  };
})();
