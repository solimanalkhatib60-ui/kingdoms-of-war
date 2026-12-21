// ============================================================================
// KINGDOMS OF WAR — Non-Graphic Combat System (Sparks, Dust, Arrows, Boulders)
// STRICTLY NO BLOOD, NO GORE, NO DISMEMBERMENT.
// ============================================================================

KOW.Combat = (function () {
  let scene = null;
  const projectiles = [];
  const particles = [];

  function init(threeScene) {
    scene = threeScene;
  }

  function spawnDustBurst(x, y, z, count = 10, colorHex = 0xe8d9b5) {
    if (!scene) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.22, 0), mat.clone());
      m.position.set(x, y, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 8,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 8,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function spawnSparks(x, y, z, colorHex = 0xffdd66) {
    spawnDustBurst(x, y, z, 8, colorHex);
  }

  function fireArrow(from, to, faction, dmg) {
    if (!scene) return;
    const dir = new THREE.Vector3(to.x - from.x, to.y - from.y + 1.8, to.z - from.z);
    const len = dir.length() || 1;
    dir.normalize();
    const speed = 38;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.15, 5),
      new THREE.MeshBasicMaterial({ color: 0xf4e4bc })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(from.x, from.y, from.z);
    mesh.lookAt(to.x, to.y, to.z);
    scene.add(mesh);

    projectiles.push({
      kind: 'arrow',
      mesh,
      x: from.x, y: from.y, z: from.z,
      vx: dir.x * speed,
      vy: dir.y * speed + 2.8,
      vz: dir.z * speed,
      faction,
      dmg,
      life: 2.6,
    });
  }

  function fireBoulder(from, to, faction, dmg) {
    if (!scene) return;
    if (KOW.Audio) KOW.Audio.catapultFire();
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const flight = 1.65;
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({ color: 0x5f5b55, roughness: 0.92 })
    );
    mesh.position.set(from.x, from.y, from.z);
    mesh.castShadow = true;
    scene.add(mesh);

    projectiles.push({
      kind: 'boulder',
      mesh,
      x: from.x, y: from.y, z: from.z,
      vx: dx / flight,
      vy: (to.y - from.y + 0.5 * KOW.CONFIG.GRAVITY * flight * flight) / flight,
      vz: dz / flight,
      faction,
      dmg,
      life: 3.5,
    });
  }

  function playerMeleeStrike(cx, cy, cz, radius, dmg) {
    let hitAny = false;
    // Hit enemy soldiers
    if (KOW.Army) {
      const soldiers = KOW.Army.getSoldiers();
      for (const s of soldiers) {
        if (s.faction === 'player' || !s.active) continue;
        if (Math.hypot(s.x - cx, s.z - cz) <= radius + 0.9) {
          KOW.Army.damageSoldier(s, dmg, 'player');
          spawnSparks(s.x, s.y + 1.3, s.z, 0xffe066);
          hitAny = true;
        }
      }
    }
    // Hit enemy castle buildings (gates/walls/towers)
    if (KOW.Castle) {
      for (const c of KOW.Castle.castles) {
        if (c.faction === 'player') continue;
        for (const b of c.buildings) {
          if (b.destroyed) continue;
          const wp = KOW.Castle.worldPosOfBuilding(c, b);
          if (Math.hypot(wp.x - cx, wp.z - cz) <= radius + 4.5) {
            KOW.Castle.damageBuilding(c, b, Math.round(dmg * 1.1));
            spawnDustBurst(wp.x, wp.y + 1.2, wp.z, 8, 0xc2b6a1);
            hitAny = true;
            break;
          }
        }
      }
    }
    // Real multiplayer PvP hit event
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) {
      KOW.Multiplayer.sendAttack({ x: cx, y: cy, z: cz, radius, dmg });
    }
    if (hitAny && KOW.Audio) KOW.Audio.swordHit();
    return hitAny;
  }

  function update(dt) {
    // Update projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.vy -= (p.kind === 'boulder' ? KOW.CONFIG.GRAVITY : 8.5) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let hit = false;
      const gy = KOW.World.getHeight(p.x, p.z);
      if (p.y <= gy) hit = true;

      // Check soldier collision
      if (!hit && KOW.Army) {
        const hitR = p.kind === 'boulder' ? 4.8 : 1.15;
        for (const s of KOW.Army.getSoldiers()) {
          if (!s.active || s.faction === p.faction) continue;
          if (Math.hypot(s.x - p.x, s.z - p.z) < hitR && Math.abs(s.y + 1.1 - p.y) < 2.2) {
            KOW.Army.damageSoldier(s, p.dmg, p.faction);
            if (p.kind !== 'boulder') { hit = true; break; }
          }
        }
      }

      // Check enemy castle building collision for boulders
      if (p.kind === 'boulder' && hit && KOW.Castle) {
        for (const c of KOW.Castle.castles) {
          if (c.faction === p.faction) continue;
          for (const b of c.buildings) {
            if (b.destroyed) continue;
            const wp = KOW.Castle.worldPosOfBuilding(c, b);
            if (Math.hypot(wp.x - p.x, wp.z - p.z) < 9) {
              KOW.Castle.damageBuilding(c, b, p.dmg);
            }
          }
        }
        spawnDustBurst(p.x, p.y + 1.0, p.z, 18, 0xb8ad98);
      }

      // Check hit against player
      if (!hit && p.faction !== 'player' && KOW.Player) {
        const pp = KOW.Player.getPosition();
        if (Math.hypot(pp.x - p.x, pp.z - p.z) < 1.0 && Math.abs(pp.y + 1.2 - p.y) < 1.6) {
          KOW.Player.damage(p.dmg);
          spawnSparks(pp.x, pp.y + 1.4, pp.z, 0xffe066);
          hit = true;
        }
      }

      if (hit || p.life <= 0) {
        if (hit && p.kind === 'arrow') {
          if (KOW.Audio) KOW.Audio.arrowHit();
          spawnSparks(p.x, p.y, p.z, 0xf7e7b4);
        }
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Update dust/spark particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(1 + (1 - pt.life / pt.maxLife) * 1.1);
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        pt.mesh.geometry.dispose();
        pt.mesh.material.dispose();
        particles.splice(i, 1);
      }
    }
  }

  return {
    init,
    update,
    fireArrow,
    fireBoulder,
    playerMeleeStrike,
    spawnDustBurst,
    spawnSparks,
  };
})();
