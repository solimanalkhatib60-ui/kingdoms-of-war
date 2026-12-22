// ============================================================================
// KINGDOMS OF WAR — 3D Open World (Realistic Waves, Ripples & Depth)
// ============================================================================

KOW.World = (function () {
  let scene = null;
  let sunLight = null;
  let moonLight = null;
  let hemiLight = null;
  let rainPoints = null;
  let waterMesh = null;
  let waterBasePos = null;
  let treesGroup = null;
  let weatherMode = 'clear';
  let timeOfDay = 0.28;
  let baseFogDensity = 0.002;
  let waveTimer = 0;
  const ripples = []; // Interactive ripple rings around player/soldiers
  const ruinsPos = { x: -72, z: 32 };
  const villagePos = { x: 64, z: 48 };
  const bridgePositions = [{ x: 0, z: 0 }];

  function getTerrainOnlyHeight(x, z) {
    for (const s of KOW.KINGDOM_SITES) {
      const dx = x - s.x;
      const dz = z - s.z;
      const d = Math.hypot(dx, dz);
      if (d < 34) return 2.2;
      if (d < 50) {
        const t = (d - 34) / 16;
        const smooth = t * t * (3 - 2 * t);
        return 2.2 * (1 - smooth) + rawTerrainHeight(x, z) * smooth;
      }
    }
    return rawTerrainHeight(x, z);
  }

  function isOnBridge(x, z) {
    for (const b of bridgePositions) {
      if (Math.abs(x - b.x) <= 5.4 && Math.abs(z - b.z) <= 14.2) return true;
    }
    return false;
  }

  function getHeight(x, z) {
    const terrainH = getTerrainOnlyHeight(x, z);
    for (const b of bridgePositions) {
      const dx = Math.abs(x - b.x);
      const dz = Math.abs(z - b.z);
      if (dx <= 5.4) {
        if (dz <= 14.0) return Math.max(terrainH, 2.6);
        if (dz <= 18.0) {
          const t = 1 - (dz - 14.0) / 4.0;
          const ramp = t * t * (3 - 2 * t);
          return Math.max(terrainH, terrainH * (1 - ramp) + 2.6 * ramp);
        }
      }
    }
    return terrainH;
  }

  function getWaterDepth(x, z) {
    if (isOnBridge(x, z)) return 0;
    const h = getTerrainOnlyHeight(x, z);
    return Math.max(0, KOW.CONFIG.WATER_LEVEL - h);
  }

  function isWater(x, z) {
    return getWaterDepth(x, z) > 0.15;
  }

  function rawTerrainHeight(x, z) {
    const r = Math.hypot(x, z);
    let h =
      Math.sin(x * 0.018) * Math.cos(z * 0.018) * 3.8 +
      Math.sin(x * 0.045 + 1.2) * Math.sin(z * 0.041) * 1.4 +
      Math.cos((x + z) * 0.012) * 2.1 +
      1.8;

    const riverZ = Math.sin(x * 0.014) * 22;
    const distRiver = Math.abs(z - riverZ);
    if (distRiver < 17) {
      const t = distRiver / 17;
      const carve = Math.cos(t * Math.PI * 0.5);
      h -= carve * 4.4;
    }

    const dLake = Math.hypot(x + 76, z - 56);
    if (dLake < 28) {
      const t = 1 - dLake / 28;
      h -= t * t * 5.2;
    }

    if (r > 740) {
      const m = Math.min(1, (r - 740) / 140);
      const peak =
        Math.abs(Math.sin(x * 0.032)) * 22 +
        Math.abs(Math.cos(z * 0.029)) * 18 +
        14;
      h += m * m * peak;
    }
    return h;
  }

  function buildTerrain(preset) {
    const size = KOW.CONFIG.WORLD_SIZE;
    const segs = (preset && preset.terrainSegs) ? preset.terrainSegs : 100;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getHeight(x, z);
      pos.setY(i, y);

      const onNSRoad = Math.abs(x) < 4.8 && z > -560 && z < 620;
      const onEWRoad = Math.abs(z + 15) < 4.8 && x > -640 && x < 640;

      if (y < KOW.CONFIG.WATER_LEVEL + 0.12) {
        c.setHex(0xa89262);
      } else if (onNSRoad || onEWRoad) {
        c.setHex(0xbda785);
      } else if (y > 17) {
        c.setHex(0xf1f5f9);
      } else if (y > 9.5) {
        c.setHex(0x7c858e);
      } else if (y < KOW.CONFIG.WATER_LEVEL + 0.95) {
        c.setHex(0xd8c48c);
      } else {
        const shade = (Math.sin(x * 0.065) + Math.cos(z * 0.065)) * 0.045;
        const micro = Math.sin(x * 0.19 + z * 0.14) * 0.022;
        c.setRGB(0.27 + shade + micro, 0.54 + shade * 1.2 + micro, 0.22 + shade * 0.55);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: false,
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = true;
    scene.add(terrain);
  }

  function buildWater() {
    const size = KOW.CONFIG.WORLD_SIZE * 1.15;
    const gq = (KOW.Game && KOW.Game.getGraphicsQuality) ? KOW.Game.getGraphicsQuality() : 'medium';
    const segs = gq === 'low' ? 28 : gq === 'ultra' ? 48 : 36;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    waterBasePos = new Float32Array(geo.attributes.position.array.length);
    waterBasePos.set(geo.attributes.position.array);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x168aad,
      emissive: 0x052c3d,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.38,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    waterMesh = new THREE.Mesh(geo, mat);
    waterMesh.position.y = KOW.CONFIG.WATER_LEVEL;
    waterMesh.frustumCulled = false;
    waterMesh.renderOrder = 2;
    waterMesh.receiveShadow = !!(sunLight && sunLight.castShadow);
    scene.add(waterMesh);
  }

  // Shared ripple ring geometry to keep zero GC stutter
  let _rippleGeo = null;
  function addRipple(x, z, strength = 1.0) {
    if (!scene || ripples.length > 24) return;
    if (!_rippleGeo) {
      _rippleGeo = new THREE.RingGeometry(0.32, 0.48, 20);
      _rippleGeo.rotateX(-Math.PI / 2);
    }
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.58 * Math.min(1, strength),
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(_rippleGeo, mat);
    mesh.position.set(x, KOW.CONFIG.WATER_LEVEL + 0.08, z);
    mesh.renderOrder = 3;
    scene.add(mesh);
    ripples.push({ mesh, age: 0, maxAge: 1.05, speed: 1.8 + strength * 1.1 });
  }

  function addBridge(x, z, rotY) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x7e7a72, roughness: 0.88 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 1.0, 28), stone);
    deck.position.y = 2.1;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    [-4.9, 4.9].forEach((px) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 28), stone);
      rail.position.set(px, 3.2, 0);
      rail.castShadow = true;
      g.add(rail);
    });
    [-9, 0, 9].forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 4.5, 8), stone);
      pier.position.set(0, 0.0, pz);
      g.add(pier);
    });

    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    scene.add(g);
    if (!bridgePositions.some((b) => Math.hypot(b.x - x, b.z - z) < 1)) bridgePositions.push({ x, z });
  }

  function buildTrees(count) {
    if (treesGroup) scene.remove(treesGroup);
    treesGroup = new THREE.Group();

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.95 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x224f2c, roughness: 0.88 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.85 });

    let placed = 0;
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    while (placed < count) {
      const x = (rand() - 0.5) * 1450;
      const z = (rand() - 0.5) * 1450;
      const y = getHeight(x, z);
      if (y < KOW.CONFIG.WATER_LEVEL + 0.9 || y > 13.5) continue;
      if (Math.abs(x) < 10 || Math.abs(z + 15) < 10) continue;
      let nearCastle = false;
      for (const s of KOW.KINGDOM_SITES) {
        if (Math.hypot(x - s.x, z - s.z) < 42) { nearCastle = true; break; }
      }
      if (nearCastle) continue;

      const t = new THREE.Group();
      const sc = 0.8 + rand() * 0.75;
      const isPine = rand() > 0.42;

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.42 * sc, 3.6 * sc, 6), trunkMat);
      trunk.position.y = 1.8 * sc;
      trunk.castShadow = !!(sunLight && sunLight.castShadow);
      t.add(trunk);

      if (isPine) {
        for (let tier = 0; tier < 3; tier++) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry((2.3 - tier * 0.55) * sc, 3.0 * sc, 7),
            pineMat
          );
          cone.position.y = (3.4 + tier * 1.8) * sc;
          cone.castShadow = !!(sunLight && sunLight.castShadow);
          t.add(cone);
        }
      } else {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * sc, 0), oakMat);
        crown.position.y = 4.5 * sc;
        crown.castShadow = !!(sunLight && sunLight.castShadow);
        t.add(crown);
      }
      t.position.set(x, y, z);
      treesGroup.add(t);
      placed++;
    }
    scene.add(treesGroup);
  }

  function buildVillageAndRuins() {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x807c75, roughness: 0.9 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7b3e2e, roughness: 0.82 });

    const offsets = [[-8, -5, 0.2], [8, -6, -0.4], [-6, 8, 1.4], [10, 7, 2.2]];
    offsets.forEach(([ox, oz, ry]) => {
      const hx = villagePos.x + ox;
      const hz = villagePos.z + oz;
      const hy = getHeight(hx, hz);
      const house = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 4.4), plasterMat);
      base.position.y = 1.6;
      base.castShadow = true;
      base.receiveShadow = true;
      house.add(base);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.6, 4), roofMat);
      roof.position.y = 4.5;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      house.add(roof);
      house.position.set(hx, hy, hz);
      house.rotation.y = ry;
      scene.add(house);
    });

    const ry = getHeight(ruinsPos.x, ruinsPos.z);
    const ruin = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 9.5, 8, 1, false, 0, Math.PI * 1.45), stoneMat);
    tower.position.y = 4.75;
    tower.castShadow = true;
    ruin.add(tower);
    for (let i = 0; i < 4; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + i * 0.15, 0), stoneMat);
      rock.position.set(Math.cos(i * 1.6) * 4.2, 0.6, Math.sin(i * 1.6) * 4.2);
      ruin.add(rock);
    }
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9, 0),
      new THREE.MeshBasicMaterial({ color: 0xf2c94c })
    );
    beacon.position.y = 2.6;
    beacon.name = 'ruins_beacon';
    ruin.add(beacon);
    ruin.position.set(ruinsPos.x, ry, ruinsPos.z);
    scene.add(ruin);
  }

  function buildRain(count) {
    if (rainPoints) scene.remove(rainPoints);
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      verts[i * 3] = (Math.random() - 0.5) * 160;
      verts[i * 3 + 1] = Math.random() * 55;
      verts[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    const mat = new THREE.PointsMaterial({ color: 0xaad4ff, size: 0.28, transparent: true, opacity: 0.72 });
    rainPoints = new THREE.Points(geo, mat);
    rainPoints.visible = weatherMode === 'rain';
    scene.add(rainPoints);
  }

  function init(threeScene, preset) {
    scene = threeScene;
    baseFogDensity = preset.fogDensity;
    scene.fog = new THREE.FogExp2(0xbae6fd, baseFogDensity);

    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x557c3e, 0.92);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff7e2, 1.62);
    sunLight.position.set(80, 120, 60);
    sunLight.castShadow = preset.shadows;
    sunLight.shadow.mapSize.width = preset.shadowMapSize;
    sunLight.shadow.mapSize.height = preset.shadowMapSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 380;
    const d = 140;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);

    moonLight = new THREE.DirectionalLight(0x6d8ec7, 0.28);
    moonLight.position.set(-70, 90, -50);
    scene.add(moonLight);

    buildTerrain(preset);
    buildWater();
    addBridge(0, 0, 0);
    buildTrees(preset.treeCount);
    buildVillageAndRuins();
    buildRain(preset.rainCount);
  }

  function update(dt, playerPos) {
    timeOfDay = (timeOfDay + dt / KOW.CONFIG.DAY_LENGTH_SEC) % 1;
    const angle = timeOfDay * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sunX = Math.cos(angle) * 140;
    const sunY = Math.max(-40, sunElev * 135);
    sunLight.position.set(sunX, sunY, 55);
    sunLight.intensity = Math.max(0.08, sunElev * 1.45);
    moonLight.intensity = sunElev < 0.05 ? 0.42 : 0.08;
    hemiLight.intensity = 0.28 + Math.max(0, sunElev) * 0.55;

    const sky = new THREE.Color();
    if (sunElev > 0.25) sky.setHex(weatherMode === 'rain' ? 0x5f6e7c : 0x87b4d9);
    else if (sunElev > -0.05) sky.setHex(0xd48b5c);
    else sky.setHex(0x131d2e);
    scene.background = sky;
    if (scene.fog) {
      scene.fog.color.copy(sky);
      scene.fog.density =
        weatherMode === 'fog' ? baseFogDensity * 2.8 :
        weatherMode === 'rain' ? baseFogDensity * 1.65 : baseFogDensity;
    }

    // Realistic gentle 3D wave animation (throttled lightly for smooth FPS)
    if (waterMesh && waterBasePos) {
      waveTimer += dt;
      const t = performance.now() * 0.0018;
      const posAttr = waterMesh.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < posAttr.count; i++) {
        const idx = i * 3;
        const bx = waterBasePos[idx];
        const bz = waterBasePos[idx + 2];
        const wave =
          Math.sin(bx * 0.055 + t * 1.4) * 0.11 +
          Math.cos(bz * 0.048 + t * 1.1) * 0.09 +
          Math.sin((bx + bz) * 0.09 - t * 1.8) * 0.04;
        arr[idx + 1] = wave;
      }
      posAttr.needsUpdate = true;
      waterMesh.position.y = KOW.CONFIG.WATER_LEVEL;
    }

    // Update interactive water ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.age += dt;
      const k = rp.age / rp.maxAge;
      if (k >= 1) {
        scene.remove(rp.mesh);
        rp.mesh.material.dispose();
        ripples.splice(i, 1);
      } else {
        const sc = 1 + rp.age * rp.speed;
        rp.mesh.scale.set(sc, sc, sc);
        rp.mesh.material.opacity = (1 - k) * 0.56;
      }
    }

    if (rainPoints && weatherMode === 'rain') {
      rainPoints.visible = true;
      rainPoints.position.set(playerPos.x, 0, playerPos.z);
      const arr = rainPoints.geometry.attributes.position.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 42;
        if (arr[i] < 0) arr[i] = 52;
      }
      rainPoints.geometry.attributes.position.needsUpdate = true;
    } else if (rainPoints) {
      rainPoints.visible = false;
    }

    const beacon = scene.getObjectByName('ruins_beacon');
    if (beacon) {
      beacon.rotation.y += dt * 1.6;
      beacon.position.y = 2.6 + Math.sin(performance.now() * 0.003) * 0.35;
    }
  }

  return {
    init,
    update,
    getHeight,
    getWaterDepth,
    isWater,
    isOnBridge,
    addRipple,
    setWeather(mode) { weatherMode = mode; },
    getWeather() { return weatherMode; },
    getTimeOfDay() { return timeOfDay; },
    setTimeOfDay(t) { timeOfDay = t % 1; },
    applyPreset(preset) {
      baseFogDensity = preset.fogDensity;
      if (sunLight) {
        sunLight.castShadow = preset.shadows;
        sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      }
      if (scene) {
        buildTrees(preset.treeCount);
        buildRain(preset.rainCount);
      }
    },
    getNearestTree(x, z, maxDist = 5.2) {
      if (!treesGroup || !treesGroup.children) return null;
      let best = null, bd = maxDist;
      for (let i = 0; i < treesGroup.children.length; i++) {
        const t = treesGroup.children[i];
        if (!t || !t.position) continue;
        const d = Math.hypot(t.position.x - x, t.position.z - z);
        if (d < bd) { bd = d; best = t; }
      }
      return best ? { x: best.position.x, y: best.position.y, z: best.position.z, dist: bd } : null;
    },
    ruinsPos,
    villagePos,
    bridgePositions,
  };
})();
